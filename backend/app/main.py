
from pathlib import Path
import json
import re
import hashlib

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from .schemas import LeadIn
from . import store
from .engine import (
    extract_with_llm,
    score_lead,
    choose_action,
    approved_followup,
    MODEL_VERSION,
    PROMPT_VERSION,
    _contains,
    OPTOUT_PATTERNS
)


# --------------------------------------------------
# APPLICATION INITIALIZATION
# --------------------------------------------------

app = FastAPI(
    title="LeadFlow AI API",
    version="1.0.0",
    description="Agentic lead capture, qualification, scoring and routing"
)

# Static dashboard directory
STATIC_DIR = Path(__file__).parent / "static"

# Serve CSS and JavaScript files
app.mount(
    "/static",
    StaticFiles(directory=STATIC_DIR),
    name="static"
)

# CORS configuration
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"]
)

# Initialize database
store.init_db()


# --------------------------------------------------
# DASHBOARD HOMEPAGE
# --------------------------------------------------

@app.get("/")
def home():
    return FileResponse(STATIC_DIR / "index.html")


# --------------------------------------------------
# LEAD SERIALIZATION
# --------------------------------------------------

def serialize(r):
    return {
        "id": r["id"],
        "source": r["source"],
        "name": r["name"],
        "email": r["email"],
        "phone": r["phone"],
        "message": r["message"],
        "qualification": json.loads(r["qualification"]),
        "score": r["score"],
        "reason": r["reason"],
        "confidence": r["confidence"],
        "status": r["status"],
        "owner": r["owner"],
        "created_at": r["created_at"],
        "updated_at": r["updated_at"],
        "history": json.loads(r["history"]),
        "model_version": r["model_version"],
        "prompt_version": r["prompt_version"],
        "automated_messages": r["automated_messages"],
        "opted_out": bool(r["opted_out"])
    }


# --------------------------------------------------
# HEALTH CHECK
# --------------------------------------------------

@app.get("/health")
def health():
    return {
        "status": "ok",
        "service": "LeadFlow AI",
        "model": MODEL_VERSION
    }


# --------------------------------------------------
# LEAD INGESTION WEBHOOK
# --------------------------------------------------

@app.post("/webhooks/lead")
def ingest(payload: LeadIn):
    try:

        # Idempotency: ignore repeated webhook events
        existing = store.get_by_event(payload.event_id)

        if existing:
            return {
                "duplicate_event": True,
                "lead": serialize(existing),
                "message": "Repeated webhook ignored."
            }

        # Cross-channel duplicate detection
        duplicate = store.find_duplicate(
            payload.email,
            payload.phone
        )

        if duplicate:
            store.append_history(
                duplicate["id"],
                "duplicate_source",
                f"Additional submission from {payload.source}; "
                f"event {payload.event_id} linked to existing lead."
            )

            refreshed = next(
                r for r in store.all_leads()
                if r["id"] == duplicate["id"]
            )

            return {
                "duplicate_person": True,
                "lead": serialize(refreshed),
                "message": "Existing lead matched by email/phone; no new record created."
            }

        # AI qualification
        q, model = extract_with_llm(payload)

        # Opt-out protection
        if _contains(OPTOUT_PATTERNS, payload.message):

            score = "Cold"
            reason = "Opt-out detected. Automated contact is disabled."
            confidence = 0.99
            final_status = "Opted-out"
            action_detail = "No message sent."
            signals = ["opt_out_detected"]

        else:

            score, reason, confidence, signals = score_lead(
                payload,
                q
            )

            final_status, action_detail = choose_action(
                payload,
                score,
                confidence
            )

        # Create lead record
        record = store.create_lead({
            "source": payload.source,
            "event_id": payload.event_id,
            "name": payload.name,
            "email": payload.email,
            "phone": payload.phone,
            "message": payload.message,
            "qualification": q.model_dump(),
            "score": score,
            "reason": reason,
            "confidence": confidence,
            "status": "New",
            "model_version": model,
            "prompt_version": PROMPT_VERSION,
            "automated_messages": 0,
            "opted_out": final_status == "Opted-out",
            "signals": signals
        })

        # Enforce lifecycle transitions in backend code
        if final_status != "Opted-out":

            store.update_status(record["id"], "Qualifying")
            store.update_status(record["id"], "Scored")

            store.append_history(
                record["id"],
                "qualification",
                json.dumps(q.model_dump(), ensure_ascii=False)
            )

            store.append_history(
                record["id"],
                "model_audit",
                f"model={model}; prompt={PROMPT_VERSION}; "
                f"input_sha256={hashlib.sha256(payload.message.encode()).hexdigest()[:16]}"
            )

            store.append_history(
                record["id"],
                "decision",
                reason
            )

            store.update_status(
                record["id"],
                final_status
            )

            if final_status == "Follow-up Sent":

                with store.connect() as c:
                    c.execute(
                        "UPDATE leads SET automated_messages=1 WHERE id=?",
                        (record["id"],)
                    )

                draft = approved_followup(
                    payload,
                    q,
                    score
                ) or action_detail

                store.append_history(
                    record["id"],
                    "simulated_delivery",
                    action_detail + " Draft: " + draft
                )

            else:

                store.append_history(
                    record["id"],
                    "routing",
                    action_detail
                )

        else:

            store.update_status(
                record["id"],
                "Opted-out"
            )

            store.append_history(
                record["id"],
                "guardrail",
                action_detail
            )

        refreshed = next(
            r for r in store.all_leads()
            if r["id"] == record["id"]
        )

        return {
            "duplicate_event": False,
            "duplicate_person": False,
            "lead": serialize(refreshed),
            "action": final_status
        }

    except Exception as e:

        store.log_error(payload.event_id, e)

        raise HTTPException(
            status_code=500,
            detail="Lead processing failed; event added to error queue."
        )


