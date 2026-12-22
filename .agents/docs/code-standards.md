# Code Standards — Context for AI

> Clean Code best practices, language-agnostic, that apply to **all** code in this monorepo
> (mobile and API). These are **hard rules**; the per-app `code-standards.md` files add
> framework-specific rules on top of these.

## Mandatory engineering principles

Apply these principles to all code, within the existing architecture and ADRs:

- **SOLID:** Keep each unit focused on one responsibility; extend behavior without unnecessary
  changes to stable code; ensure implementations preserve the contracts they replace; keep
  interfaces focused on their consumers; and depend on abstractions at meaningful boundaries.
  Introduce interfaces or dependency injection when they solve a concrete coupling problem, not
  merely to satisfy a pattern.
- **YAGNI (You Aren't Gonna Need It):** Implement current requirements; do not add speculative
  features, configuration, or abstractions for hypothetical future needs.
- **DRY (Don't Repeat Yourself):** Keep shared knowledge and rules in one appropriate place.
  Do not combine similar-looking code when it represents independent business rules.
- **KISS (Keep It Simple, Stupid):** Choose the simplest solution that meets the requirements
  while preserving correctness, security, accessibility, and maintainability.
- **Separation of concerns:** Keep interface, business rules, and infrastructure in their
  designated layers and respect the dependency direction documented for each app.
- **Composition over inheritance:** Prefer combining focused functions, hooks, and components;
  use inheritance only when it clearly fits the domain and preserves contracts.
- **Fail fast:** Validate inputs and preconditions at system boundaries and report errors clearly
  through the project's error-handling conventions. Do not expose sensitive information.
- **Principle of least astonishment:** Use predictable names, contracts, and behavior consistent
  with the project; make side effects explicit and avoid silent breaking changes.

## Variable naming

- **No diminutives.** Write `user`, not `u`; `config`, not `cfg`. Clarity beats brevity.
- Be **specific about what the variable represents**. `filtered` says nothing;
  `userStartWithLetterR` tells the reader exactly which subset it holds.
- **Avoid generic names**: `data`, `response`, `list`, `args`, `params`, `props`. Name by role
  and content, not by shape (`{ body, params }` instead of `(data, params)`).

## Booleans

- **Name as questions** using the prefixes `is`, `does`, `has`, `can`:
  `isUserMajority`, `isLoading`, `canUserAccessPayments`.
- Think **cause vs effect**: name the state that produces the effect, not the effect itself.
  Use `isFormSubmitting` (cause), not `isButtonDisabled` (effect).

Good vs bad:

```ts
const isUserMajority = user.age >= 18   // explicit Yes/No question
const filtered = list.filter(...)        // generic; what was filtered?
if (!isDisabled) {...}                   // negation; prefer isEnabled
```

## Conditionals

- **Avoid negation in `if`.** Invert the boolean or the condition so the branch reads positive.
- **Prefer early returns over `else`.** This keeps the happy path flat and the exit obvious.
- **Avoid nested conditions.** Flatten guards with early returns so each concern is one level
  deep.

```ts
// Prefer
if (!user) return
return user.name

// Over
if (user) {
  return user.name
} else {
  return null
}
```

## Cyclomatic complexity

- Keep each function's cyclomatic complexity at **10 or below** as a review guideline. When it is
  higher, simplify branching or split the function along meaningful responsibilities; do not split
  mechanically into helpers that hide the flow.
- Count decisions (`if`/`else if`, loops, `case`, `catch`, and conditional/logical branches) as
  complexity: each independent path increases the number of paths that must be understood and
  covered. Prefer guard clauses and straightforward data-driven mappings where they clarify intent.
- Treat 10 as a signal for review, not a reason to weaken validation, authorization, error handling,
  or edge-case behavior. If the function must remain above the guideline, document why and cover
  its branches with focused tests.
- This is a review rule; the current lint configuration does not enforce a cyclomatic-complexity
  threshold.

## Parameters and destructuring

- **Use objects as parameters** with descriptive, named members
  (`{ body, params }` instead of `(data, params)`). The call site reads like a sentence and
  order stops mattering.
- **Avoid `null` for optional params.** Omit the field or model the absence explicitly instead
  of passing `null`.

## Magic numbers

- **Name variables to indicate units.** A literal `100` means nothing; `discountInPercent`
  does. Follow the pattern `priceInCents`, `discountInPercent`, `dateInIso`, `intervalInHours`.
- Give semantic names to numbers that carry business meaning so intent survives refactors.

## Dependencies and abstractions

- In both API and mobile code, program against interfaces or abstractions rather than coupling
  consumers to concrete providers (for example, Mailgun). Use dependency injection where needed
  to supply implementations.

## Cross-references

- Mobile React Native specifics: `./mobile/code-standards.md`.
- API specifics: `./api/code-standards.md`.
