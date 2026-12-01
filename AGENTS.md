# AGENTS.md — EduTech AI Platform (Microservice2026)

Project-wide instructions, architecture map, scope guardrails, and verification workflow for coding agents.

## Project Overview

- **Backend**: Java 21, Spring Boot 4.1.1, Spring Cloud 2025.1.3 (Eureka + Gateway), Spring Data JPA, PostgreSQL (DB-per-service), Redis, RabbitMQ.
- **Frontend**: React 19, TypeScript 5, Vite 7, Tailwind CSS v4, Radix UI / shadcn, Redux Toolkit, TanStack Query v5, React Hook Form + Zod, Vitest 3.
- **Infra**: Docker Compose (`backend/services/docker/exam-dev.yml`).

## Repository Map (Load Selectively)

| Area | Path | Purpose & Current State |
|---|---|---|
| Architecture docs | `docs/architecture.md` | Bounded contexts & monolith-to-microservice migration plan |
| Infra & scripts | `scripts/start-infra.ps1`, `scripts/verify.ps1`, `backend/services/docker/` | Local PostgreSQL (6 DBs), Redis, RabbitMQ (`exam-dev.yml`) |
| Discovery & Gateway | `backend/services/discovery-server` (`:8761`), `backend/services/api-gateway` (`:8090`) | Eureka registry, entry point, JWT, routing, CORS |
| Core implemented BE | `backend/services/assessment-service` (`:5000`), `grading-service` (`:5002`), `attempt-service/attempt-service` (`:7001`), `notification-service` (`:5001`) | Active Spring Boot services (`mvnw.cmd` present) |
| Skeleton BE services | `backend/services/course-service` (`:5010`), `user-service` (`:5020`), `reporting-service` (`:5030`) | Starter skeletons (use system `mvn -f <pom.xml>`) |
| Frontend app | `frontend/src/app/`, `frontend/src/shared/`, `frontend/src/features/` | `usermanagement`, `coursemanagement`, `testmanagement` (`:5173`) |
| Agent skills | `.agents/skills/`, `backend/.agents/skills/`, `frontend/.agents/skills/` | Project-scoped skills for workflow, BE/Docker, and FE |

## Context & Token Efficiency Rules

- **Locate before reading**: Search with `rg`/`grep` or inspect directory listings before opening files; read only the target function/block instead of whole files.
- **Load selectively**: Read only the service (`backend/services/<service>/`) or FE feature (`frontend/src/features/<feature>/`) relevant to the active task.
- **Delegate heavy exploration**: Use a subagent for multi-file codebase surveys so the main context stays clean.
- **Compact proactively**: Summarize resolved findings and dead ends before context fills up; persist decisions to `progress.md` and `session-handoff.md`.

## Startup Workflow

Before writing code in any session:

1. Read `AGENTS.md`, `progress.md`, `session-handoff.md`, and `feature_list.json`.
2. Run `git status` to inspect the working tree.
3. Pick **ONE** unfinished feature from `feature_list.json` whose `dependencies` are satisfied.
4. Read the target service/feature README and relevant existing files before editing.
5. Verify the baseline with the relevant verification command (or `./init.sh` / `.\scripts\verify.ps1`) if baseline status is unknown or code moved.

## Architectural & Scope Boundaries

- **One feature at a time**: Implement only the single selected feature; do not mix unrelated refactors or other services.
- **Stay in scope**: Respect bounded contexts in `docs/architecture.md` and `frontend/src/features/README.md`.
- **Database isolation**: Each backend service owns its own PostgreSQL database; never share JPA entities, repositories, or tables across services.
- **Communication contract**: Frontend calls API only through `api-gateway` (`:8090`). Sync service-to-service calls use REST; async workflows use RabbitMQ.
- **Secret safety**: Never commit `.env` files (`backend/services/docker/exam.env`, `frontend/.env`), credentials, `target/`, `node_modules/`, or `dist/`.

## Verification Commands

- **Harness & full baseline (Git Bash)**: `./init.sh`
- **Windows PowerShell verification**: `.\scripts\verify.ps1`
- **Frontend (`frontend/`)**:
  - Lint: `npm --prefix frontend run lint`
  - Test: `npm --prefix frontend test`
  - Build & Typecheck: `npm --prefix frontend run build`
- **Backend (`backend/services/<service>`)**:
  - Services with wrapper (`discovery-server`, `api-gateway`, `assessment-service`, `grading-service`, `notification-service`): `.\mvnw.cmd test`
  - `attempt-service/attempt-service`: `.\mvnw.cmd test`
  - Services without wrapper (`course-service`, `user-service`, `reporting-service`): `mvn -f backend\services\<service>\pom.xml test`
- **Harness check**: `node .agents/skills/harness-creator/scripts/validate-harness.mjs --target .`

## Definition of Done

A feature or task is done only when **all** of the following hold:

1. Implementation matches the feature scope and architectural boundaries.
2. Relevant tests and static/build checks pass after the final edit (`npm run lint`, `npm test`, `npm run build` for FE; `mvnw.cmd test` / `mvn test` for touched BE service).
3. Verification command and output summary are recorded as **Verification Evidence** in `progress.md`.
4. `feature_list.json`, `progress.md`, and `session-handoff.md` are updated before ending.

## End of Session

Before ending a session so the next session is cleanly restartable:

1. Update `feature_list.json` (`status`, `evidence`, `notes`) for the active feature.
2. Update `progress.md` (`Last Updated`, `Current State`, `What Was Done`, `Verification Evidence`, `Next`).
3. Update `session-handoff.md` (`Last Updated`, `Current Objective`, `Blockers`, `Files`, `Next Session`, `Recommended Next Step`).
4. Report exact `git status` and never claim a feature is complete without recorded verification output.
