import type {
  LearnerEnrollmentState,
  OnlineCourse,
} from "@/features/coursemanagement/types/online-course.types";

export const MOCK_ONLINE_COURSES: OnlineCourse[] = [
  {
    id: "course-spring-microservices",
    slug: "spring-boot-microservices-architecture",
    title: "Spring Boot Microservices & Event-Driven Systems",
    subtitle:
      "Design resilient bounded contexts with Spring Cloud Gateway, Eureka, PostgreSQL, and RabbitMQ.",
    description:
      "Master production microservice patterns from domain decomposition and database-per-service isolation to asynchronous messaging and API gateway security.",
    category: "Backend & Cloud",
    level: "INTERMEDIATE",
    instructor: {
      name: "Dr. Elena Vance",
      title: "Principal Cloud Architect",
      avatarInitials: "EV",
    },
    rating: 4.9,
    reviewCount: 428,
    enrolledCount: 2840,
    estimatedHours: 12,
    thumbnailGradient: "from-blue-600 via-indigo-600 to-sky-500",
    skills: [
      "Spring Boot 4",
      "Spring Cloud Gateway",
      "RabbitMQ",
      "PostgreSQL",
      "Domain-Driven Design",
    ],
    learningOutcomes: [
      "Decompose a monolith using the Strangler Fig pattern and bounded contexts.",
      "Enforce database-per-service isolation without cross-schema joins.",
      "Configure Eureka service discovery and JWT validation at the API Gateway.",
      "Publish and consume idempotent domain events over RabbitMQ exchanges.",
    ],
    published: true,
    modules: [
      {
        id: "mod-sb-1",
        courseId: "course-spring-microservices",
        order: 1,
        title: "Module 1: Bounded Contexts & Strangler Fig Migration",
        description:
          "Understand service boundaries, data ownership, and incremental traffic routing.",
        lessons: [
          {
            id: "les-sb-1-1",
            moduleId: "mod-sb-1",
            order: 1,
            title: "Decomposing Monoliths into Independent Services",
            type: "VIDEO",
            durationMinutes: 14,
            voiceId: "en-US-Aria",
            mediaVersion: 1,
            summary:
              "Walk through identifying domain seams, avoiding distributed monoliths, and isolating service tables.",
            slides: [
              {
                id: "slide-sb-v1",
                order: 1,
                title: "Start with Data Ownership, Not Controllers",
                subtitle: "Finding clean domain seams inside a legacy monolith",
                bullets: [
                  "Identify tightly coupled tables before splitting HTTP endpoints.",
                  "Group tables that change together into a single bounded context.",
                ],
                narrationScript:
                  "Welcome to Module 1. Today we look at why decomposing a monolith starts with data ownership, not controllers.",
                visualHint: "Monolith schema splitting into User & Course bounded contexts",
                durationSeconds: 32,
              },
              {
                id: "slide-sb-v2",
                order: 2,
                title: "Avoid the Distributed Monolith Trap",
                subtitle: "Why cross-service database sharing breaks autonomy",
                bullets: [
                  "Shared database schemas force coordinated deployments across teams.",
                  "Each service owns private tables and exposes explicit REST or event contracts.",
                ],
                narrationScript:
                  "When two services share a database table, every schema change becomes a coordinated deployment.",
                visualHint: "Isolated database cylinders per microservice",
                durationSeconds: 35,
              },
              {
                id: "slide-sb-v3",
                order: 3,
                title: "Strangler Fig Traffic Shifting",
                subtitle: "Incremental migration behind API Gateway",
                bullets: [
                  "Route migrated paths like /api/training-classes/** to course-service.",
                  "Keep legacy fallback routes pointing to the monolith until verified.",
                ],
                narrationScript:
                  "Using the Strangler Fig pattern, our API Gateway routes migrated paths to new services while leaving legacy fallbacks intact.",
                visualHint: "API Gateway routing rules with progressive cutover",
                durationSeconds: 38,
              },
            ],
            transcript: [
              {
                timestamp: "00:00",
                text: "Welcome to Module 1. Today we look at why decomposing a monolith starts with data ownership, not controllers.",
              },
              {
                timestamp: "03:45",
                text: "When two services share a database table, every schema change becomes a coordinated deployment.",
              },
              {
                timestamp: "08:20",
                text: "Using the Strangler Fig pattern, our API Gateway routes migrated paths to new services while leaving legacy fallbacks intact.",
              },
              {
                timestamp: "12:10",
                text: "In the next slide deck, we will inspect snapshot columns and REST client contracts.",
              },
            ],
            resources: [
              { label: "Strangler_Fig_Checklist.pdf", size: "1.2 MB", type: "PDF" },
              { label: "Bounded_Context_Canvas.png", size: "640 KB", type: "Diagram" },
            ],
          },
          {
            id: "les-sb-1-2",
            moduleId: "mod-sb-1",
            order: 2,
            title: "AI Slide Deck: Database-per-Service & Snapshot Sync",
            type: "SLIDE",
            durationMinutes: 10,
            summary:
              "Narrated slide walkthrough covering foreign-key decoupling, local snapshot fields, and internal REST endpoints.",
            slides: [
              {
                id: "slide-sb-1",
                order: 1,
                title: "Why Database-per-Service Matters",
                subtitle: "Autonomous schemas enable independent scaling and deployments",
                bullets: [
                  "Each microservice owns its private PostgreSQL database and Flyway history.",
                  "Cross-service JPA @ManyToOne relations create tight coupling at compile and runtime.",
                  "Replace entity references with primitive IDs (e.g., Long traineeId) plus local display snapshots.",
                ],
                narrationScript:
                  "A microservice only owns autonomy if it owns its schema. By storing primitive IDs instead of JPA entity joins, each team deploys without locking another service's migrations.",
                visualHint: "Two isolated PostgreSQL cylinders connected via REST/Event arrows",
                durationSeconds: 45,
              },
              {
                id: "slide-sb-2",
                order: 2,
                title: "Snapshot Columns vs Synchronous Lookups",
                subtitle: "Balancing latency, resilience, and eventual consistency",
                bullets: [
                  "Store read-heavy attributes locally (traineeName, traineeEmail, departmentName).",
                  "Use RestClient internal endpoints (/api/internal/**) only when live validation is required.",
                  "Subscribe to RabbitMQ domain events to keep snapshots fresh asynchronously.",
                ],
                narrationScript:
                  "Not every screen needs a live network hop. Persisting lightweight snapshot columns keeps list queries fast while domain events propagate updates reliably.",
                visualHint: "Comparison matrix: Sync RestClient vs Async Snapshot Cache",
                durationSeconds: 52,
              },
              {
                id: "slide-sb-3",
                order: 3,
                title: "Gateway Routing & JWKS Security",
                subtitle: "Zero-trust edge validation across distributed services",
                bullets: [
                  "API Gateway verifies JWT signatures using the Auth Provider JWKS endpoint.",
                  "Downstream services validate tokens and resolve granular permissions via /api/me/access.",
                  "Internal service-to-service endpoints require an X-Internal-Token header.",
                ],
                narrationScript:
                  "Every external request enters through the API Gateway, while internal endpoints remain shielded behind dedicated service tokens.",
                visualHint: "Client -> API Gateway (JWT) -> Course Service -> User Service",
                durationSeconds: 48,
              },
            ],
          },
          {
            id: "les-sb-1-3",
            moduleId: "mod-sb-1",
            order: 3,
            title: "Reading: Internal REST Contracts & Failure Handling",
            type: "READING",
            durationMinutes: 8,
            summary:
              "Best practices for designing resilient RestClient wrappers, timeouts, and graceful degradation.",
            readingSections: [
              {
                heading: "1. Designing Predictable Internal APIs",
                paragraphs: [
                  "When one bounded context needs authoritative data from another—such as Course Service verifying a trainee's department—define a narrow internal contract under /api/internal/** rather than exposing full public CRUD DTOs.",
                  "Always configure explicit connect and read timeouts on your HTTP client so a slow downstream service never exhausts Tomcat worker threads.",
                ],
                callout:
                  "Key Rule: Never pass user-facing UI pagination models across internal service boundaries; keep internal DTOs minimal and version-stable.",
              },
              {
                heading: "2. Resilient Fallback Example",
                paragraphs: [
                  "In read-mostly dashboards, prefer returning cached snapshot metadata when a non-critical enrichment call fails, while logging a structured warning for observability.",
                ],
                codeSnippet: `public Optional<UserSummaryDto> findUserSafe(Long userId) {\n  try {\n    return Optional.ofNullable(restClient.get()\n      .uri("/api/internal/users/{id}", userId)\n      .header("X-Internal-Token", internalToken)\n      .retrieve()\n      .body(UserSummaryDto.class));\n  } catch (RestClientException ex) {\n    log.warn("Falling back to snapshot for userId={}", userId, ex);\n    return Optional.empty();\n  }\n}`,
              },
            ],
            resources: [
              { label: "RestClient_Timeout_Config.md", size: "18 KB", type: "Guide" },
            ],
          },
        ],
      },
      {
        id: "mod-sb-2",
        courseId: "course-spring-microservices",
        order: 2,
        title: "Module 2: Event-Driven Messaging & Verification",
        description:
          "Publish domain events cleanly and test your architecture knowledge.",
        lessons: [
          {
            id: "les-sb-2-1",
            moduleId: "mod-sb-2",
            order: 1,
            title: "Publishing Domain Events with RabbitMQ Exchanges",
            type: "VIDEO",
            durationMinutes: 16,
            summary:
              "Learn how topic exchanges decouple Course enrollment events from Notification and Reporting consumers.",
            transcript: [
              {
                timestamp: "00:00",
                text: "Let's wire up a topic exchange so Course Service can emit EnrollmentChanged events without knowing who listens.",
              },
              {
                timestamp: "06:15",
                text: "Notice how Notification Service and Reporting Service each bind their own durable queue using routing keys.",
              },
            ],
          },
          {
            id: "les-sb-2-2",
            moduleId: "mod-sb-2",
            order: 2,
            title: "Module 2 Knowledge Check",
            type: "QUIZ",
            durationMinutes: 10,
            summary:
              "Verify your understanding of microservice boundaries, gateway routing, and event-driven patterns.",
            assessmentId: 101,
            quizMeta: {
              questionCount: 3,
              passingScore: 67,
              timeLimitMinutes: 10,
              questions: [
                {
                  id: "q-sb-1",
                  prompt:
                    "Which approach preserves database isolation between course-service and user-service?",
                  options: [
                    "Sharing a single PostgreSQL schema with @ManyToOne JPA mappings",
                    "Storing primitive user IDs plus local snapshot fields and syncing via REST/events",
                    "Allowing course-service to run native SQL queries directly against userdb",
                  ],
                  correctIndex: 1,
                  explanation:
                    "Services must own their own database and communicate via APIs or asynchronous domain events.",
                },
                {
                  id: "q-sb-2",
                  prompt:
                    "In a Strangler Fig migration, what is the role of the API Gateway?",
                  options: [
                    "It routes migrated paths to new microservices while falling back to the monolith for unmigrated routes",
                    "It replaces PostgreSQL transactions with Redis locks",
                    "It compiles frontend TypeScript bundles at runtime",
                  ],
                  correctIndex: 0,
                  explanation:
                    "The gateway incrementally shifts traffic to new services without breaking unmigrated endpoints.",
                },
                {
                  id: "q-sb-3",
                  prompt:
                    "Why should internal service-to-service endpoints use dedicated tokens or network isolation?",
                  options: [
                    "To bypass CORS headers in browser requests",
                    "To ensure internal data endpoints cannot be called directly by external clients",
                    "To disable Flyway schema validation",
                  ],
                  correctIndex: 1,
                  explanation:
                    "Internal endpoints expose cross-service lookups and must reject unauthenticated external traffic.",
                },
              ],
            },
          },
        ],
      },
    ],
  },
  {
    id: "course-react-ts-patterns",
    slug: "react-19-typescript-enterprise-patterns",
    title: "React 19 & TypeScript Enterprise UI Architecture",
    subtitle:
      "Build scalable feature-sliced React apps with TanStack Query v5, Zod validation, and Radix UI.",
    description:
      "Learn practical patterns for structuring modern React 19 applications with strong type safety, accessible component primitives, and optimistic query mutations.",
    category: "Frontend Engineering",
    level: "INTERMEDIATE",
    instructor: {
      name: "Marcus Chen",
      title: "Staff Frontend Engineer",
      avatarInitials: "MC",
    },
    rating: 4.8,
    reviewCount: 315,
    enrolledCount: 1960,
    estimatedHours: 9,
    thumbnailGradient: "from-sky-500 via-cyan-600 to-teal-500",
    skills: ["React 19", "TypeScript 5", "TanStack Query", "Radix UI", "Tailwind CSS v4"],
    learningOutcomes: [
      "Organize business domains into clean feature modules with explicit API boundaries.",
      "Use TanStack Query cache invalidation and optimistic UI updates safely.",
      "Compose accessible dialogs, tabs, and collapsibles with Radix primitives.",
    ],
    published: true,
    modules: [
      {
        id: "mod-rt-1",
        courseId: "course-react-ts-patterns",
        order: 1,
        title: "Module 1: Feature Boundaries & State Separation",
        description:
          "Separate server cache state, form state, and global auth state cleanly.",
        lessons: [
          {
            id: "les-rt-1-1",
            moduleId: "mod-rt-1",
            order: 1,
            title: "Server State vs Client State in React 19",
            type: "VIDEO",
            durationMinutes: 12,
            summary:
              "Why keeping API payloads in TanStack Query eliminates stale Redux boilerplate.",
            transcript: [
              {
                timestamp: "00:00",
                text: "Let's compare asynchronous server cache with synchronous UI state.",
              },
              {
                timestamp: "05:30",
                text: "Query keys act as deterministic dependencies—invalidate them on mutation success.",
              },
            ],
          },
          {
            id: "les-rt-1-2",
            moduleId: "mod-rt-1",
            order: 2,
            title: "Reading: Accessible Component Composition with Radix",
            type: "READING",
            durationMinutes: 7,
            summary:
              "Keyboard navigation, ARIA attributes, and Tailwind v4 design tokens.",
            readingSections: [
              {
                heading: "Building Predictable UI Primitives",
                paragraphs: [
                  "Accessible interactive controls require proper focus management, keyboard shortcuts, and screen-reader roles. Wrapping Radix primitives with Tailwind utility variants gives your team consistent styling without re-implementing accessibility from scratch.",
                ],
                callout:
                  "Always prefer semantic <button> and <Link> elements over clickable <div> containers.",
              },
            ],
          },
          {
            id: "les-rt-1-3",
            moduleId: "mod-rt-1",
            order: 3,
            title: "React Architecture Quick Check",
            type: "QUIZ",
            durationMinutes: 6,
            summary: "Test your understanding of feature boundaries and query invalidation.",
            assessmentId: 102,
            quizMeta: {
              questionCount: 2,
              passingScore: 50,
              timeLimitMinutes: 6,
              questions: [
                {
                  id: "q-rt-1",
                  prompt:
                    "Where should cross-feature API contracts and DTO types be imported from?",
                  options: [
                    "Directly from another feature's internal page components",
                    "From the feature's public api/ and types/ entry points",
                    "From CSS stylesheet variables",
                  ],
                  correctIndex: 1,
                  explanation:
                    "Keeping cross-feature integration at api/ and types/ prevents circular dependencies.",
                },
                {
                  id: "q-rt-2",
                  prompt:
                    "What is the recommended tool for managing async server responses in this stack?",
                  options: [
                    "TanStack Query",
                    "Raw setInterval polling inside every component",
                    "Mutating window.location.hash",
                  ],
                  correctIndex: 0,
                  explanation:
                    "TanStack Query manages caching, deduplication, loading states, and invalidation cleanly.",
                },
              ],
            },
          },
        ],
      },
    ],
  },
  {
    id: "course-applied-ai-pipeline",
    slug: "ai-content-pipelines-and-tts-workflows",
    title: "Applied AI Pipelines: Structured Outputs & Media Automation",
    subtitle:
      "Build reliable schema-validated LLM generators, slide renderers, and TTS narration pipelines.",
    description:
      "Explore how AI lesson generation pipelines validate structured JSON schemas, render slide decks, synthesize voice narration, and run long-running jobs asynchronously.",
    category: "AI & Data",
    level: "ADVANCED",
    instructor: {
      name: "Dr. Minh Nguyen",
      title: "AI Systems Lead",
      avatarInitials: "MN",
    },
    rating: 4.9,
    reviewCount: 204,
    enrolledCount: 1520,
    estimatedHours: 10,
    thumbnailGradient: "from-violet-600 via-purple-600 to-indigo-600",
    skills: ["Structured JSON AI", "Async Job Queues", "TTS Narration", "FFmpeg Pipelines"],
    learningOutcomes: [
      "Validate LLM responses against strict JSON schemas with retry guardrails.",
      "Design QUEUED -> RUNNING -> SUCCEEDED/FAILED async media pipelines.",
      "Combine slide imagery and per-slide TTS audio into timed video lessons.",
    ],
    published: true,
    modules: [
      {
        id: "mod-ai-1",
        courseId: "course-applied-ai-pipeline",
        order: 1,
        title: "Module 1: Async Generation Architecture",
        description:
          "Keep HTTP threads responsive by offloading heavy AI and rendering tasks to workers.",
        lessons: [
          {
            id: "les-ai-1-1",
            moduleId: "mod-ai-1",
            order: 1,
            title: "AI Slide Deck: End-to-End Lesson Video Pipeline",
            type: "SLIDE",
            durationMinutes: 11,
            summary:
              "Visual overview of prompt -> JSON slide deck -> PPTX/image verification -> TTS -> MP4.",
            slides: [
              {
                id: "slide-ai-1",
                order: 1,
                title: "Why Async Jobs Are Mandatory for Media AI",
                bullets: [
                  "Generating slides, images, TTS audio, and MP4 video takes 20–90 seconds.",
                  "HTTP controllers immediately return 202 Accepted with a jobId.",
                  "RabbitMQ workers transition jobs through QUEUED -> RUNNING -> SUCCEEDED or FAILED.",
                ],
                narrationScript:
                  "Never block an HTTP request thread waiting on generative media. Returning a job identifier lets the UI poll or subscribe to progress cleanly.",
                durationSeconds: 40,
              },
              {
                id: "slide-ai-2",
                order: 2,
                title: "Automated Visual & Audio Quality Gates",
                bullets: [
                  "Verify exported slide image count equals Slide record count.",
                  "Reject blank frames or text overflow before moving to TTS synthesis.",
                  "Record exact audio duration per slide to synchronize video frame timing.",
                ],
                narrationScript:
                  "Every automated media pipeline needs deterministic quality gates so learners never receive broken or silent slides.",
                durationSeconds: 45,
              },
            ],
          },
          {
            id: "les-ai-1-2",
            moduleId: "mod-ai-1",
            order: 2,
            title: "Reading: Schema Validation Before Rendering",
            type: "READING",
            durationMinutes: 9,
            summary:
              "How strict JSON contracts protect downstream PPTX and TTS renderers from malformed LLM outputs.",
            readingSections: [
              {
                heading: "Enforcing Deterministic Output Contracts",
                paragraphs: [
                  "Before passing AI-generated slide outlines to a PPTX template engine, validate every required field—title length, bullet array bounds, and non-empty narration script.",
                  "If validation fails after bounded retries, mark the GenerationJob as FAILED with an actionable error message so instructors can inspect or re-trigger.",
                ],
              },
            ],
          },
        ],
      },
    ],
  },
  {
    id: "course-postgresql-performance",
    slug: "postgresql-indexing-and-data-modeling",
    title: "PostgreSQL Data Modeling & Query Optimization",
    subtitle:
      "Design clean Flyway migrations, B-Tree & GIN indexes, and predictable execution plans.",
    description:
      "Practical database engineering for backend developers: indexing strategies, EXPLAIN ANALYZE walkthroughs, Flyway schema versioning, and sequence safety.",
    category: "Backend & Cloud",
    level: "BEGINNER",
    instructor: {
      name: "Hannah Brooks",
      title: "Database Reliability Engineer",
      avatarInitials: "HB",
    },
    rating: 4.7,
    reviewCount: 189,
    enrolledCount: 2110,
    estimatedHours: 6,
    thumbnailGradient: "from-emerald-600 via-teal-600 to-cyan-600",
    skills: ["PostgreSQL 16", "Flyway", "SQL Indexing", "EXPLAIN ANALYZE"],
    learningOutcomes: [
      "Read EXPLAIN ANALYZE query plans to spot sequential scan bottlenecks.",
      "Author idempotent, validate-safe Flyway SQL migrations.",
      "Design composite indexes aligned with real filter and sort patterns.",
    ],
    published: true,
    modules: [
      {
        id: "mod-pg-1",
        courseId: "course-postgresql-performance",
        order: 1,
        title: "Module 1: Indexing Fundamentals",
        description: "Choose the right index for OLTP read and write workloads.",
        lessons: [
          {
            id: "les-pg-1-1",
            moduleId: "mod-pg-1",
            order: 1,
            title: "Understanding B-Tree Indexes & Selectivity",
            type: "VIDEO",
            durationMinutes: 15,
            summary:
              "Learn how PostgreSQL navigates B-Tree pages and why column order matters in composite indexes.",
            transcript: [
              {
                timestamp: "00:00",
                text: "Let's inspect how an equality filter paired with a range filter behaves in a composite B-Tree index.",
              },
            ],
          },
          {
            id: "les-pg-1-2",
            moduleId: "mod-pg-1",
            order: 2,
            title: "Reading: Safe Flyway Migrations with ddl-auto=validate",
            type: "READING",
            durationMinutes: 6,
            summary:
              "Keep JPA entities and PostgreSQL DDL in lockstep across environments.",
            readingSections: [
              {
                heading: "Why Validate Mode Catches Drift Early",
                paragraphs: [
                  "Running Hibernate with ddl-auto=validate against Flyway-managed PostgreSQL ensures every entity column, constraint, and identity sequence matches production migrations before code ever ships.",
                ],
              },
            ],
          },
        ],
      },
    ],
  },
  {
    id: "course-docker-k8s-essentials",
    slug: "docker-compose-and-container-fundamentals",
    title: "Docker & Local Dev Infrastructure Essentials",
    subtitle:
      "Orchestrate multi-container databases, Redis, RabbitMQ, and healthchecks cleanly.",
    description:
      "Build reproducible local and CI development environments using Docker Compose, healthchecks, named volumes, and environment isolation.",
    category: "DevOps",
    level: "BEGINNER",
    instructor: {
      name: "David Patel",
      title: "Platform Infrastructure Lead",
      avatarInitials: "DP",
    },
    rating: 4.8,
    reviewCount: 156,
    enrolledCount: 1740,
    estimatedHours: 5,
    thumbnailGradient: "from-amber-500 via-orange-600 to-rose-500",
    skills: ["Docker Compose", "Healthchecks", "Networking", "Redis & RabbitMQ"],
    learningOutcomes: [
      "Write reliable Docker Compose healthchecks for PostgreSQL and RabbitMQ.",
      "Isolate persistent database volumes per microservice.",
      "Troubleshoot container networking and port mappings quickly.",
    ],
    published: true,
    modules: [
      {
        id: "mod-dk-1",
        courseId: "course-docker-k8s-essentials",
        order: 1,
        title: "Module 1: Multi-Service Compose Stacks",
        description: "Set up clean infrastructure stacks with zero port conflicts.",
        lessons: [
          {
            id: "les-dk-1-1",
            moduleId: "mod-dk-1",
            order: 1,
            title: "Container Healthchecks & Startup Ordering",
            type: "VIDEO",
            durationMinutes: 11,
            summary:
              "Ensure dependent services wait for healthy database sockets before booting.",
          },
          {
            id: "les-dk-1-2",
            moduleId: "mod-dk-1",
            order: 2,
            title: "Slide Deck: Volume & Secret Hygiene",
            type: "SLIDE",
            durationMinutes: 8,
            summary:
              "Keep .env credentials out of source control while keeping local onboarding effortless.",
            slides: [
              {
                id: "slide-dk-1",
                order: 1,
                title: "Template Env Files vs Real Secrets",
                bullets: [
                  "Commit example.env templates with non-sensitive placeholders.",
                  "Git-ignore real .env files containing tokens or API keys.",
                  "Mount named volumes for stateful PostgreSQL containers.",
                ],
                narrationScript:
                  "Always separate committed environment templates from runtime credentials.",
                durationSeconds: 35,
              },
            ],
          },
        ],
      },
    ],
  },
  {
    id: "course-api-security-oauth2",
    slug: "oauth2-oidc-and-api-security",
    title: "API Security: OAuth2, JWT & Role-Based Access Control",
    subtitle:
      "Implement stateless JWT authentication, JWKS key rotation, and fine-grained RBAC.",
    description:
      "Secure distributed web platforms end-to-end—from browser OAuth2 flows and CORS policies to resource-server permission enforcement.",
    category: "Backend & Cloud",
    level: "ADVANCED",
    instructor: {
      name: "Sofia Alvarez",
      title: "Application Security Architect",
      avatarInitials: "SA",
    },
    rating: 4.9,
    reviewCount: 274,
    enrolledCount: 1685,
    estimatedHours: 8,
    thumbnailGradient: "from-slate-700 via-blue-800 to-indigo-900",
    skills: ["OAuth2 / OIDC", "JWKS", "RBAC", "CORS"],
    learningOutcomes: [
      "Verify asymmetric JWT tokens at the gateway using public JWKS keys.",
      "Enforce permission-based authorization consistently across UI and API.",
      "Configure strict CORS origins without exposing wildcard credentials.",
    ],
    published: true,
    modules: [
      {
        id: "mod-sec-1",
        courseId: "course-api-security-oauth2",
        order: 1,
        title: "Module 1: Token Validation & Permission Models",
        description: "Move from coarse role checks to explicit permission claims.",
        lessons: [
          {
            id: "les-sec-1-1",
            moduleId: "mod-sec-1",
            order: 1,
            title: "Asymmetric Signing with JWKS",
            type: "VIDEO",
            durationMinutes: 13,
            summary:
              "How auth servers sign tokens with private keys while resource servers verify via JWKS.",
          },
          {
            id: "les-sec-1-2",
            moduleId: "mod-sec-1",
            order: 2,
            title: "Security Checkpoint Quiz",
            type: "QUIZ",
            durationMinutes: 8,
            summary: "Assess your grasp of JWT validation and RBAC boundaries.",
            assessmentId: 103,
            quizMeta: {
              questionCount: 2,
              passingScore: 50,
              timeLimitMinutes: 8,
              questions: [
                {
                  id: "q-sec-1",
                  prompt: "Why do resource services fetch public keys from a JWKS endpoint?",
                  options: [
                    "To verify JWT signatures without sharing the auth server's private signing key",
                    "To store user passwords in browser localStorage",
                    "To bypass HTTPS requirements",
                  ],
                  correctIndex: 0,
                  explanation:
                    "Public keys allow independent signature verification while keeping the private key isolated.",
                },
                {
                  id: "q-sec-2",
                  prompt: "Where must authorization ultimately be enforced?",
                  options: [
                    "Only by hiding buttons in the frontend React components",
                    "On the backend/API layer for every protected request",
                    "In HTML comments",
                  ],
                  correctIndex: 1,
                  explanation:
                    "Frontend guards improve UX, while backend security enforces real access control.",
                },
              ],
            },
          },
        ],
      },
    ],
  },
];

export const DEFAULT_SEED_ENROLLMENTS: LearnerEnrollmentState[] = [
  {
    courseId: "course-spring-microservices",
    enrolledAt: "2026-11-20T09:00:00.000Z",
    lastAccessedAt: "2026-12-03T08:30:00.000Z",
    lastLessonId: "les-sb-1-2",
    completedLessonIds: ["les-sb-1-1"],
    quizScores: {},
  },
  {
    courseId: "course-docker-k8s-essentials",
    enrolledAt: "2026-11-05T10:00:00.000Z",
    lastAccessedAt: "2026-11-18T16:45:00.000Z",
    lastLessonId: "les-dk-1-2",
    completedLessonIds: ["les-dk-1-1", "les-dk-1-2"],
    quizScores: {},
  },
];
