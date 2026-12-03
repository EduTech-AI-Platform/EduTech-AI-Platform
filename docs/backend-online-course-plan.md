# Backend Implementation Plan — Online Courses (`F7`) & AI Lesson Media Pipeline (`F8–F13`)

> **Target audience**: Backend team members implementing `F7-online-course` through `F13-video-regeneration` to replace the Frontend `localStorage` adapters (`online-course.api.ts`, `lesson-media.api.ts`) shipped on branch `feat/ui-course`.

---

## 1. Architecture & Service Ownership

```mermaid
flowchart LR
    FE["Frontend (:5173)\nTrainee UI + Course Studio + AI Studio"] -->|JWT Bearer| GW["api-gateway (:8090)"]

    GW -->|/api/v1/online-courses/**| CS["course-service (:5010)\ncoursedb (:5437)"]
    GW -->|/api/v1/lesson-media/**| LMS["lesson-media-service (:5040)\nmediadb (:5439)"]
    GW -->|/api/v1/assessments/**| AS["assessment-service"]
    GW -->|/api/auth/**, /api/me/access| US["user-service (:5020)\nuserdb (:5438)"]

    LMS -->|RabbitMQ: edutech.media.jobs| Worker["Media Pipeline Worker\n(AI Slides -> PPTX -> Images -> TTS -> FFmpeg MP4)"]
    Worker -->|Media Ready Event / REST Sync| CS
    CS -->|Domain Events: edutech.course.events| RMQ["RabbitMQ (:5672)"]
```

### Bounded Context Rules (`AGENTS.md` / `docs/architecture.md`)
1. **Database Isolation**: Never share JPA entities or tables across `coursedb`, `mediadb`, `userdb`, or `assessmentdb`. Cross-service links use primitive `Long` / `UUID` IDs plus lightweight display snapshots (`instructorName`, `instructorTitle`).
2. **Gateway-First**: Frontend calls **only** `api-gateway` (`:8090`). All new routes must sit **above** the monolith fallback `routes[6]` (`/api/**`).
3. **Async Media Processing**: Long-running AI/PPTX/Image/TTS/FFmpeg steps execute asynchronously on RabbitMQ workers (`202 Accepted` + job polling/status), never blocking HTTP request threads.
4. **Secret Safety**: Gemini/OpenAI/TTS API keys live only in backend env/properties (never returned to frontend).

---

## 2. Work Breakdown & Team Track Split

| Track | Scope | Features (`feature_list.json`) | Service(s) |
|---|---|---|---|
| **Track A: Online Learning Core** | Course → Module → Lesson CRUD, Publish/Unpublish, Self-Enrollment, Progress %, Quiz score sync | `F7-online-course` | `course-service` (`coursedb`), `user-service` (permissions/menus) |
| **Track B: AI Slide, PPTX & Image Pipeline** | New `lesson-media-service` skeleton, RabbitMQ job model, Gemini structured slide JSON, PPTX rendering, slide-to-image + blank/overflow checks | `F8`, `F9`, `F10` | `lesson-media-service` (`mediadb`), `docker-compose.yml` |
| **Track C: TTS Audio, Video Compose & Regen** | Voice listing + per-slide TTS audio, FFmpeg video composition, selective slide/voice regeneration (`F13`) + version rollback | `F11`, `F12`, `F13` | `lesson-media-service` (`mediadb`), `course-service` sync |
| **Track D: Gateway, Auth & FE Swap** | Gateway route registration, `CourseModuleRegistrations` RBAC permissions, replace `localStorage` calls in `online-course.api.ts` & `lesson-media.api.ts` | Integration | `api-gateway`, `user-service`, `frontend` |

---

## 3. Track A — `course-service` (`F7-online-course`)

### 3.1 Database Schema (`V2__online_course.sql` in `coursedb :5437`)
Keep legacy FAMS `topics` / `training_classes` untouched. Add dedicated tables in `backend/services/course-service/src/main/resources/db/migration/V2__online_course.sql`:

- **`online_courses`**:
  - `id (BIGSERIAL PK)`, `slug (VARCHAR UNIQUE)`, `title`, `subtitle`, `description (TEXT)`, `category`, `level (BEGINNER|INTERMEDIATE|ADVANCED)`, `estimated_hours (INT)`, `thumbnail_gradient`, `instructor_user_id (BIGINT)`, `instructor_name`, `instructor_title`, `skills (JSONB / TEXT)`, `learning_outcomes (JSONB / TEXT)`, `published (BOOLEAN DEFAULT FALSE)`, `created_at`, `updated_at`
