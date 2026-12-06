
import sqlite3
import json
import uuid
import os
import time

from datetime import datetime, timezone
from pathlib import Path
from contextlib import contextmanager


DB_PATH = os.getenv(
    "DB_PATH",
    str(Path(__file__).resolve().parents[1] / "leadflow.db")
)


def now():
    return datetime.now(timezone.utc).isoformat()


# --------------------------------------------------
# DATABASE CONNECTION
# --------------------------------------------------

@contextmanager
def connect():
    con = sqlite3.connect(DB_PATH)
    con.row_factory = sqlite3.Row

    try:
        yield con
        con.commit()

    except Exception:
        con.rollback()
        raise

    finally:
        con.close()


# --------------------------------------------------
# DATABASE INITIALIZATION
# --------------------------------------------------

def init_db():
    with connect() as c:

        c.execute('''
            CREATE TABLE IF NOT EXISTS leads (
                id TEXT PRIMARY KEY,
                source TEXT,
                event_id TEXT UNIQUE,
                name TEXT,
                email TEXT,
                phone TEXT,
                message TEXT,
                qualification TEXT,
                score TEXT,
                reason TEXT,
                confidence REAL,
                status TEXT,
                owner TEXT,
                created_at TEXT,
                updated_at TEXT,
                history TEXT,
                model_version TEXT,
                prompt_version TEXT,
                automated_messages INTEGER DEFAULT 0,
                opted_out INTEGER DEFAULT 0,
                signals TEXT DEFAULT '[]'
            )
        ''')

        columns = {
            row["name"]
            for row in c.execute(
                "PRAGMA table_info(leads)"
            ).fetchall()
        }

        if "signals" not in columns:
            c.execute(
                "ALTER TABLE leads ADD COLUMN signals TEXT DEFAULT '[]'"
            )

        c.execute('''
            CREATE TABLE IF NOT EXISTS errors (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                event_id TEXT,
                error TEXT,
                created_at TEXT,
                resolved INTEGER DEFAULT 0
            )
        ''')


# --------------------------------------------------
# DUPLICATE DETECTION
# --------------------------------------------------

def find_duplicate(email, phone):

    with connect() as c:

        if email:
            row = c.execute(
                "SELECT * FROM leads WHERE lower(email)=lower(?)",
                (email,)
            ).fetchone()

            if row:
                return row

        if phone:
            normalized = ''.join(
                ch for ch in phone if ch.isdigit()
            )

            if normalized:
                rows = c.execute(
                    "SELECT * FROM leads WHERE phone IS NOT NULL"
                ).fetchall()

                for row in rows:
                    existing_phone = ''.join(
                        ch for ch in (row["phone"] or "")
                        if ch.isdigit()
                    )

                    if existing_phone == normalized:
                        return row

    return None


# --------------------------------------------------
# IDEMPOTENCY CHECK
# --------------------------------------------------

def get_by_event(event_id):

    with connect() as c:
        return c.execute(
            "SELECT * FROM leads WHERE event_id=?",
            (event_id,)
        ).fetchone()


# --------------------------------------------------
# CREATE LEAD
# --------------------------------------------------

def create_lead(data):

    lead_id = str(uuid.uuid4())
    ts = now()

    history = [
        {
            "at": ts,
            "event": "created",
            "detail": "Lead captured"
        }
    ]

    last_error = None

    for attempt in range(3):

        try:
            with connect() as c:

                c.execute('''
                    INSERT INTO leads VALUES (
                        ?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?
                    )
                ''', (
                    lead_id,
                    data["source"],
                    data["event_id"],
                    data.get("name"),
                    data.get("email"),
                    data.get("phone"),
                    data["message"],
                    json.dumps(data["qualification"], ensure_ascii=False),
                    data["score"],
                    data["reason"],
                    data["confidence"],
                    data["status"],
                    "Unassigned",
                    ts,
                    ts,
                    json.dumps(history),
                    data["model_version"],
                    data["prompt_version"],
                    data.get("automated_messages", 0),
                    int(data.get("opted_out", False)),
                    json.dumps(data.get("signals", []))
                ))

                row = c.execute(
                    "SELECT * FROM leads WHERE id=?",
                    (lead_id,)
                ).fetchone()

                return row

        except sqlite3.Error as exc:

            last_error = exc

            if attempt < 2:
                time.sleep(0.05 * (attempt + 1))

    raise last_error


# --------------------------------------------------
# APPEND LEAD HISTORY
# --------------------------------------------------

def append_history(lead_id, event, detail):

    with connect() as c:

        row = c.execute(
            "SELECT history FROM leads WHERE id=?",
            (lead_id,)
        ).fetchone()

        if not row:
            return

        history = json.loads(row["history"])

        history.append({
            "at": now(),
            "event": event,
            "detail": detail
        })

        c.execute(
            """
            UPDATE leads
            SET history=?, updated_at=?
            WHERE id=?
            """,
            (json.dumps(history), now(), lead_id)
        )


# --------------------------------------------------
# STATUS TRANSITIONS
# --------------------------------------------------

def update_status(lead_id, new_status):

    allowed = {
        "New": {
            "Qualifying",
            "Handed Over",
            "Opted-out"
        },
        "Qualifying": {
            "Scored",
            "Handed Over",
            "Opted-out"
        },
        "Scored": {
            "Follow-up Sent",
            "Handed Over",
            "Parked",
            "Opted-out"
        },
        "Follow-up Sent": {
            "Handed Over",
            "Closed",
            "Opted-out"
        },
        "Handed Over": {
            "Closed",
            "Opted-out"
        },
        "Parked": {
            "Qualifying",
            "Closed",
            "Opted-out"
        },
        "Closed": set(),
        "Opted-out": set()
    }

    with connect() as c:

        row = c.execute(
            "SELECT status FROM leads WHERE id=?",
            (lead_id,)
        ).fetchone()

        if not row:
            raise KeyError("Lead not found")

        current_status = row["status"]

        if new_status not in allowed.get(current_status, set()):
            raise ValueError(
                f"Invalid status transition: "
                f"{current_status} -> {new_status}"
            )

        c.execute(
            """
            UPDATE leads
            SET status=?, updated_at=?
            WHERE id=?
            """,
            (new_status, now(), lead_id)
        )

    append_history(
        lead_id,
        "status_changed",
        f"Status changed to {new_status}"
    )


# --------------------------------------------------
# GET ALL LEADS
# --------------------------------------------------

def all_leads():

    with connect() as c:
        return c.execute(
            "SELECT * FROM leads ORDER BY created_at DESC"
        ).fetchall()


# --------------------------------------------------
# ERROR QUEUE
# --------------------------------------------------

def log_error(event_id, error):

    with connect() as c:
        c.execute(
            """
            INSERT INTO errors(event_id, error, created_at)
            VALUES (?, ?, ?)
            """,
            (event_id, str(error), now())
        )


def errors():

    with connect() as c:
        return c.execute(
            """
            SELECT * FROM errors
            WHERE resolved=0
            ORDER BY id DESC
            """
        ).fetchall()
