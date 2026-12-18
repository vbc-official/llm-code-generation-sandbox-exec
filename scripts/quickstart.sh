#!/usr/bin/env bash
set -euo pipefail

SKILL_ID="192"
SKILL_SLUG="llm-code-generation-sandbox-exec"
REPO_URL="https://github.com/vbc-official/llm-code-generation-sandbox-exec.git"
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

show_help() {
  cat <<EOF
Usage: bash scripts/quickstart.sh [--info | --inputs | --checklist | --template FILE | --validate FILE | --install DIR]
Skill: [${SKILL_ID}] ${SKILL_SLUG}
EOF
}

show_info() {
  printf 'Skill ID: %s\n' "${SKILL_ID}"
  printf 'Slug:     %s\n' "${SKILL_SLUG}"
  printf 'Repo:     %s\n' "${REPO_URL}"
}

show_inputs() {
  printf 'Required inputs for %s:\n' "${SKILL_SLUG}"
  printf '  - %s: %s\n' "Target Language & Toolchain" "Language runtime, package versions, linter/typechecker, and test runner."
  printf '  - %s: %s\n' "Sandbox Isolation Profile" "Container/microVM limits (CPU, RAM, disk, wall-clock timeout, network disabled or allowlisted)."
  printf '  - %s: %s\n' "Repo / Task Context" "Relevant source files, interfaces, and acceptance tests."
  printf '  - %s: %s\n' "Repair Budget" "Maximum edit-test cycles (typically 2 to 5) before aborting."
}

show_checklist() {
  printf 'Verification checklist for %s:\n' "${SKILL_SLUG}"
  printf '%s\n' "1. [ ] Hardened sandbox runner with CPU/RAM/network/timeout isolation."
  printf '%s\n' "2. [ ] Lint + typecheck + test verification pipeline."
  printf '%s\n' "3. [ ] Bounded self-repair loop with duplicate-error circuit breaker."
  printf '%s\n' "4. [ ] Test-tampering diff guard and clean artifact/patch exporter."
}

MODE="${1:---info}"
case "${MODE}" in
  --help|-h) show_help ;;
  --info) show_info ;;
  --inputs) show_inputs ;;
  --checklist) show_checklist ;;
  --template)
    OUT_FILE="${2:-input-template.json}"
    if command -v python >/dev/null 2>&1; then python "${SCRIPT_DIR}/run_skill.py" --template "${OUT_FILE}"; else node "${SCRIPT_DIR}/validate_skill.js" --template "${OUT_FILE}"; fi
    ;;
  --validate)
    IN_FILE="${2:?Missing input JSON file path}"
    if command -v python >/dev/null 2>&1; then python "${SCRIPT_DIR}/run_skill.py" --validate "${IN_FILE}"; else node "${SCRIPT_DIR}/validate_skill.js" --validate "${IN_FILE}"; fi
    ;;
  --install)
    TARGET_DIR="${2:-.agents/skills/${SKILL_SLUG}}"
    git clone "${REPO_URL}" "${TARGET_DIR}"
    ;;
  *)
    show_help
    exit 1
    ;;
esac
