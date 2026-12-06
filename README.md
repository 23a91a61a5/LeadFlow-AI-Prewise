\# LeadFlow AI – Intelligent Lead Qualification \& Routing



An AI-powered lead qualification and routing system developed as part of the Prewise AI Engineer Intern assignment.



\## Project Overview



LeadFlow AI processes incoming leads from Instagram and website forms, extracts relevant business information, evaluates lead quality, and recommends the next appropriate action.



The system helps businesses prioritize potential customers and reduce manual lead qualification work.



\## Key Features



\- Instagram and website lead input support

\- Structured lead information extraction

\- Qualification using need, budget, timeline, and decision-maker status

\- Hot, Warm, and Cold lead classification

\- Confidence-based routing

\- Human review for sensitive or low-confidence leads

\- Prompt injection detection

\- Duplicate event and cross-channel duplicate detection

\- SQLite database persistence

\- Lead lifecycle tracking and audit history

\- Pydantic schema validation

\- Deterministic fallback when an LLM is unavailable

\- Interactive web dashboard

\- Synthetic evaluation framework



\## Technology Stack



| Component | Technology |

|---|---|

| Backend | Python, FastAPI |

| Data validation | Pydantic |

| Database | SQLite |

| Frontend | HTML, CSS, JavaScript |

| AI integration | OpenAI API (optional) |

| Evaluation | Python |



\## Project Structure



```text

leadflow\\\_ai/

│

├── backend/

│   ├── app/

│   │   ├── main.py

│   │   ├── engine.py

│   │   ├── schemas.py

│   │   └── store.py

│   │

│   ├── static/

│   ├── evaluation.py

│   └── requirements.txt

│

├── README.md

├── workflow.md

├── prompt\\\_pack.md

├── scoring\\\_rubric.md

└── evaluation\\\_report.md

```



The structure above describes the main project files. Additional files may be present.



\## System Workflow



See \[workflow.md](workflow.md) for the complete lead processing workflow, including lead capture, qualification, scoring, safety checks, routing, and database persistence.



\## Documentation



The following documents explain the design and evaluation of LeadFlow AI:



\- \[AI Prompt Pack](prompt\_pack.md) – Prompt variants, extraction instructions, and safety rules.

\- \[Lead Scoring Rubric](docs/SCORING\_RUBRIC.md) – Scoring signals, classification thresholds, and routing rules.

\- \[Workflow Diagram](workflow.md) – End-to-end system workflow.

\- \[Evaluation Report](evaluation\_report.md) – Synthetic test results, metrics, and limitations.



\## Installation



\### 1. Clone the repository



```bash

git clone YOUR\\\_GITHUB\\\_REPOSITORY\\\_URL

cd leadflow\\\_ai

```



\### 2. Create a virtual environment



```bash

python -m venv .venv

```



\### 3. Activate the environment



Windows PowerShell:



```powershell

.\\\\.venv\\\\Scripts\\\\Activate.ps1

```



\### 4. Install dependencies



```bash

pip install -r backend/requirements.txt

```



\## Configuration



The application can use an OpenAI API key for LLM-based extraction.



Set the key locally in PowerShell:



```powershell

$env:OPENAI\\\_API\\\_KEY="your\\\_api\\\_key"

```



Do not commit API keys or other secrets to GitHub.



Without an API key, the application uses its deterministic fallback extraction implementation.



\## Run the Application



From the project root:



```bash

cd backend

python -m uvicorn app.main:app --reload

```



Open the dashboard:



http://127.0.0.1:8000



API health check:



http://127.0.0.1:8000/health



API documentation:



http://127.0.0.1:8000/docs



\## Run Evaluation



From the backend directory with the virtual environment activated:



```bash

python evaluation.py

```



The evaluation script tests classification, extraction, routing, duplicate handling, and processing latency.



See \[evaluation\_report.md](evaluation\_report.md) for the recorded results and limitations.



\## Lead Classification



| Category | Description |

|---|---|

| Hot | Strong buying signals and high qualification score |

| Warm | Some buying intent, but more information or follow-up is needed |

| Cold | Low buying intent or insufficient qualification signals |



Sensitive cases and low-confidence leads can be routed for human review.



\## Safety and Reliability



\- Structured validation of extracted information

\- Prompt injection detection

\- Sensitive-case escalation

\- Opt-out handling

\- Duplicate event protection

\- SQLite persistence

\- Audit history

\- Approved follow-up draft templates



Follow-up messages are generated as drafts/simulations. Real external messages are not sent by this application.



\## Evaluation



The current synthetic evaluation recorded:



\- 32 classification cases

\- 100% classification accuracy

\- 100% Hot lead recall

\- 100% routing accuracy

\- 32/32 extraction field checks passed



These are results on a small synthetic dataset, not a guarantee of real-world performance. Live LLM prompt comparison was not completed in the recorded run.



\## Future Improvements



\- Live Instagram webhook integration

\- Production website integrations

\- Larger real-world evaluation dataset

\- Live LLM prompt and model comparison

\- Token-cost monitoring

\- Improved duplicate-person record merging

\- Production deployment and load testing



\## Author



Developed for the Prewise AI Engineer Intern assignment.