- **`online_modules`**:
  - `id (BIGSERIAL PK)`, `course_id (FK -> online_courses.id ON DELETE CASCADE)`, `sort_order (INT)`, `title`, `description (TEXT)`
- **`online_lessons`**:
  - `id (BIGSERIAL PK)`, `module_id (FK -> online_modules.id ON DELETE CASCADE)`, `sort_order (INT)`, `title`, `type (VIDEO|SLIDE|READING|QUIZ)`, `duration_minutes (INT)`, `summary (TEXT)`
  - `video_url (TEXT)`, `media_job_id (UUID)`, `media_version (INT)`, `voice_id (VARCHAR)`, `transcript_json (JSONB)`, `slides_json (JSONB)`, `reading_sections_json (JSONB)`, `resources_json (JSONB)`
  - `assessment_id (BIGINT)` *(ID reference to `assessment-service` only; optional `quiz_meta_json` for inline checks)*
- **`online_enrollments`**:
  - `id (BIGSERIAL PK)`, `course_id (FK -> online_courses.id)`, `learner_user_id (BIGINT)`, `learner_email (VARCHAR)`, `last_lesson_id (BIGINT)`, `enrolled_at`, `last_accessed_at`
  - `UNIQUE(course_id, learner_user_id)`
- **`online_lesson_progress`**:
  - `id (BIGSERIAL PK)`, `enrollment_id (FK -> online_enrollments.id ON DELETE CASCADE)`, `lesson_id (FK -> online_lessons.id ON DELETE CASCADE)`, `completed (BOOLEAN)`, `best_quiz_score (INT)`, `completed_at`
  - `UNIQUE(enrollment_id, lesson_id)`

### 3.2 REST Endpoints (`fa.training.courseservice.online_course`)

**Learner Endpoints (`/api/v1/online-courses/**`)**:
- `GET /api/v1/online-courses` — list `published = true` courses (filter by `search`, `category`, `level`, `enrollmentStatus`), enriched with caller's `isEnrolled`, `completedCount`, `totalLessons`, `progressPercent`, `lastLessonId`, `nextLessonId`.
- `GET /api/v1/online-courses/enrolled` — caller's enrolled courses sorted by `lastAccessedAt DESC`.
- `GET /api/v1/online-courses/{courseId}` — course detail + ordered modules/lessons (404/403 if unpublished and caller lacks author permission).
- `POST /api/v1/online-courses/{courseId}/enroll` — self-enroll caller (`published = true` required).
- `PUT /api/v1/online-courses/{courseId}/lessons/{lessonId}/active` — update `lastLessonId` & `lastAccessedAt` for *Continue Learning*.
- `PUT /api/v1/online-courses/{courseId}/lessons/{lessonId}/progress` — toggle `completed` (`{ "completed": true }`) and return updated progress %.
- `POST /api/v1/online-courses/{courseId}/lessons/{lessonId}/quiz-submit` — record score / validate against `assessment-service` and auto-mark complete if `score >= passingScore`.

**Author / Studio Endpoints (`/api/v1/studio/online-courses/**`)** *(require `ONLINE_COURSE_CREATE` / `ONLINE_COURSE_UPDATE` / `ONLINE_COURSE_PUBLISH`)*:
- `GET /api/v1/studio/online-courses` — all courses (Draft + Published) with module/lesson counts.
- `GET /api/v1/studio/online-courses/{courseId}`
- `POST /api/v1/studio/online-courses` — create Draft course.
- `PUT /api/v1/studio/online-courses/{courseId}` — update course metadata.
- `PATCH /api/v1/studio/online-courses/{courseId}/publish` — toggle `{ "published": true | false }`.
- `DELETE /api/v1/studio/online-courses/{courseId}`
- `POST / PUT / DELETE /api/v1/studio/online-courses/{courseId}/modules/**` + `PATCH .../modules/reorder`
- `POST / PUT / DELETE /api/v1/studio/online-courses/{courseId}/modules/{moduleId}/lessons/**` + `PATCH .../lessons/reorder`

### 3.3 Acceptance Tests (Track A)
- Flyway `V2__online_course.sql` passes with `ddl-auto=validate` on PostgreSQL `coursedb`.
- Integration tests verify: unpublished Draft courses are hidden from `TRAINEE`; `enroll -> toggle complete -> progressPercent` calculates accurately; quiz pass auto-completes lesson; `course-service` `./mvnw.cmd test` passes.

