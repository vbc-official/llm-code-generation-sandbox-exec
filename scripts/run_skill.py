#!/usr/bin/env python3
"""Python runner and input validator for llm-code-generation-sandbox-exec."""

import argparse
import json
import sys
from pathlib import Path
from typing import Any, Dict, List

SKILL_SPEC: Dict[str, Any] = json.loads(r"""{
  "id": "192",
  "slug": "llm-code-generation-sandbox-exec",
  "title": "Sandboxed Code Generation, Linting, and Test-Verified Self-Repair",
  "description": "Implements safe LLM code generation and automated debugging loops inside isolated sandboxes with static linting, deterministic test verification, and bounded self-repair.",
  "category": "AI, LLM & Agent Engineering",
  "language": "en",
  "nd30Compliant": false,
  "inputsRequired": [
    {
      "field": "Target Language & Toolchain",
      "detail": "Language runtime, package versions, linter/typechecker, and test runner."
    },
    {
      "field": "Sandbox Isolation Profile",
      "detail": "Container/microVM limits (CPU, RAM, disk, wall-clock timeout, network disabled or allowlisted)."
    },
    {
      "field": "Repo / Task Context",
      "detail": "Relevant source files, interfaces, and acceptance tests."
    },
    {
      "field": "Repair Budget",
      "detail": "Maximum edit-test cycles (typically 2 to 5) before aborting."
    }
  ],
  "workflowSteps": [
    {
      "stepTitle": "Provision Ephemeral Isolated Sandbox",
      "actions": [
        "Launch a disposable sandbox with non-root user, read-only rootfs (except `/workspace`), CPU/memory cgroup caps, and network egress disabled by default.",
        "Ensure zero host environment variables, SSH keys, or cloud credentials are mounted into the sandbox."
      ]
    },
    {
      "stepTitle": "Generate Minimal Diffs or Scoped Scripts",
      "actions": [
        "Provide exact surrounding file context and existing helper signatures so the model reuses project patterns instead of inventing APIs.",
        "Prefer structured search-and-replace edits or unified diffs over rewriting entire large files."
      ]
    },
    {
      "stepTitle": "Run Static Analysis Before Execution",
      "actions": [
        "Execute fast syntax, lint, and type checks (for example, `ruff`/`mypy` or `tsc`/`eslint`) immediately after applying edits.",
        "Reject or repair static errors before running expensive test suites."
      ]
    },
    {
      "stepTitle": "Execute Targeted Tests and Capture Concise Diagnostics",
      "actions": [
        "Run the relevant test suite inside the sandbox with a strict per-command timeout.",
        "Extract only the failing test names, assertion diffs, and top stack frames (trimmed to <= 2,000 tokens) for the repair prompt."
      ]
    },
    {
      "stepTitle": "Bound Self-Repair and Prevent Test Tampering",
      "actions": [
        "Allow up to `max_repairs` (for example, 3) iterations; abort if the same error repeats twice without progress.",
        "Verify that the agent did not weaken, skip, or delete existing assertions just to make tests pass."
      ]
    }
  ],
  "rules": [
    "Zero-Host-Trust Rule: Treat all LLM-generated code as untrusted input; enforce `network=none`, `read_only_host`, and `timeout <= 60s` per step.",
    "Anti-Cheating Guard: Diff-check test files after each run to ensure no assertions were removed or `@skip`ped unless explicitly requested.",
    "Progress Invariant: Terminate the repair loop early if two consecutive iterations produce identical failing test signatures."
  ],
  "pitfalls": [
    "Running `exec()` or `subprocess` on LLM-generated code directly inside the production API server.",
    "Letting the agent rewrite test expectations to match buggy implementation code.",
    "Forwarding 10,000 lines of verbose build logs into the next prompt, blowing up context and confusing the model."
  ],
  "checklist": [
    "Hardened sandbox runner with CPU/RAM/network/timeout isolation.",
    "Lint + typecheck + test verification pipeline.",
    "Bounded self-repair loop with duplicate-error circuit breaker.",
    "Test-tampering diff guard and clean artifact/patch exporter."
  ]
}""")


def build_template() -> Dict[str, str]:
    """Create starter JSON keyed by every required field."""
    return {item["field"]: "" for item in SKILL_SPEC["inputsRequired"]}


def validate_payload(payload: Dict[str, Any]) -> Dict[str, Any]:
    """Validate input JSON against required fields."""
    missing: List[str] = []
    present: List[str] = []
    for item in SKILL_SPEC["inputsRequired"]:
        field = item["field"]
        val = payload.get(field)
        if val is None or (isinstance(val, str) and not val.strip()):
            missing.append(field)
        else:
            present.append(field)
    total = len(SKILL_SPEC["inputsRequired"])
    score = round((len(present) / total) * 100, 1) if total else 100.0
    return {
        "skill": SKILL_SPEC["slug"],
        "ready": len(missing) == 0,
        "readinessPercent": score,
        "presentFields": present,
        "missingFields": missing,
    }


def render_runbook(payload: Dict[str, Any]) -> str:
    """Render structured Markdown runbook from supplied inputs."""
    lines = [
        f"# Runbook: [{SKILL_SPEC['id']}] {SKILL_SPEC['title']}",
        f"- Category: {SKILL_SPEC['category']}",
        "",
        "## Provided Inputs",
    ]
    for item in SKILL_SPEC["inputsRequired"]:
        field = item["field"]
        lines.append(f"- **{field}**: {payload.get(field, '<missing>')}")
    lines.append("")
    lines.append("## Workflow Steps")
    for idx, step in enumerate(SKILL_SPEC["workflowSteps"], start=1):
        lines.append(f"{idx}. **{step['stepTitle']}**")
        for act in step["actions"]:
            lines.append(f"   - {act}")
    lines.append("")
    lines.append("## Checklist")
    for chk in SKILL_SPEC["checklist"]:
        lines.append(f"- [ ] {chk}")
    return "\n".join(lines)


def main() -> int:
    parser = argparse.ArgumentParser(description=f"Runner for {SKILL_SPEC['slug']}")
    parser.add_argument("--info", action="store_true")
    parser.add_argument("--checklist", action="store_true")
    parser.add_argument("--template", metavar="FILE")
    parser.add_argument("--validate", metavar="FILE")
    parser.add_argument("--runbook", metavar="FILE")
    args = parser.parse_args()

    if args.template:
        out_path = Path(args.template)
        out_path.write_text(json.dumps(build_template(), indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
        print(f"Wrote starter input template to {out_path}")
        return 0
    if args.validate:
        data = json.loads(Path(args.validate).read_text(encoding="utf-8"))
        report = validate_payload(data)
        print(json.dumps(report, indent=2, ensure_ascii=False))
        return 0 if report["ready"] else 2
    if args.runbook:
        data = json.loads(Path(args.runbook).read_text(encoding="utf-8"))
        print(render_runbook(data))
        return 0
    if args.checklist:
        for idx, chk in enumerate(SKILL_SPEC["checklist"], start=1):
            print(f"{idx}. [ ] {chk}")
        return 0

    print(json.dumps({
        "id": SKILL_SPEC["id"],
        "slug": SKILL_SPEC["slug"],
        "title": SKILL_SPEC["title"],
        "category": SKILL_SPEC["category"],
        "requiredInputCount": len(SKILL_SPEC["inputsRequired"]),
        "workflowStepCount": len(SKILL_SPEC["workflowSteps"]),
    }, indent=2, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    sys.exit(main())
