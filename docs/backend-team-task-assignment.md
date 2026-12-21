# Tài liệu Giao Task Backend — Online Courses (`F7`) & AI Lesson Media (`F8–F13`)

> **Bối cảnh**: Phần Frontend (Trainee Coursera UI, Admin Course Studio, AI Slide/PPTX/Voice Studio) đã hoàn thành trên nhánh `feat/ui-course` và đang chạy tạm qua `localStorage` adapter trong `online-course.api.ts` & `lesson-media.api.ts`.  
> Tài liệu này chia việc cho **4 thành viên Backend** làm song song, giảm tối đa conflict và đảm bảo khớp 100% với contract Frontend.

---

## 0. Quy ước chung (Cả 4 người đọc trước khi code)

### Hạ tầng & Port quy hoạch
| Thành phần | Port | Database / Exchange | Ghi chú |
|---|---|---|---|
| `api-gateway` | `:8090` | — | Điểm gọi duy nhất từ Frontend (`:5173`) |
| `discovery-server` | `:8761` | — | Eureka registry |
| `user-service` | `:5020` | `userdb` (`:5438`) | Auth, JWKS (`/api/auth/jwks`), `/api/me/access` |
| `course-service` | `:5010` | `coursedb` (`:5437`) | Legacy Course + **New Online Course (`F7`)** |
| `lesson-media-service` *(mới)* | `:5040` | `mediadb` (`:5439`) | **AI Slides, PPTX, Images, TTS, Video (`F8–F13`)** |
| `rabbitmq` | `:5672` | `edutech.course.events`, `edutech.media.jobs` | Async job pipeline & domain events |

### Nguyên tắc bắt buộc (`AGENTS.md`)
1. **Không share DB/JPA Entity chéo service**: `coursedb`, `mediadb`, `userdb`, `assessmentdb` độc lập hoàn toàn. Chỉ lưu ID tham chiếu (`Long` / `UUID`) + snapshot hiển thị.
2. **Async qua RabbitMQ**: Mọi tác vụ AI/PPTX/Image/TTS/FFmpeg trả `202 Accepted` + `jobId`, chạy trên worker RabbitMQ, không chạy trên HTTP thread.
3. **API Keys an toàn**: `GEMINI_API_KEY`, TTS API key chỉ nằm trong biến môi trường backend, không bao giờ trả về FE.
4. **Tech stack chuẩn**: Java 21, Spring Boot `4.1.1`, Spring Cloud `2025.1.3`, Flyway (`ddl-auto=validate`), JUnit 5 + Mockito/MockMvc.

