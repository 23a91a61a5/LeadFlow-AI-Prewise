# Evaluation Report

Dataset: 31 synthetic leads. No live customer data is used. When OPENAI_API_KEY is unset, extraction uses the deterministic fallback for both prompt variants.

## Prompt variant comparison

| Variant | Accuracy | Hot recall | Mean latency (ms) |
|---|---:|---:|---:|
| Prompt strict | 0.806 | 1.000 | 0.069 |
| Prompt recall | 0.806 | 1.000 | 0.048 |

## Full API workflow / CRM run

- Requests processed: 31
- Unique CRM records stored: 29
- Cross-channel deduplication: PASS
- Repeated webhook idempotency: PASS
- Mean API processing latency: 30.839 ms

## Additional workflow metrics

- Field extraction accuracy (budget, timeline, decision-maker; 93 labelled checks): 0.968
- Routing correctness against documented policy: 1.000
- Duplicate-case handling correctness in synthetic set: 1.000
- Mean local processing latency: 0.069 ms
- Estimated cost per lead: $0.00 (deterministic fallback)

## Strict prompt confusion matrix

| Actual \ Predicted | Hot | Warm | Cold |
|---|---:|---:|---:|
| Hot | 6 | 0 | 0 |
| Warm | 0 | 11 | 6 |
| Cold | 0 | 0 | 8 |

## Per-class metrics

| Class | Precision | Recall | F1 |
|---|---:|---:|---:|
| Hot | 1.000 | 1.000 | 1.000 |
| Warm | 1.000 | 0.647 | 0.786 |
| Cold | 0.571 | 1.000 | 0.727 |

## Failure analysis

Misclassified cases: 6 of 31.
- **A01**: expected Warm, predicted Cold. Cold lead: 0 rubric points. Signals: limited buying-intent evidence.
- **A02**: expected Warm, predicted Cold. Cold lead: 0 rubric points. Signals: limited buying-intent evidence.
- **A03**: expected Warm, predicted Cold. Cold lead: 2 rubric points. Signals: specific_business_need.
- **A04**: expected Warm, predicted Cold. Cold lead: 2 rubric points. Signals: specific_business_need.
- **A05**: expected Warm, predicted Cold. Cold lead: 2 rubric points. Signals: specific_business_need.
- **N03**: expected Warm, predicted Cold. Cold lead: 2 rubric points. Signals: specific_business_need.

## Limitations and interpretation

- Synthetic dataset is small and intentionally curated; these metrics are not production performance estimates.
- Field extraction accuracy covers only three labelled fields (budget, timeline, decision-maker); the free-text need field still requires human review.
- Cost per lead is $0 only in deterministic fallback mode. If an LLM key is configured, token usage and actual provider billing are not yet instrumented, so cost is reported as not measured.
- Duplicate scenarios are executed through the API in an isolated SQLite database; results include both email/phone deduplication and event-id idempotency checks.
- If the API key is absent, both prompt variants run through the same deterministic fallback; their equal scores are not evidence that the prompts perform equally. Set OPENAI_API_KEY and rerun to obtain a true same-model prompt comparison.