# --------------------------------------------------
# GET ALL LEADS
# --------------------------------------------------

@app.get("/leads")
def leads():
    return [
        serialize(r)
        for r in store.all_leads()
    ]


# --------------------------------------------------
# GET INDIVIDUAL LEAD
# --------------------------------------------------

@app.get("/leads/{lead_id}")
def get_lead(lead_id: str):

    row = next(
        (
            r for r in store.all_leads()
            if r["id"] == lead_id
        ),
        None
    )

    if not row:
        raise HTTPException(
            status_code=404,
            detail="Lead not found"
        )

    return serialize(row)


# --------------------------------------------------
# UPDATE LEAD STATUS
# --------------------------------------------------

@app.post("/leads/{lead_id}/status")
def set_status(lead_id: str, body: dict):

    try:

        store.update_status(
            lead_id,
            body.get("status", "")
        )

    except KeyError:
        raise HTTPException(
            status_code=404,
            detail="Lead not found"
        )

    except ValueError as e:
        raise HTTPException(
            status_code=400,
            detail=str(e)
        )

    row = next(
        r for r in store.all_leads()
        if r["id"] == lead_id
    )

    return serialize(row)


# --------------------------------------------------
# DASHBOARD METRICS
# --------------------------------------------------

@app.get("/metrics")
def metrics():

    rows = [
        serialize(r)
        for r in store.all_leads()
    ]

    return {
        "total": len(rows),

        "hot": sum(
            x["score"] == "Hot"
            for x in rows
        ),

        "warm": sum(
            x["score"] == "Warm"
            for x in rows
        ),

        "cold": sum(
            x["score"] == "Cold"
            for x in rows
        ),

        "human_review": sum(
            x["status"] == "Handed Over"
            for x in rows
        ),

        "opted_out": sum(
            x["opted_out"]
            for x in rows
        )
    }


# --------------------------------------------------
# ERROR QUEUE
# --------------------------------------------------

@app.get("/errors")
def error_queue():
    return [
        dict(r)
        for r in store.errors()
    ]


# --------------------------------------------------
# RESET DEMO DATA
# --------------------------------------------------

@app.post("/demo/reset")
def reset_demo():

    with store.connect() as c:
        c.execute("DELETE FROM leads")
        c.execute("DELETE FROM errors")

    return {
        "message": "Demo data cleared"
    }
