# Session Handoff

- **Last Updated**: 2026-12-01
- **Current Objective**: `F0-harness` is complete; next session is ready to begin coding `F1-infra-gateway`.

## Blockers

- **Local env files not yet created**: `backend/services/docker/exam.env` and `frontend/.env` do not exist yet (will be created from `.env.example` when starting local infra/FE).
- **Pre-existing FE baseline failures** (recorded for `F6-frontend-integration`): 4 `TS6133` errors in `frontend/src/app/pages/role-home/student/TraineeCurrentCoursesSection.tsx`, 6 failing tests across 3 test files (including `ClassAttendanceTab.test.tsx`, `ExamPolicyFlow.test.tsx`), and pre-existing ESLint errors in `frontend/src/`.

## Files

- `AGENTS.md` — Project rules, architecture map, context rules, verification commands, definition of done
- `feature_list.json` — Ordered feature backlog (`F0-harness` done; `F1-infra-gateway` through `F6-frontend-integration` pending)
- `progress.md` — Current status, installed skills summary, and baseline verification evidence
- `init.sh` & `scripts/verify.ps1` — Fail-fast verification entrypoints
- `frontend/eslint.config.js` — Updated `globalIgnores` to include `.agents`

## Next Session

1. Read `AGENTS.md`, `progress.md`, `session-handoff.md`, and `feature_list.json`.
2. Run `git status`.
3. Work on `F1-infra-gateway`: run `.\scripts\start-infra.ps1`, run `.\mvnw.cmd test` in `backend/services/discovery-server` and `backend/services/api-gateway`, and verify Eureka + Gateway routes.

## Recommended Next Step

Start `F1-infra-gateway` by running `.\scripts\start-infra.ps1` and testing `discovery-server` and `api-gateway`.
