# Lead scoring rubric

The rubric is designed for a technology-services business where buying intent, project fit, budget readiness, urgency and access to a decision-maker matter.

| Signal | Points | Evidence |
|---|---:|---|
| Specific business need (more than a vague enquiry) | +2 | Defined website, app, CRM, automation or service requirement |
| Budget provided | +2 | An explicit amount or range in the message |
| Near-term timeline | +2 | Immediately, urgent, this week or this month |
| Other timeline provided | +1 | A stated but non-urgent timeline |
| Decision-maker confirmed | +2 | Founder, owner, CEO, director or explicitly says they decide |
| Reachable contact | +1 | Email or phone supplied |
| Student / homework / just browsing / free-only intent | -5 | Explicitly non-commercial or low-intent |
| Spam signal | -8 | Obvious spam or unrelated promotional content |

## Score bands

- **Hot:** 7 or more points. Strong need, buying readiness and/or urgency. Prepare a consultation invitation.
- **Warm:** 3–6 points. Genuine interest but one or more commercial details remain unclear. Prepare a personalised follow-up and ask no more than two critical questions.
- **Cold:** 2 or fewer points. Low intent, out of scope or insufficient evidence. Park in low-touch nurture.

## Confidence and overrides

Confidence is a heuristic based on completeness of need, budget, timeline, decision-maker and contact fields: `0.55 + 0.40 × completeness`, capped at 0.97. It is not a calibrated probability. Confidence below 0.65 triggers human review. Complaints, legal threats, abusive content and explicit requests for a human always trigger human review. Opt-out requests always suppress contact and set status to `Opted-out`, regardless of score. Prompt-injection instructions are ignored and cannot add score points.

## Why this fits a services business

Services deals generally require a concrete problem, a budget that can support delivery, a plausible timeline and access to someone who can approve the work. Hot recall is protected by giving urgency and explicit budget strong positive weight, while keeping sensitive and incomplete cases out of automated outreach. The rubric is intentionally interpretable so a human can challenge individual signals.
