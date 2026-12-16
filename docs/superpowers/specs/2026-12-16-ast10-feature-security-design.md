# AST10 Context and Feature Security Check — Design

## Intent

Give agents and developers a concise Giro-specific reference to OWASP Agentic Skills Top 10 (AST10) and require a proportionate security check when implementing each feature.

## Goals

- Explain the AST10 risks in the context of this repository's agent instructions, skills, tools, and integrations.
- Add a mandatory, short security review to the repository feature workflow.
- Point to existing API, mobile, and shared secrets policies instead of duplicating them.
- Make the review record applicable risks, mitigations, tests, or why a risk does not apply.

## Non-goals

- Build an automated scanner or CI security gate.
- Treat AST10 as a general application security standard or claim complete OWASP coverage.
- Replace existing secrets, architecture, or app-specific rules.

## Constraints

- Keep the canonical contextual guide under `.agents/docs/`.
- Follow the source of truth hierarchy in `AGENTS.md` and preserve existing quality gates.
- Describe AST10 as risks for agentic skills; map them to Giro features only when relevant.
- Link to the OWASP project and record that its content can evolve.

## Approaches

1. **Guide only:** document AST10 in `.agents/docs`; this provides context but does not make feature reviews consistent.
2. **Guide plus repository gate (selected):** add the contextual guide and a compact required feature security check in the root `AGENTS.md`, with a link to the guide and existing policies. This meets both the context and workflow needs without duplicating detailed controls.

## Design

Create `.agents/docs/agentic-skills-security.md` with a concise AST10 summary, the ten risk categories, applicability guidance for Giro's AI-agent and non-agent features, practical review questions, mitigations, and source links. Add a security review item to the root `AGENTS.md` quality gates requiring feature work to identify changed trust boundaries, sensitive data/secrets, authorization, external or agent/tool actions, relevant tests or controls, and explicitly state when AST10-specific risks do not apply. Keep detailed implementation requirements in the existing security and app-specific documents.

## Acceptance

- A developer can identify the ten AST10 categories and when they apply to Giro.
- Feature instructions require a security check and direct readers to the applicable existing policies.
- Documentation does not suggest AST10 covers all application security concerns.
