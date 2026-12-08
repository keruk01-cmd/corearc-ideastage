# 2026-12-08 — Company-managed AI, no end-user login

Latest explicit user decision supersedes ADR 010's mandatory personal sign-in:
users open the iPad web app without logging in; the developer connects company
AI credentials on the server. Keep corearc.kr/ideastage and remote updates.
Do not ask users to complete loopback ChatGPT login as the product workflow.

Company OSS permission was enabled according to the user. This is not evidence
that a company API key or a hosted ChatGPT credential has been provisioned.
An OPENAI_API_KEY environment variable exists locally; its ownership, remaining
credit and suitability for this company connection have not been established.
Do not equate ChatGPT workspace allowance with API credit or silently reuse a
personal OAuth session as a shared company backend.

Implementation: explicit server AI_CONNECTION_MODE=company enables a shared
company provider route. The browser receives readiness/model metadata only and
opens the workspace even when the server key is absent. The existing API-key
provider and its 20-request trial cap remain; company mode currently exposes
only the configured server model (default gpt-6.2-astra), without per-user model
selection. No user-level usage attribution is claimed in this mode.

Not delivered yet: verified company credential, live inference, production
hosting/path isolation, restricted pilot access without a login screen, iPad
validation. Do not publish this unauthenticated paid endpoint without resolving
pilot access/exposure. Phase 00 and full AI MVP remain BLOCKED.

User reports the hosted ChatGPT interest form has been submitted; approval and
publication have not been verified. That application is separate from this
server-managed connection.
