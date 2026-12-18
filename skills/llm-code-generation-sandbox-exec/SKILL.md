---
name: llm-code-generation-sandbox-exec
description: >-
  Use when: Building coding agents, automated PR/bug-fix bots, or data-analysis agents that execute generated Python/JS/SQL code. Implements safe LLM code generation and automated debugging loops inside isolated sandboxes with static linting, deterministic test verification, and bounded self-repair. Produces: Hardened sandbox runner with CPU/RAM/network/timeout isolation. | Kích hoạt khi cần: Sinh mã trong Sandbox, Lint và tự sửa lỗi có kiểm chứng Test - Triển khai vòng lặp sinh mã và tự động gỡ lỗi LLM an toàn bên trong sandbox cô lập kết hợp lint tĩnh, chạy test tất định và tự sửa có giới hạn số bước..
---

# Sandboxed Code Generation, Linting, and Test-Verified Self-Repair (Sinh mã trong Sandbox, Lint và tự sửa lỗi có kiểm chứng Test)

> **Language Rule / Quy tắc ngôn ngữ:** Respond in the user's language (English or Vietnamese) or bilingually when requested.
> **Category / Danh mục:** AI, LLM & Agent Engineering | **Repository:** `vbc-official/llm-code-generation-sandbox-exec`
> **VI Summary:** Triển khai vòng lặp sinh mã và tự động gỡ lỗi LLM an toàn bên trong sandbox cô lập kết hợp lint tĩnh, chạy test tất định và tự sửa có giới hạn số bước.

## 1. When to Use / Khi nào kích hoạt
- Building coding agents, automated PR/bug-fix bots, or data-analysis agents that execute generated Python/JS/SQL code.
- Preventing LLM-generated code from touching host filesystems, credentials, or production networks.
- Replacing blind code generation with test-driven, linter-verified iterative repair.

## 2. Core Principles & Standards / Nguyên tắc & Tiêu chuẩn
- Never execute LLM-generated code directly on the host machine; always isolate inside an ephemeral container, microVM, or WASM sandbox.
- Verify generated code deterministically with formatters, static type/lint checks, and unit tests before declaring success.
- Feed concise, targeted compiler/test failure diffs back into the repair loop rather than dumping megabytes of logs.
- Cap repair iterations and revert or escalate cleanly when tests remain red.

## 3. Required Inputs / Dữ liệu đầu vào
| Input Field | Requirement & Format |
| :--- | :--- |
| **Target Language & Toolchain** | Language runtime, package versions, linter/typechecker, and test runner. |
| **Sandbox Isolation Profile** | Container/microVM limits (CPU, RAM, disk, wall-clock timeout, network disabled or allowlisted). |
| **Repo / Task Context** | Relevant source files, interfaces, and acceptance tests. |
| **Repair Budget** | Maximum edit-test cycles (typically 2 to 5) before aborting. |

## 4. Step-by-Step Workflow / Quy trình thực hiện
### Step 1: Provision Ephemeral Isolated Sandbox
  - Launch a disposable sandbox with non-root user, read-only rootfs (except `/workspace`), CPU/memory cgroup caps, and network egress disabled by default.
  - Ensure zero host environment variables, SSH keys, or cloud credentials are mounted into the sandbox.

### Step 2: Generate Minimal Diffs or Scoped Scripts
  - Provide exact surrounding file context and existing helper signatures so the model reuses project patterns instead of inventing APIs.
  - Prefer structured search-and-replace edits or unified diffs over rewriting entire large files.

### Step 3: Run Static Analysis Before Execution
  - Execute fast syntax, lint, and type checks (for example, `ruff`/`mypy` or `tsc`/`eslint`) immediately after applying edits.
  - Reject or repair static errors before running expensive test suites.

### Step 4: Execute Targeted Tests and Capture Concise Diagnostics
  - Run the relevant test suite inside the sandbox with a strict per-command timeout.
  - Extract only the failing test names, assertion diffs, and top stack frames (trimmed to <= 2,000 tokens) for the repair prompt.

### Step 5: Bound Self-Repair and Prevent Test Tampering
  - Allow up to `max_repairs` (for example, 3) iterations; abort if the same error repeats twice without progress.
  - Verify that the agent did not weaken, skip, or delete existing assertions just to make tests pass.

## 5. Rules, Formulas & Guardrails / Quy tắc kiểm soát
- Zero-Host-Trust Rule: Treat all LLM-generated code as untrusted input; enforce `network=none`, `read_only_host`, and `timeout <= 60s` per step.
- Anti-Cheating Guard: Diff-check test files after each run to ensure no assertions were removed or `@skip`ped unless explicitly requested.
- Progress Invariant: Terminate the repair loop early if two consecutive iterations produce identical failing test signatures.

## 6. Common Pitfalls & Verification Checklist / Lỗi thường gặp & Checklist nghiệm thu
### Common Pitfalls to Avoid
- [!] Running `exec()` or `subprocess` on LLM-generated code directly inside the production API server.
- [!] Letting the agent rewrite test expectations to match buggy implementation code.
- [!] Forwarding 10,000 lines of verbose build logs into the next prompt, blowing up context and confusing the model.

### Verification Checklist
- [ ] Hardened sandbox runner with CPU/RAM/network/timeout isolation.
- [ ] Lint + typecheck + test verification pipeline.
- [ ] Bounded self-repair loop with duplicate-error circuit breaker.
- [ ] Test-tampering diff guard and clean artifact/patch exporter.
