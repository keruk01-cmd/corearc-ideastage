# Hosted ChatGPT application — registration preparation

The user reported submitting the interest form on 2026-12-08. Approval and client registration are unverified. The current pilot uses the company API as described in [ADR 011](ADR/011-company-managed-ai.md). The product description below is the earlier application draft.

### Product description

IDEASTAGE is an architectural 3D ideation web app in development, planned for https://corearc.kr/ideastage. It is designed for iPad Safari and installation as a PWA, with updates delivered remotely by the developer. The initial pilot is for an architecture firm's principal.

Users will describe or revise architectural concepts using natural language, sketches on a live 3D view, and image references. The app is intended to generate and revise monochrome 3D meshes, preserve version history, validate generated geometry, and export meshes in Rhino 8 .3dm format.

We are requesting both Sign in with ChatGPT and permission for each user to use their own eligible ChatGPT plan for AI requests within this remotely hosted app. Users must be able to complete sign-in directly on an iPad, without a companion PC application. We seek the supported hosted-app integration, HTTPS callback registration, and applicable eligibility requirements for personal-plan inference. Public hosted sign-in and personal-plan inference have not yet been validated.

## After submission

1. Record the actual confirmation and submission date without recording credentials or tokens. A waitlist submission is not approval.
2. When OpenAI enables the organization, register the hosted OAuth client with the exact implemented HTTPS callback URL; do not reuse the loopback-only registration.
3. Confirm personal ChatGPT plan inference entitlement separately from identity sign-in. Follow the integration supplied for the approved hosted use case.
4. Test with eligible Platform organization members during review, then publish the approved production client for external users.
5. Verify iPad sign-in, per-user isolation, actual personal-plan requests, version preservation, export, and remote PWA updates before declaring delivery complete.



## Official references

- https://developers.openai.com/siwc/request-client-id
- https://developers.openai.com/siwc/website
- https://developers.openai.com/siwc/token-sharing-open-source
- https://openai.com/form/sign-in-with-chatgpt-interest/