---

## 4. Track B — `lesson-media-service` Setup, AI Slides, PPTX & Images (`F8–F10`)

### 4.1 Service & Infra Setup (`F8`)
1. **New Spring Boot service**: `backend/services/lesson-media-service` (`server.port=5040`, package `fa.training.lessonmediaservice`), Eureka client registered, JWKS JWT verification (`http://localhost:5020/api/auth/jwks`).
2. **Infrastructure (`backend/services/docker/docker-compose.yml`)**:
   - Add `media-db` (`postgres:16-alpine`, `POSTGRES_DB: mediadb`, port `127.0.0.1:5439:5432`) with healthcheck.
3. **Database Schema (`V1__init_mediadb.sql`)**:
   - `generation_jobs`: `id (UUID PK)`, `course_id (BIGINT)`, `lesson_id (BIGINT)`, `step (SLIDE_GENERATION|IMAGE_EXPORT_CHECK|TTS_NARRATION|VIDEO_COMPOSE|REGENERATE_SLIDES)`, `status (QUEUED|RUNNING|SUCCEEDED|FAILED)`, `progress_percent`, `status_message`, `error_message`, `topic_prompt`, `objectives`, `voice_id`, `version (INT)`, `pptx_storage_path`, `video_storage_path`, `video_duration_seconds`, `created_by`, `created_at`, `updated_at`
   - `slide_decks`: `id (UUID PK)`, `course_id`, `lesson_id`, `active_version (INT)`, `pptx_path`, `updated_at`
   - `slides`: `id (UUID PK)`, `deck_id (FK)`, `slide_order (INT)`, `title`, `subtitle`, `bullets_json (JSONB)`, `narration_script (TEXT)`, `visual_hint`, `image_path`, `audio_path`, `voice_id`, `audio_duration_seconds (INT)`, `version (INT)`, `image_ready (BOOLEAN)`, `overflow_check_passed (BOOLEAN)`
   - `video_versions` *(for `F13` rollback/compare)*: `id (UUID PK)`, `deck_id (FK)`, `version (INT)`, `voice_id`, `video_path`, `duration_seconds`, `created_at`
4. **RabbitMQ Async Pipeline**:
   - Exchange: `edutech.media.events` (or `edutech.media.jobs`) with durable queues per stage (`media.slides.queue`, `media.export.queue`, `media.tts.queue`, `media.video.queue`) and DLQ.

### 4.2 AI Slide Generation & PPTX Rendering (`F9`)
- **Endpoint**: `POST /api/v1/lesson-media/jobs/slides` → returns `202 Accepted` with `jobId`.
- **Worker**:
  1. Call Gemini/LLM with structured JSON schema (`title`, `subtitle`, `bullets[]`, `narrationScript`, `visualHint`).
  2. Validate JSON schema (non-empty title/bullets/narration, bounded bullet length). Retry up to 2 times; on failure mark job `FAILED` with clear reason.
  3. Render real `.pptx` using **Apache POI (`poi-ooxml`)** (embedding `narrationScript` into `XSLFNotes` speaker notes — matching the Frontend `pptx-exporter.utils.ts` format!).
  4. Persist `SlideDeck` + `Slide` records and store `.pptx` file in configured object/local storage (`GET /api/v1/lesson-media/decks/{deckId}/pptx` to download).
- **Slide Edit Endpoint**: `PUT /api/v1/lesson-media/decks/{deckId}/slides` so authors can edit slide titles, bullets, and narration scripts before exporting/composing (`F9` acceptance criterion).

### 4.3 Export Slides to Images & Quality Gates (`F10`)
- Convert `.pptx` → per-slide PNG images (e.g., LibreOffice headless `soffice --headless --convert-to pdf` + PDFBox `PDFRenderer` -> PNG, or POI `Slide.draw(Graphics2D)` fallback).
- Run automated checks before marking `SUCCEEDED`:
  1. Exported image count == `Slide` record count.
  2. Image non-blank check (pixel variance / luminance threshold).
  3. Text overflow check (bounding box / line-count heuristic against slide dimensions).
- Any failed check transitions `GenerationJob` to `FAILED` with an actionable `errorMessage`.

---

## 5. Track C — TTS Narration, Video Compose & Selective Regen (`F11–F13`)

