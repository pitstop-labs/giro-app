---
name: quality-gates
description: Review completed changes in any monorepo application against its applicable architecture, engineering, security, and documentation rules. Run at the end of application tasks.
---

# Quality Gates

Run this skill at the end of a task that changes code, tests, configuration, data models, or technical documentation in an application in this monorepo. Give a final verdict: **aprovado** or **reprovado**.

## Review scope

1. Inspect the branch and working tree. Review staged and unstaged changes, untracked files, and commits on the current branch that are part of the task. Prefer the diff from the merge base with the repository's target branch; if the target cannot be established, state the limit and inspect available commits and working-tree changes. Exclude unrelated pre-existing changes.
2. Identify every application touched by the task from changed paths. For each one, read the root `AGENTS.md`, any applicable ancestor instructions, the app's own `AGENTS.md`, and its linked architecture, standards, security, limits, flow, and maintenance guides. If a guide points to ADRs or other sources of truth, inspect the relevant ones; higher-priority decisions take precedence.
3. Apply rules by scope: API rules to API changes, mobile rules to mobile changes, and each other application's own rules to its changes. For a task spanning applications, review each application separately and check their contracts and integration points. Do not apply one app's conventions to another unless a shared instruction explicitly requires it.
4. Trace affected callers, tests, fixtures, contracts, configuration, and exports. Check changed code against every applicable rule and distinguish confirmed violations from checks that could not be performed.

## Context synchronization

When changed code makes that application's existing technical context inaccurate or incomplete, update only the relevant existing documentation in the same task. Follow that application's maintenance guidance: document implemented behavior, not speculation. If an architecture change requires an ADR or equivalent decision, raise it rather than silently documenting it as approved. Do not fix unrelated documentation drift. Recheck changed context claims and links against the code.

## Verdict

- **aprovado** only when no applicable rule is violated and required context updates are complete. Report checks that could not run as limits; do not imply they passed.
- **reprovado** when a violation remains, required context is stale, or a required check fails. List each issue with file/location, the violated rule or evidence, and the concrete change needed. Then provide an ordered, checkable remediation plan. Do not silently fix product code as part of this review; the task owner applies the plan and reruns this skill.

Keep the report concise and evidence-based. Do not commit, push, or change unrelated files.
