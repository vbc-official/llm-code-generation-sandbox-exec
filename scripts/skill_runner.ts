import fs from "node:fs";
import path from "node:path";

export interface SkillInputSpec {
  field: string;
  detail: string;
}

export interface WorkflowStepSpec {
  stepTitle: string;
  actions: string[];
}

export interface SkillSpecification {
  id: string;
  slug: string;
  title: string;
  description: string;
  category: string;
  language: string;
  inputsRequired: SkillInputSpec[];
  workflowSteps: WorkflowStepSpec[];
  rules: string[];
  pitfalls: string[];
  checklist: string[];
}

export interface ValidationSummary {
  slug: string;
  ready: boolean;
  readinessPercent: number;
  presentFields: string[];
  missingFields: string[];
}

export const SKILL_SPEC: SkillSpecification = {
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

export function createInputTemplate(): Record<string, string> {
  const template: Record<string, string> = {};
  for (const item of SKILL_SPEC.inputsRequired) {
    template[item.field] = "";
  }
  return template;
}

export function validateSkillInput(payload: Record<string, unknown>): ValidationSummary {
  const presentFields: string[] = [];
  const missingFields: string[] = [];
  for (const item of SKILL_SPEC.inputsRequired) {
    const raw = payload[item.field];
    const hasValue = raw !== undefined && raw !== null && String(raw).trim().length > 0;
    if (hasValue) presentFields.push(item.field);
    else missingFields.push(item.field);
  }
  const total = SKILL_SPEC.inputsRequired.length;
  const readinessPercent = total > 0 ? Math.round((presentFields.length / total) * 1000) / 10 : 100;
  return { slug: SKILL_SPEC.slug, ready: missingFields.length === 0, readinessPercent, presentFields, missingFields };
}

export function buildDetailedAuditReport(payload: Record<string, unknown>): string {
  const summary = validateSkillInput(payload);
  const lines: string[] = [
    `# Audit Report: [${SKILL_SPEC.id}] ${SKILL_SPEC.title}`,
    `- Ready: ${summary.ready}`,
    `- Readiness: ${summary.readinessPercent}%`,
    `- Missing: ${summary.missingFields.join(", ") || "None"}`,
    "",
    "## Workflow Steps",
  ];
  SKILL_SPEC.workflowSteps.forEach((step, idx) => {
    lines.push(`${idx + 1}. **${step.stepTitle}**`);
    step.actions.forEach((a) => lines.push(`   - ${a}`));
  });
  lines.push("", "## Guardrails");
  SKILL_SPEC.rules.forEach((r) => lines.push(`- ${r}`));
  return lines.join("\n");
}

function runCli(): void {
  const args = process.argv.slice(2);
  if (args.includes("--checklist")) {
    console.log(SKILL_SPEC.checklist.map((item, idx) => `${idx + 1}. [ ] ${item}`).join("\n"));
    return;
  }
  const tplIdx = args.indexOf("--template");
  if (tplIdx !== -1 && args[tplIdx + 1]) {
    const outPath = path.resolve(args[tplIdx + 1]);
    fs.writeFileSync(outPath, JSON.stringify(createInputTemplate(), null, 2) + "\n", "utf8");
    console.log("Wrote template:", outPath);
    return;
  }
  const valIdx = args.indexOf("--validate");
  if (valIdx !== -1 && args[valIdx + 1]) {
    const parsed = JSON.parse(fs.readFileSync(path.resolve(args[valIdx + 1]), "utf8")) as Record<string, unknown>;
    const result = validateSkillInput(parsed);
    console.log(JSON.stringify(result, null, 2));
    if (!result.ready) process.exitCode = 2;
    return;
  }
  console.log(JSON.stringify({
    id: SKILL_SPEC.id,
    slug: SKILL_SPEC.slug,
    title: SKILL_SPEC.title,
    category: SKILL_SPEC.category,
    inputs: SKILL_SPEC.inputsRequired.map((x) => x.field),
  }, null, 2));
}

if (process.argv[1] && process.argv[1].endsWith("skill_runner.ts")) {
  runCli();
}
