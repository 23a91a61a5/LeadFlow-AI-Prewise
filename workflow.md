

flowchart TD

&#x20;   A\["Incoming Lead"] --> B{"Lead Source"}

&#x20;   B --> C\["Instagram"]

&#x20;   B --> D\["Website Form"]



&#x20;   C --> E\["Normalize Lead Data"]

&#x20;   D --> E



&#x20;   E --> F{"Duplicate Event or Lead?"}

&#x20;   F -->|Yes| G\["Record Duplicate / Ignore Repeat"]

&#x20;   F -->|No| H\["Extract Qualification Data"]



&#x20;   H --> I\["Validate with Pydantic"]

&#x20;   I --> J{"Extraction Successful?"}

&#x20;   J -->|No| K\["Deterministic Fallback"]

&#x20;   J -->|Yes| L\["Qualification Data"]

&#x20;   K --> L



&#x20;   L --> M\["Calculate Score and Confidence"]

&#x20;   M --> N{"Safety and Routing Checks"}



&#x20;   N -->|Opted Out| O\["Opted-out"]

&#x20;   N -->|Sensitive or Low Confidence| P\["Human Review"]

&#x20;   N -->|Normal Lead| Q{"Lead Category"}



&#x20;   Q -->|Hot| R\["Consultation Invitation Draft"]

&#x20;   Q -->|Warm| S\["Clarification / Follow-up Draft"]

&#x20;   Q -->|Cold| T\["Park Lead / Nurture"]



&#x20;   O --> U\["Save to SQLite"]

&#x20;   P --> U

&#x20;   R --> U

&#x20;   S --> U

&#x20;   T --> U



&#x20;   U --> V\["Update Lead Lifecycle and Audit History"]

&#x20;   V --> W\["Display in Dashboard"]



