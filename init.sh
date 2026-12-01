#!/bin/bash
set -e

echo "=== Harness Initialization: EduTech-AI-Platform ==="

echo "=== Validate harness structure ==="
node .agents/skills/harness-creator/scripts/validate-harness.mjs --target .

echo "=== Frontend lint ==="
npm --prefix frontend run lint

echo "=== Frontend tests ==="
npm --prefix frontend test

echo "=== Frontend build & typecheck ==="
npm --prefix frontend run build

echo "=== Verification Complete ==="
echo ""
echo "Next steps:"
echo "1. Read feature_list.json to see current feature state"
echo "2. Pick ONE unfinished feature whose dependencies are satisfied"
echo "3. For backend changes, also run mvnw.cmd test / mvn test on the modified service"
echo "4. Re-run verification and update progress.md before claiming done"
