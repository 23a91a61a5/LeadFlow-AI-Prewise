# Mini PRD — LeadFlow AI

## Product summary

LeadFlow AI is a lightweight lead operations workflow for a small technology-services business receiving inbound enquiries from Instagram and its website. It reduces manual copying and inconsistent triage while preserving human control for uncertain or sensitive cases.

## Users

- **Sales / business owner:** wants to identify urgent, qualified opportunities quickly.
- **Lead operations coordinator:** wants one normalized CRM record, clear next action and an activity trail.
- **Human reviewer:** handles low-confidence, sensitive, complaint and explicit human-request cases.

## Goals and success measures

- Capture both channel types into one schema.
- Prevent duplicate people and duplicate webhook processing.
- Reduce time from enquiry to first triage decision.
- Protect hot-lead recall without automatically contacting sensitive or opted-out people.
- Make every score and action explainable.

Suggested production metrics: median speed-to-lead under 1 minute; hot-lead recall above 90% on a representative labelled set; duplicate record rate below 1%; 100% suppression of opted-out leads; human handover acceptance rate tracked weekly.

## Scope

**Automated:** payload normalization, extraction, completeness checks, score recommendation, deduplication, idempotency, approved follow-up preparation, audit history and error queue.

**Human-owned:** sensitive conversations, low-confidence cases, negotiation, final commitments, scheduling confirmation and closure decisions.

**Out of scope for this prototype:** approved Meta Instagram API integration, real email/WhatsApp delivery, live calendar booking, production authentication and multi-tenant access controls.

## Risks and mitigations

- **Hallucinated details or commitments:** use constrained templates; do not claim availability or pricing.
- **Prompt injection:** treat message as untrusted data; score with code-based signals.
- **PII exposure:** synthetic dataset, environment variables for secrets, mask contacts in production logs.
- **Duplicate submissions:** idempotency key plus email/phone matching.
- **Model outage / malformed output:** retry once, deterministic fallback, error queue.
- **Incorrect automation:** human review for low confidence and sensitive content; opt-out overrides every action.

## Product assumptions

One initial automated follow-up is allowed in this demo. Follow-ups are simulated and no real contact is made. SQLite is sufficient for local demonstration; production should migrate to managed Postgres/Supabase with authentication, retention and access controls.
