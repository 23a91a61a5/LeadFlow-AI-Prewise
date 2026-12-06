\# LeadFlow AI – Evaluation Report



\## 1. Overview



LeadFlow AI is an agentic lead qualification and routing system developed for the Prewise AI Engineer Intern assignment.



It processes incoming leads, extracts qualification information, assigns Hot/Warm/Cold categories, and recommends appropriate next actions.



\## 2. Evaluation Methodology



The system was evaluated using synthetic test data covering:



\- Hot leads

\- Warm leads

\- Cold leads

\- Ambiguous messages

\- Prompt injection attempts

\- Sensitive requests requiring human review

\- Noisy and incomplete messages

\- Duplicate events and cross-channel duplicates



The evaluation included 32 classification cases and 8 extraction cases.



\## 3. Classification Results



| Metric | Result |

|---|---:|

| Total test cases | 32 |

| Correct classifications | 32 |

| Accuracy | 100% |

| Hot lead recall | 100% |

| Routing accuracy | 100% |



\### Confusion Matrix



| Actual / Predicted | Hot | Warm | Cold |

|---|---:|---:|---:|

| Hot | 6 | 0 | 0 |

| Warm | 0 | 10 | 0 |

| Cold | 0 | 0 | 16 |



Precision and recall were 100% for all three classes on this synthetic test set.



\## 4. Extraction Results



Eight test cases were used to evaluate four qualification fields.



| Field | Correct | Accuracy |

|---|---:|---:|

| Need | 8/8 | 100% |

| Budget | 8/8 | 100% |

| Timeline | 8/8 | 100% |

| Decision-maker | 8/8 | 100% |



These results use the evaluation script's field-matching rules and should not be interpreted as proof of perfect real-world extraction.



\## 5. Reliability Results



| Test | Result |

|---|---|

| Repeated event ID handling | Passed |

| Cross-channel duplicate detection | Passed |

| Sensitive lead handling | Passed |

| Prompt injection test cases | Passed |



\## 6. Performance



\- Average processing latency: approximately 151.65 ms.

\- Maximum processing latency: approximately 172.51 ms.



These measurements are from a local synthetic evaluation run and are not production load-test results.



\## 7. Prompt Variant Comparison



The evaluation script supports strict and recall-oriented prompt variants.



However, no OPENAI\_API\_KEY was configured during this evaluation. Both variants therefore used the deterministic fallback implementation.



A live comparison between two LLM prompt variants was not performed. This remains an improvement required for a complete LLM-based evaluation.



\## 8. Failure Analysis and Limitations



1\. The evaluation dataset is small and synthetic.

2\. Real-world Instagram and website messages may contain more complex language and missing information.

3\. Deterministic fallback extraction is less flexible than a properly evaluated LLM.

4\. Live LLM prompt comparison and token-cost measurement remain pending.

5\. The latency results do not represent production traffic.

6\. External follow-up messages are simulated; the application does not claim to send real messages.



\## 9. Future Improvements



\- Evaluate with a larger and more diverse real-world-style dataset.

\- Compare multiple LLM prompt variants using a configured API.

\- Measure token usage and cost.

\- Add production webhook integrations.

\- Improve duplicate-person record merging.

\- Add monitoring, deployment, and load testing.



\## 10. Conclusion



LeadFlow AI successfully completed the current synthetic classification, extraction, routing, and reliability tests.



The system demonstrates a structured lead qualification workflow with deterministic fallback behavior, validation, duplicate protection, and human-review handling. Further testing is necessary before production deployment.

