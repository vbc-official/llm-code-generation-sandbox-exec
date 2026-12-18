#!/usr/bin/env node
"use strict";

const fs = require("fs");
const path = require("path");

const SKILL_SPEC = {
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
};

function buildTemplate() {
  const tpl = {};
  for (const item of SKILL_SPEC.inputsRequired) {
    tpl[item.field] = "";
  }
  return tpl;
}

function validateInput(payload) {
  const present = [];
  const missing = [];
  for (const item of SKILL_SPEC.inputsRequired) {
    const val = payload[item.field];
    if (val === undefined || val === null || String(val).trim() === "") missing.push(item.field);
    else present.push(item.field);
  }
  const total = SKILL_SPEC.inputsRequired.length;
  const score = total > 0 ? Math.round((present.length / total) * 1000) / 10 : 100;
  return { slug: SKILL_SPEC.slug, ready: missing.length === 0, readinessPercent: score, presentFields: present, missingFields: missing };
}

function main() {
  const args = process.argv.slice(2);
  const tplIdx = args.indexOf("--template");
  if (tplIdx !== -1 && args[tplIdx + 1]) {
    const target = path.resolve(args[tplIdx + 1]);
    fs.writeFileSync(target, JSON.stringify(buildTemplate(), null, 2) + "\n", "utf8");
    console.log("Created template:", target);
    return;
  }
  const valIdx = args.indexOf("--validate");
  if (valIdx !== -1 && args[valIdx + 1]) {
    const result = validateInput(JSON.parse(fs.readFileSync(path.resolve(args[valIdx + 1]), "utf8")));
    console.log(JSON.stringify(result, null, 2));
    if (!result.ready) process.exitCode = 2;
    return;
  }
  if (args.includes("--checklist")) {
    SKILL_SPEC.checklist.forEach((item, i) => console.log(`${i + 1}. [ ] ${item}`));
    return;
  }
  console.log(JSON.stringify({
    id: SKILL_SPEC.id,
    slug: SKILL_SPEC.slug,
    title: SKILL_SPEC.title,
    category: SKILL_SPEC.category,
    requiredFields: SKILL_SPEC.inputsRequired.map((x) => x.field),
  }, null, 2));
}

if (require.main === module) {
  main();
}

module.exports = { SKILL_SPEC, buildTemplate, validateInput };
