# Workflow diagram

```mermaid
flowchart TD
  A[Instagram DM / comment / lead form] --> N[Normalize payload]
  B[Website form] --> N
  N --> ID{Webhook event already processed?}
  ID -->|Yes| R[Return existing lead: idempotent]
  ID -->|No| DD{Email / phone match?}
  DD -->|Yes| DH[Append duplicate-channel history]
  DD -->|No| Q[Qualification agent]
  Q --> V[Pydantic schema validation]
  V -->|Invalid| RT[Retry once]
  RT -->|Still invalid / timeout| FB[Deterministic fallback]
  V -->|Valid| CRM[SQLite CRM]
  FB --> CRM
  CRM --> SC[Score + confidence + signals]
  SC --> G{Guardrail checks}
  G -->|Opt-out| O[Opted-out: suppress messages]
  G -->|Sensitive / human request / low confidence| H[Handed Over: human queue]
  G -->|Hot| HOT[Consultation invitation: simulated]
  G -->|Warm| WARM[Personal follow-up: simulated]
  G -->|Cold| COLD[Park / nurture]
  HOT --> AUD[Append audit activity]
  WARM --> AUD
  COLD --> AUD
  H --> AUD
  O --> AUD
  Q -. exception .-> ERR[Error queue]
  CRM --> AUD
```
