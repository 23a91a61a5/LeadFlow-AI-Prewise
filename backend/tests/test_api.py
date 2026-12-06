import tempfile
from pathlib import Path
from fastapi.testclient import TestClient
from app import store
import app.main as main_module


def setup_client(monkeypatch, tmp_path):
    monkeypatch.setattr(store, 'DB_PATH', str(tmp_path / 'test.db'))
    store.init_db()
    monkeypatch.setattr(main_module, 'extract_with_llm', lambda lead: (__import__('app.engine', fromlist=['extract_fallback']).extract_fallback(lead), 'test-fallback'))
    return TestClient(main_module.app)


def test_webhook_idempotency_and_cross_channel_dedupe(monkeypatch, tmp_path):
    client=setup_client(monkeypatch,tmp_path)
    payload={'source':'website','event_id':'event-1','name':'Asha','email':'asha@example.test','message':'I am founder. Need a website urgently this week. Budget ₹200000.'}
    first=client.post('/webhooks/lead',json=payload)
    assert first.status_code==200
    replay=client.post('/webhooks/lead',json=payload)
    assert replay.json()['duplicate_event'] is True
    cross={**payload,'source':'instagram','event_id':'event-2'}
    duplicate=client.post('/webhooks/lead',json=cross)
    assert duplicate.json()['duplicate_person'] is True
    assert len(store.all_leads())==1


def test_optout_never_sends_followup(monkeypatch,tmp_path):
    client=setup_client(monkeypatch,tmp_path)
    response=client.post('/webhooks/lead',json={'source':'website','event_id':'opt-1','email':'opt@example.test','message':'Please stop contacting me'})
    assert response.status_code==200
    lead=response.json()['lead']
    assert lead['status']=='Opted-out'
    assert lead['automated_messages']==0


def test_status_transition_is_enforced(monkeypatch,tmp_path):
    client=setup_client(monkeypatch,tmp_path)
    response=client.post('/webhooks/lead',json={'source':'website','event_id':'status-1','email':'status@example.test','message':'Need a website redesign, please share details.'})
    lead=response.json()['lead']
    invalid=client.post(f"/leads/{lead['id']}/status",json={'status':'New'})
    assert invalid.status_code==400