### Contract JSON tối thiểu khớp với Frontend
- **Course Detail / Card (`OnlineCourseWithProgress`)**: khớp [online-course.types.ts](file:///d:/VS%20Studio/EduTech-AI-Platform/frontend/src/features/coursemanagement/types/online-course.types.ts)
  - Field bắt buộc: `id`, `slug`, `title`, `subtitle`, `description`, `category`, `level` (`BEGINNER|INTERMEDIATE|ADVANCED`), `instructor` (`{ name, title, avatarInitials }`), `rating`, `reviewCount`, `enrolledCount`, `estimatedHours`, `thumbnailGradient`, `skills[]`, `learningOutcomes[]`, `published`, `modules[]`, `isEnrolled`, `totalLessons`, `completedCount`, `progressPercent`, `isCompleted`, `lastLessonId`, `nextLessonId`, `completedLessonIds[]`, `quizScores`.
- **Media Job (`LessonMediaJob`)**: khớp [lesson-media.types.ts](file:///d:/VS%20Studio/EduTech-AI-Platform/frontend/src/features/coursemanagement/types/lesson-media.types.ts)
  - Field bắt buộc: `id`, `courseId`, `lessonId`, `topicPrompt`, `objectives`, `step` (`SLIDE_GENERATION|IMAGE_EXPORT_CHECK|TTS_NARRATION|VIDEO_COMPOSE|REGENERATE_SLIDES`), `status` (`QUEUED|RUNNING|SUCCEEDED|FAILED`), `progressPercent`, `statusMessage`, `voiceId`, `version`, `pptxFilename`, `slideDeck[]`, `slideAssets[]`, `videoDurationSeconds`, `errorMessage`, `updatedAt`.

---

## Thành viên 1 — Online Course Core (`F7-online-course`)

- **Service phụ trách**: `backend/services/course-service`
- **Nhánh gợi ý**: `feat/be-f7-online-course`
- **Mục tiêu**: Xây dựng toàn bộ CRUD khóa học online (`Course -> Module -> Lesson`), Publish/Unpublish, Self-Enrollment, và Tracking tiến độ học viên trên `coursedb`.

### Danh sách công việc cụ thể
1. **Flyway Migration `V2__online_course.sql`** tại `backend/services/course-service/src/main/resources/db/migration/V2__online_course.sql`:
   - Tạo 5 bảng mới (không đụng bảng FAMS cũ `topics`, `training_classes`):
     - `online_courses`: `id`, `slug (UNIQUE)`, `title`, `subtitle`, `description`, `category`, `level`, `estimated_hours`, `thumbnail_gradient`, `instructor_user_id`, `instructor_name`, `instructor_title`, `skills (JSONB)`, `learning_outcomes (JSONB)`, `published (BOOLEAN DEFAULT FALSE)`, `created_at`, `updated_at`.
     - `online_modules`: `id`, `course_id (FK CASCADE)`, `sort_order`, `title`, `description`.
     - `online_lessons`: `id`, `module_id (FK CASCADE)`, `sort_order`, `title`, `type (VIDEO|SLIDE|READING|QUIZ)`, `duration_minutes`, `summary`, `video_url`, `media_job_id (UUID)`, `media_version`, `voice_id`, `transcript_json (JSONB)`, `slides_json (JSONB)`, `reading_sections_json (JSONB)`, `resources_json (JSONB)`, `assessment_id (BIGINT)`, `quiz_meta_json (JSONB)`.
     - `online_enrollments`: `id`, `course_id (FK)`, `learner_user_id`, `learner_email`, `last_lesson_id`, `enrolled_at`, `last_accessed_at`, `UNIQUE(course_id, learner_user_id)`.
     - `online_lesson_progress`: `id`, `enrollment_id (FK CASCADE)`, `lesson_id (FK CASCADE)`, `completed`, `best_quiz_score`, `completed_at`, `UNIQUE(enrollment_id, lesson_id)`.
2. **Domain Entities, Repositories, DTOs & Services** trong package `fa.training.courseservice.online_course`:
   - `OnlineCourseService` (Learner): chỉ trả khóa học `published = true`; tính `completedCount`, `totalLessons`, `progressPercent`, `isCompleted`, `nextLessonId`.
   - `OnlineCourseStudioService` (Admin/Instructor): CRUD khóa học (mặc định `published = false`), CRUD/reorder module & lesson, toggle publish.
   - `OnlineEnrollmentService`: `enrollCourse`, `setActiveLesson`, `toggleLessonComplete`, `submitQuizScore` (tự đánh dấu hoàn thành nếu `scorePercent >= passingScore`; `assessment_id` chỉ lưu ID, không join DB với `assessment-service`).
3. **Controllers**:
   - **Learner** (`/api/v1/online-courses/**`):
     - `GET /api/v1/online-courses` (filter `search`, `category`, `level`, `enrollmentStatus`)
     - `GET /api/v1/online-courses/enrolled`
     - `GET /api/v1/online-courses/{courseId}`
     - `POST /api/v1/online-courses/{courseId}/enroll`
     - `PUT /api/v1/online-courses/{courseId}/lessons/{lessonId}/active`
     - `PUT /api/v1/online-courses/{courseId}/lessons/{lessonId}/progress`
     - `POST /api/v1/online-courses/{courseId}/lessons/{lessonId}/quiz-submit`
   - **Studio** (`/api/v1/studio/online-courses/**`):
     - `GET/POST /api/v1/studio/online-courses`, `GET/PUT/DELETE /{courseId}`, `PATCH /{courseId}/publish`
     - `POST/PUT/DELETE /{courseId}/modules/**`, `PATCH /{courseId}/modules/reorder`
     - `POST/PUT/DELETE /{courseId}/modules/{moduleId}/lessons/**`, `PATCH .../lessons/reorder`
   - **Internal Media Sync** (`/api/internal/online-courses/**`, bảo vệ bằng `X-Internal-Token`):
     - `PUT /api/internal/online-courses/{courseId}/lessons/{lessonId}/media` để Thành viên 3 đồng bộ `videoUrl`, `slides`, `transcript`, `voiceId`, `mediaVersion`, `durationMinutes`.
4. **Seed dữ liệu mẫu** (optional Dev initializer): seed 2–3 online course mẫu để team test ngay qua Gateway.

### Definition of Done (Thành viên 1)
- [ ] `V2__online_course.sql` chạy sạch với `spring.jpa.hibernate.ddl-auto=validate` trên PostgreSQL `coursedb`.
- [ ] Unit/Integration tests chứng minh: Draft course bị ẩn với `TRAINEE`, Published course hiện đầy đủ; enroll -> hoàn thành từng bài -> tính đúng `progressPercent`; quiz đạt điểm mới auto-complete.
- [ ] `.\mvnw.cmd test` trong `backend/services/course-service` pass 100%.

---

## Thành viên 2 — `lesson-media-service` Setup + AI Slide JSON + PPTX + Image Export (`F8`, `F9`, `F10`)

- **Service phụ trách**: `backend/services/lesson-media-service` *(tạo mới)* + `backend/services/docker/docker-compose.yml`
- **Nhánh gợi ý**: `feat/be-f8-f10-media-slides`
- **Mục tiêu**: Dựng service mới, hạ tầng `mediadb`, hàng đợi job RabbitMQ, sinh slide JSON bằng AI, render file `.pptx` bằng Apache POI, và export ảnh slide kèm kiểm tra lỗi trắng/tràn chữ.

### Danh sách công việc cụ thể
1. **Infra & Service Skeleton (`F8`)**:
   - Cập nhật `backend/services/docker/docker-compose.yml`: thêm container `media-db` (`postgres:16-alpine`, `POSTGRES_DB: mediadb`, port `127.0.0.1:5439:5432`, healthcheck).
   - Tạo `backend/services/lesson-media-service` (`server.port=5040`, copy cấu trúc `pom.xml` từ `course-service/pom.xml`, bật Eureka client, JWKS verification từ `user-service`, RabbitMQ, Flyway).
   - Tạo `V1__init_mediadb.sql`:
     - `generation_jobs` (`id UUID PK`, `course_id`, `lesson_id`, `step`, `status`, `progress_percent`, `status_message`, `error_message`, `topic_prompt`, `objectives`, `voice_id`, `version`, `pptx_storage_path`, `video_storage_path`, `video_duration_seconds`, `created_by`, `created_at`, `updated_at`)
     - `slide_decks` (`id UUID PK`, `course_id`, `lesson_id`, `active_version`, `pptx_path`, `updated_at`)
     - `slides` (`id UUID PK`, `deck_id FK`, `slide_order`, `title`, `subtitle`, `bullets_json JSONB`, `narration_script`, `visual_hint`, `image_path`, `audio_path`, `voice_id`, `audio_duration_seconds`, `version`, `image_ready`, `overflow_check_passed`)
     - `video_versions` (`id UUID PK`, `deck_id FK`, `version`, `voice_id`, `video_path`, `duration_seconds`, `created_at`) — *tạo sẵn schema cho Thành viên 3 dùng*.
   - Cấu hình RabbitMQ Exchange `edutech.media.jobs` + durable queues (`media.slides.queue`, `media.export.queue`, `media.tts.queue`, `media.video.queue`) + DLQ.
2. **AI Slide Content & `.pptx` Rendering (`F9`)**:
   - Thêm dependency `org.apache.poi:poi-ooxml` vào `pom.xml`.
   - API:
     - `POST /api/v1/lesson-media/jobs/slides` → tạo `GenerationJob(QUEUED)` + push message RabbitMQ → trả `202 Accepted` kèm `jobId`.
     - `GET /api/v1/lesson-media/jobs/{jobId}` & `GET /api/v1/lesson-media/lessons/{lessonId}/latest-job` → trả `LessonMediaJob`.
     - `PUT /api/v1/lesson-media/decks/{deckId}/slides` → cho phép author chỉnh sửa title/bullets/narrationScript trước khi chạy bước sau.
     - `GET /api/v1/lesson-media/decks/{deckId}/pptx` → stream file `.pptx` để tải về.
   - Worker: gọi Gemini API với JSON schema cố định (`title`, `subtitle`, `bullets[]`, `narrationScript`, `visualHint`), validate schema (retry tối đa 2 lần; sai schema thì set job `FAILED`), sau đó render `.pptx` 16:9 bằng Apache POI (nhúng `narrationScript` vào `XSLFNotes`).
3. **Export Slides to Images & Quality Checks (`F10`)**:
   - Export từng slide `.pptx` → PNG (qua LibreOffice headless `soffice --headless --convert-to pdf` + Apache PDFBox `PDFRenderer`, hoặc Java2D fallback).
   - Chạy 3 kiểm tra tự động trên ảnh xuất ra:
     1. Số lượng ảnh == số `Slide` trong DB.
     2. Ảnh không bị trắng trơn (`blank check` qua phương sai pixel).
     3. Không tràn chữ (`overflow check` qua số dòng/kích thước text box).
   - Nếu fail bất kỳ check nào → chuyển job sang `FAILED` kèm `errorMessage` đọc được; lưu `imagePath`, `imageReady=true`, `overflowCheckPassed=true` nếu đạt.

### Definition of Done (Thành viên 2)
- [ ] `lesson-media-service` khởi động kết nối được `mediadb (:5439)`, đăng ký Eureka, và `V1__init_mediadb.sql` pass `ddl-auto=validate`.
- [ ] Unit tests cho state machine của `GenerationJob` (`QUEUED -> RUNNING -> SUCCEEDED/FAILED`).
- [ ] Integration/Unit tests với mocked Gemini client kiểm tra: schema validation, render được file `.pptx` thật mở được, export đủ số lượng ảnh PNG và bắt đúng case ảnh trắng / tràn chữ.

---

## Thành viên 3 — TTS Narration + FFmpeg Video Compose + Selective Regen (`F11`, `F12`, `F13`)

- **Service phụ trách**: `backend/services/lesson-media-service` (làm việc cùng module với Thành viên 2) + sync sang `course-service`
- **Nhánh gợi ý**: `feat/be-f11-f13-tts-video` *(tách từ nhánh skeleton `F8` của Thành viên 2 ngay sau khi Thành viên 2 đẩy entity/migration)*
- **Mục tiêu**: Sinh audio giọng đọc từng slide, ghép ảnh + audio thành video `.mp4` bằng FFmpeg, đồng bộ về bài học ở `course-service`, và hỗ trợ regenerate riêng từng slide/giọng đọc.

### Danh sách công việc cụ thể
1. **TTS Voice Catalog & Per-Slide Audio (`F11`)**:
   - `GET /api/v1/lesson-media/voices` → trả danh sách voice (`id`, `label`, `accent`, `style`), khớp `TTS_VOICE_OPTIONS` bên FE (`en-US-Aria`, `en-US-Guy`, `en-GB-Sonia`, `vi-VN-HoaiMy`).
   - Implement `TtsProviderClient` (interface + implementation gọi Google/OpenAI/Azure TTS qua API key env) sinh file audio `.mp3`/`.wav` cho từng `Slide` từ `narrationScript`.
   - Đo và lưu `audioDurationSeconds` (dùng `ffprobe` hoặc audio header parser), `voiceId`, `audioPath`, `version` trên bảng `slides`.
2. **Full Lecture Video Composition (`F12`)**:
   - `POST /api/v1/lesson-media/jobs/compose` (`{ courseId, lessonId, deckId, voiceId }`) → tạo job `VIDEO_COMPOSE`, push RabbitMQ `media.tts.queue` -> `media.video.queue`, trả `202 Accepted`.
   - `GET /api/v1/lesson-media/videos/{videoId}/stream` → hỗ trợ HTTP `Range` request (`206 Partial Content`) để thẻ `<video>` trên FE tua mượt.
   - Worker chạy **FFmpeg**:
     - Tạo segment clip từ mỗi cặp `(slide.imagePath, slide.audioPath)` với thời lượng đúng bằng `slide.audioDurationSeconds`.
     - Concat các segment thành 1 file `.mp4` (H.264 + AAC) và build mảng `transcript` cues khớp từng mốc thời gian slide.
     - Lưu record vào `video_versions` và cập nhật `GenerationJob(SUCCEEDED)`.
   - Gọi `course-service` internal API (`PUT /api/internal/online-courses/{courseId}/lessons/{lessonId}/media` với `X-Internal-Token`) hoặc phát RabbitMQ event để lưu `videoUrl`, `slides`, `transcript`, `voiceId`, `mediaVersion`, `durationMinutes` lên bài học.
3. **Selective Slide & Voice Regeneration (`F13`)**:
   - `POST /api/v1/lesson-media/jobs/regenerate` nhận `{ deckId, slideIds[], voiceId }`.
   - Worker chỉ export lại ảnh (nếu text đổi) và gọi TTS sinh audio **chỉ cho các `slideIds` được chọn**; các slide không chọn tái sử dụng `imagePath` và `audioPath` cũ (tiết kiệm chi phí & thời gian).
   - Ghép lại `.mp4` mới với `version = oldVersion + 1`, giữ lại bản cũ trong `video_versions`.
   - Thêm `GET /api/v1/lesson-media/decks/{deckId}/versions` và `POST /api/v1/lesson-media/decks/{deckId}/rollback/{version}` để tác giả so sánh hoặc rollback.

### Definition of Done (Thành viên 3)
- [ ] Unit/Integration tests với mocked TTS provider và mocked/local FFmpeg runner verify:
  - Mỗi slide lưu đúng `voiceId`, `version`, `audioDurationSeconds`.
  - E2E pipeline `topic -> slides -> images -> audio -> video` chuyển job sang `SUCCEEDED` và sync được `videoUrl` về `course-service`.
  - Selective regenerate (`F13`) chỉ tăng `version` và ghi đè `voiceId` trên đúng các slide được chọn, giữ nguyên asset các slide còn lại, và rollback về version cũ hoạt động đúng.

---

## Thành viên 4 — API Gateway + User RBAC + Nối Frontend & E2E (`Integration`)

- **Service phụ trách**: `api-gateway`, `user-service`, `frontend`, root harness docs (`feature_list.json`, `progress.md`, `session-handoff.md`)
- **Nhánh gợi ý**: `feat/be-gateway-fe-integration`
- **Mục tiêu**: Mở route trên Gateway, cấu hình quyền/menu chuẩn trong `userdb`, chuyển Frontend từ `localStorage` adapter sang API thật, và kiểm thử luồng E2E Admin ↔ Trainee.

### Danh sách công việc cụ thể
1. **`api-gateway` (`backend/services/api-gateway/src/main/resources/application.properties`)**:
   - Thêm `/api/v1/online-courses/**` và `/api/v1/studio/online-courses/**` vào `routes[0]` (`lb://course-service`).
   - Thêm route mới ngay trước `monolith` fallback (`routes[6]`):
     - `id=lesson-media-service`, `uri=lb://lesson-media-service`, `Path=/api/v1/lesson-media/**`.
   - Bổ sung Swagger doc route `lesson-media-service-docs` nếu dùng Swagger aggregator trên Gateway.
   - Viết/cập nhật test trong `api-gateway` xác nhận routing và JWT auth cho các path mới.
2. **`user-service` (`backend/services/user-service/.../CourseModuleRegistrations.java`)**:
   - Thêm `@ResourcePermission("ONLINE_COURSE")` (và `ENROLL_COURSE` nếu chưa seed) + `@ResourceMenu` cho `/manage-courses` và `/ai-video-studio` (group `Online Learning`, gán quyền cho `ADMIN`, `INSTRUCTOR`, `TEACHER`) và `/courses` cho `TRAINEE`/`STUDENT`.
   - Verify `/api/me/access` trả đủ permission codes và sidebar menus cho cả 2 phía.
3. **Frontend Adapter Swap (`frontend/src/features/coursemanagement/api/`)**:
   - Cập nhật [online-course.api.ts](file:///d:/VS%20Studio/EduTech-AI-Platform/frontend/src/features/coursemanagement/api/online-course.api.ts): thay thế logic `localStorage` bằng `axiosInstance` gọi `/v1/online-courses/**` và `/v1/studio/online-courses/**` (giữ nguyên toàn bộ signature và return types để UI components không phải sửa).
   - Cập nhật [lesson-media.api.ts](file:///d:/VS%20Studio/EduTech-AI-Platform/frontend/src/features/coursemanagement/api/lesson-media.api.ts): gọi `/v1/lesson-media/**`, thêm cơ chế polling `GET /v1/lesson-media/jobs/{jobId}` mỗi 2s khi `status` là `QUEUED`/`RUNNING`, và gắn nút `Download .pptx` vào `GET /v1/lesson-media/decks/{deckId}/pptx`.
   - Đảm bảo [LessonVideoPlayer.tsx](file:///d:/VS%20Studio/EduTech-AI-Platform/frontend/src/features/coursemanagement/components/online-course/LessonVideoPlayer.tsx) phát mượt stream `.mp4` từ `lesson.videoUrl` (thẻ `<video>` đã có sẵn, kiểm tra thêm header auth hoặc signed/proxy URL nếu `<video src>` không gửi được `Authorization` Bearer header!).
   > **Lưu ý kỹ thuật quan trọng cho Thành viên 4**: Thẻ HTML5 `<video src="...">` mặc định **không gửi header `Authorization: Bearer`**. Cần xử lý theo 1 trong 2 cách: (a) fetch blob/signed token URL ngắn hạn (`?token=...`), hoặc (b) dùng Media/Streaming endpoint có signed token tạm thời trên `lesson-media-service`.
4. **Cập nhật Harness & Kiểm thử cuối**:
   - Chạy kiểm thử toàn bộ service liên quan + `npm --prefix frontend run lint`, `test`, `build`.
   - Cập nhật trạng thái `done` + `evidence` trong `feature_list.json`, `progress.md`, `session-handoff.md` cho `F7`–`F13`.

### Definition of Done (Thành viên 4)
- [ ] `api-gateway` (`./mvnw.cmd test`) và `user-service` (`./mvnw.cmd test`) pass 100%.
- [ ] `npm --prefix frontend run lint`, `npm --prefix frontend test`, `npm --prefix frontend run build` pass.
- [ ] E2E thật qua Gateway `:8090`: Admin đăng nhập -> thấy menu Sidebar từ backend -> tạo khóa học -> sinh AI slide/.pptx -> ghép video TTS -> Publish -> Trainee đăng nhập -> tự enroll -> xem video `.mp4` + làm quiz + tiến độ lưu trong PostgreSQL.

---

## Thứ tự phối hợp & Merge đề xuất (3 Sprint / Mốc bàn giao)

```mermaid
gantt
    title Kế hoạch phối hợp 4 thành viên Backend
    dateFormat  YYYY-MM-DD
    axisFormat  %d/%m

    section Thành viên 2 (Media Base)
    F8 Skeleton + mediadb + RabbitMQ     :m2_1, 2026-12-04, 2d
    F9 AI Slides JSON + POI PPTX         :m2_2, after m2_1, 2d
    F10 Image Export + Checks            :m2_3, after m2_2, 2d

    section Thành viên 1 (Course Core)
    V2__online_course + Studio CRUD      :m1_1, 2026-12-04, 3d
    Learner Enroll + Progress + Internal :m1_2, after m1_1, 2d

    section Thành viên 3 (TTS & Video)
    F11 TTS Audio (sau khi có F8)        :m3_1, after m2_1, 2d
    F12 FFmpeg Video + Sync Course       :m3_2, after m2_3, 2d
    F13 Selective Regen + Rollback       :m3_3, after m3_2, 2d

    section Thành viên 4 (Gateway & FE)
    Gateway Routes + User RBAC           :m4_1, 2026-12-04, 2d
    Swap online-course.api.ts (sau TV1)  :m4_2, after m1_2, 1d
    Swap lesson-media.api.ts + E2E       :m4_3, after m3_3, 2d
```

1. **Mốc 1 (Ngày 1–2)**: Thành viên 2 dựng xong skeleton `lesson-media-service` + `V1__init_mediadb.sql` + entities `GenerationJob/SlideDeck/Slide` và merge trước vào nhánh chung để Thành viên 3 bắt đầu `F11` mà không phải chờ `F9/F10`. Song song, Thành viên 1 làm `V2__online_course.sql` + CRUD, Thành viên 4 mở route Gateway & RBAC.
2. **Mốc 2 (Ngày 3–5)**: Thành viên 1 hoàn thiện xong `course-service` (`F7`) → Thành viên 4 nối ngay `online-course.api.ts` cho phần khóa học/enroll/progress trước. Song song, Thành viên 2 xong `F9–F10` và Thành viên 3 ghép xong `F11–F12`.
3. **Mốc 3 (Ngày 6–7)**: Thành viên 3 hoàn thiện `F13` + sync media về `course-service` → Thành viên 4 nối `lesson-media.api.ts`, xử lý auth streaming cho `<video>`, và chạy nghiệm thu E2E toàn hệ thống.