### 5.1 AI TTS Narration (`F11`)
- `GET /api/v1/lesson-media/voices` → returns supported voices (`id`, `label`, `accent`, `style`), matching `TTS_VOICE_OPTIONS`.
- Worker synthesizes one `.mp3`/`.wav` per slide from `narrationScript` using configured TTS provider (Google Cloud TTS / OpenAI TTS / Azure Speech), saves `audioPath`, `voiceId`, `version`, and exact `audioDurationSeconds` (probed via `ffprobe` / audio header).

### 5.2 Lecture Video Composition (`F12`)
- `POST /api/v1/lesson-media/jobs/compose` (`{ courseId, lessonId, deckId, voiceId }`) → `202 Accepted`.
- Worker executes **FFmpeg** concat pipeline:
  1. Render each slide PNG for exact duration `audioDurationSeconds` paired with its slide audio.
  2. Concatenate segments into a single `.mp4` (H.264 + AAC) + generate timed transcript cues.
  3. Save `video_versions` row + expose `GET /api/v1/lesson-media/videos/{videoId}/stream` (HTTP Range support for `<video>` seeking).
  4. Notify `course-service` (via RabbitMQ event or internal `RestClient` + `X-Internal-Token`) to update `online_lessons.video_url`, `slides_json`, `transcript_json`, `voice_id`, `media_version`, and `duration_minutes`.

### 5.3 Selective Slide & Voice Regeneration (`F13`)
- `POST /api/v1/lesson-media/jobs/regenerate` (`{ deckId, slideIds: [...], voiceId }`).
- Worker re-renders images and re-synthesizes TTS audio **only** for `slideIds`; unselected slides reuse existing `imagePath` and `audioPath`.
- Recompose `.mp4` as `version + 1`, preserving previous rows in `video_versions` so authors can compare or `POST /api/v1/lesson-media/decks/{deckId}/rollback/{version}`.

---

## 6. Track D — Gateway, RBAC & Frontend Integration Swap

1. **`api-gateway` (`application.properties`)**:
   - Add `/api/v1/online-courses/**` and `/api/v1/studio/online-courses/**` to `routes[0]` (`lb://course-service`).
   - Insert a new route above `monolith` fallback:
     - `id=lesson-media-service`, `uri=lb://lesson-media-service`, `Path=/api/v1/lesson-media/**`
2. **`user-service` (`CourseModuleRegistrations.java`)**:
   - Add `@ResourcePermission("ONLINE_COURSE")` and menu annotations for `/manage-courses` and `/ai-video-studio` so `/api/me/access` returns real backend permissions for `ADMIN`, `INSTRUCTOR`, `TEACHER`, and `TRAINEE` (`ONLINE_COURSE_READ`, `ENROLL_COURSE`).
3. **Frontend Adapter Swap (`frontend/src/features/coursemanagement/api/`)**:
   - Swap `online-course.api.ts` from `localStorage` helpers to `axiosInstance` calling `/v1/online-courses/**` and `/v1/studio/online-courses/**`.
   - Swap `lesson-media.api.ts` to call `/v1/lesson-media/**` + poll `GET /v1/lesson-media/jobs/{jobId}` while `status` is `QUEUED` or `RUNNING`.
   - Keep `LessonVideoPlayer.tsx` supporting native `<video src={lesson.videoUrl} controls />` (already implemented!) while retaining slide+TTS fallback when `videoUrl` is absent.

---

## 7. Suggested Execution Order & Verification Gates

1. **Sprint 1 (Parallel)**:
   - Track A builds `V2__online_course.sql` + `course-service` CRUD/enrollment/progress + unit/integration tests.
   - Track B scaffolds `lesson-media-service` + `mediadb` (`:5439`) + `V1__init_mediadb.sql` + `GenerationJob` state tests + `F9` AI JSON schema + Apache POI `.pptx` export.
2. **Sprint 2 (Parallel)**:
   - Track B finishes `F10` slide-to-image + blank/overflow checks (with mocked AI tests).
   - Track C implements `F11` TTS + `F12` FFmpeg compose + `F13` selective regeneration + `video_versions` rollback.
   - Track D updates `api-gateway` routes + `user-service` permissions.
3. **Sprint 3 (Integration & E2E)**:
   - Swap `online-course.api.ts` & `lesson-media.api.ts` to live Gateway endpoints (`:8090`).
   - Run full backend verification (`./mvnw.cmd test` per touched service) and frontend verification (`npm --prefix frontend run lint`, `test`, `build`), plus E2E walkthrough: Admin creates course → generates `.pptx` & TTS video → publishes → Trainee enrolls, watches video, completes quiz, and verifies progress %.
