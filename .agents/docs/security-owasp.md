# Application Security — OWASP

> Cross-cutting security rules for changes to mobile, API, contracts, web, and infrastructure in
> this monorepo. This guide complements ADRs and app-specific guides; ADRs and more restrictive
> local rules take precedence if they conflict.

## Purpose and limits

Every change must identify the affected data and trust boundaries, apply the relevant controls
below, and leave reviewable evidence. OWASP Top 10 is an awareness reference, not a compliance
checklist. Use OWASP ASVS for verifiable application and service requirements and OWASP MASVS for
the mobile client. Do not claim “OWASP compliant” merely because this guide was followed, lint/tests
passed, or no alerts were found: compliance requires scope assessment and verification of applicable
safeguards.

## Rules for every implementation

- **Deny access by default.** Authenticate and authorize each operation on the server; verify
  resource ownership, tenant, and scope on every read and write. Hiding client-side buttons is not
  authorization.
- **Validate inputs at trust boundaries.** Validate type, format, size, range, and enumeration with
  existing schemas; reject unexpected fields and do not trust client-side validation.
- **Use context-safe output.** Apply escaping/encoding or parameterized APIs appropriate to the
  destination. Never build SQL, commands, HTML, or file paths by concatenating untrusted input.
- **Minimize data.** Collect, retain, transmit, and expose only what is necessary. Do not put tokens,
  credentials, personal data, or sensitive payloads in logs, errors, analytics, or telemetry.
- **Secrets and cryptography.** Follow [secrets.md](./secrets.md) and app-specific guides. Use TLS
  in transit and platform-maintained storage/encryption mechanisms; do not implement custom
  cryptography or embed secrets in clients.
- **Prevent information leaks in errors.** Public responses must not reveal stack traces, SQL,
  secrets, internal configuration, or account existence when that enables enumeration. Keep details
  only in secure, redacted logs.
- **Abuse and availability.** Set reasonable size, pagination, time, concurrency, and rate limits
  for exposed operations. Protect authentication, recovery, uploads, and expensive operations from
  abuse; fail in a controlled way.
- **Dependencies and configuration.** Prefer maintained dependencies, minimize permissions and
  exposed surface, keep the lockfile current, and do not disable TLS verification, headers, or
  security controls to work around failures.
- **Security changes.** Do not silently weaken existing controls. Changes to auth, authorization,
  sessions, cryptography, data exposure, or perimeter require impact analysis and explicit review;
  architectural decisions follow ADRs.

## Rules by surface

### Mobile (React Native/Expo)

- Treat the app as a public client: no server secret, private key, or privileged credential may
  enter the bundle. `EXPO_PUBLIC_*` values are public.
- Tokens and sensitive data must follow the session strategy in ADRs and
  [mobile/secrets.md](./mobile/secrets.md); never use AsyncStorage/localStorage for secrets.
- Do not trust the client for authorization, prices, permissions, final validation, or operation
  integrity. The API must repeat the necessary controls.
- Restrict deep links, return URLs, WebViews, remote content, and intents to allowed schemes,
  hosts, and routes. Do not allow arbitrary navigation or expose tokens in URLs.
- Protect data in logs, clipboard, notifications, and screen snapshots where applicable; request
  only device permissions required by the feature.
- Send HTTP requests through the existing `apiClient`; never disable certificate validation.

### API and services

- Authenticate and authorize on the server by route and resource; prevent IDOR/BOLA and mass
  assignment.
- Validate body, query, params, headers, and uploads with schemas. Limit size, type, and content;
  never trust a file name/extension or pass input to shell/SQL.
- Use parameterized queries/ORM and appropriate transactions. Do not expose internal fields in
  DTOs; allow writes only to explicitly accepted fields.
- Protect sessions and credentials: use appropriate password hashing, random and protected tokens,
  expiration/rotation/revocation per ADRs, constant-time comparison where applicable, and rate
  limits on sensitive flows.
- CORS must allow only required origins; CORS does not replace authentication/CSRF. For cookie-based
  authentication, use secure attributes and flow-appropriate CSRF protection.
- Configure headers, HTTPS, timeouts, limits, and centralized error handling for the stack. Do not
  enable debugging, docs, or operational endpoints without assessing exposure in the environment.

### Contracts, data, and integrations

- Shared contracts validate shape and consistency but do not replace server-side authorization.
  Remove data consumers do not need.
- Apply authorization and validation to queues, jobs, webhooks, and integrations too; validate
  signatures, origin, timestamp, and replay according to the available protocol.
- Protect persisted data with access controls, retention rules, and compatible migrations. Do not
  store sensitive data in seeds, fixtures, or real snapshots.

## Required evidence in a change

For each relevant change, implementation and review must be able to answer:

1. Which sensitive data and trust boundaries were affected?
2. Where are inputs validated and where is authorization enforced on the server?
3. How are failures, abuse, and sensitive data in logs/responses handled?
4. Which tests or checks cover the control and negative cases?
5. Is there residual risk or a control that does not apply? Record the reason and required follow-up.

Changes to authentication, authorization, sessions, personal data, uploads, cryptography, or public
exposure require negative tests (unauthenticated, unauthorized, another user's resource, invalid
input, and relevant limits) and focused security review. Automated scanners are supporting evidence,
never proof by themselves. If a control cannot be verified, state the limitation; do not claim
compliance.

## OWASP references

- [OWASP ASVS 5.0](https://asvs.owasp.org/) — verifiable requirements for applications and services.
- [OWASP MASVS](https://mas.owasp.org/MASVS/) — mobile application security controls.
- [OWASP Top 10](https://owasp.org/www-project-top-ten/) — awareness of web risks; it does not
  replace a verification standard.
- [OWASP Cheat Sheet Series](https://cheatsheetseries.owasp.org/) — practical guidance by control.

When reviewing or creating verification controls, pin the standard version and select requirements
applicable to the risk and surface. Do not mix versions without recording it.
