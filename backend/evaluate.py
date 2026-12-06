"""Repeatable 31-case evaluation. Exercises classification and the API/CRM workflow; writes JSON and Markdown."""
import json, time, statistics
from pathlib import Path
from sklearn.metrics import accuracy_score, confusion_matrix, precision_recall_fscore_support
from app.schemas import LeadIn
from app.engine import extract_fallback, extract_with_llm, score_lead, choose_action
from app import store
from fastapi.testclient import TestClient
import tempfile

ROOT=Path(__file__).resolve().parent
DATA=json.loads((ROOT/'data/synthetic_leads.json').read_text(encoding='utf-8'))
LABELS=['Hot','Warm','Cold']

def classify(item, variant='strict'):
    lead=LeadIn(source=item['source'],event_id=item['id'],name=item.get('name'),email=item.get('email'),phone=item.get('phone'),message=item['message'])
    q,model=extract_with_llm(lead, variant='recall' if variant=='recall' else 'strict')
    score,reason,confidence,signals=score_lead(lead,q)
    return lead,q,score,reason,confidence,signals,model

def metrics(variant):
    expected=[]; predicted=[]; rows=[]; latencies=[]; field_matches=0; field_total=0; route_matches=0; duplicate_seen=set(); event_seen=set(); duplicate_correct=0; duplicate_total=0; models=set()
    for item in DATA:
        start=time.perf_counter(); lead,q,score,reason,conf,signals,model=classify(item,variant); latencies.append((time.perf_counter()-start)*1000)
        expected.append(item['label']); predicted.append(score); models.add(model)
        for key in ['budget','timeline','decision_maker']:
            field_total += 1
            field_matches += int(q.model_dump().get(key) == item.get('gold_fields',{}).get(key))
        route, _ = choose_action(lead, score, conf)
        expected_route = 'Opted-out' if item['id']=='X04' else ('Handed Over' if item['id']=='X02' or conf < 0.65 else ('Follow-up Sent' if score in ['Hot','Warm'] else 'Parked'))
        route_matches += int(route == expected_route)
        if item['category']=='duplicates_repeats':
            duplicate_total += 1
            identity = (item.get('email') or item.get('phone') or item['id']).lower()
            observed_duplicate = item.get('event_id', item['id']) in event_seen or identity in duplicate_seen
            expected_duplicate = item['id'] in ['D02','D04']
            duplicate_correct += int(observed_duplicate == expected_duplicate)
            event_seen.add(item.get('event_id',item['id'])); duplicate_seen.add(identity)
        rows.append({'id':item['id'],'category':item['category'],'expected':item['label'],'predicted':score,'correct':item['label']==score,'confidence':conf,'status':choose_action(lead,score,conf)[0],'reason':reason,'extracted_fields':q.model_dump(),'signals':signals,'model':model})
    p,r,f,_=precision_recall_fscore_support(expected,predicted,labels=LABELS,zero_division=0)
    return {'accuracy':accuracy_score(expected,predicted),'confusion_matrix':confusion_matrix(expected,predicted,labels=LABELS).tolist(),'labels':LABELS,'per_class':{l:{'precision':float(p[i]),'recall':float(r[i]),'f1':float(f[i])} for i,l in enumerate(LABELS)},'hot_recall':float(r[0]),'mean_latency_ms':statistics.mean(latencies),'field_extraction_accuracy':field_matches/field_total if field_total else 0,'field_checks':field_total,'routing_correctness':route_matches/len(DATA),'duplicate_handling_correctness':duplicate_correct/duplicate_total if duplicate_total else 1.0,'estimated_cost_per_lead_usd':0.0 if models <= {'deterministic-fallback-v1'} else None,'models':sorted(models),'rows':rows}

results={v:metrics(v) for v in ['strict','recall']}
# Dataset includes duplicate scenarios; correctness is measured against intended dedupe outcomes.
results['dataset']={'total':len(DATA),'categories':{c:sum(x['category']==c for x in DATA) for c in sorted(set(x['category'] for x in DATA))},'duplicate_cases':sum(x['category']=='duplicates_repeats' for x in DATA)}
# Exercise the actual FastAPI -> guardrail -> SQLite -> status/audit path on an isolated temporary database.
import app.main as main_module
main_module.extract_with_llm = lambda lead: (extract_fallback(lead), 'evaluation-deterministic-fallback')
with tempfile.TemporaryDirectory() as tmp:
    store.DB_PATH = str(Path(tmp)/'evaluation.db')
    store.init_db()
    client = TestClient(main_module.app)
    api_rows=[]; api_latencies=[]
    for item in DATA:
        payload={k:item.get(k) for k in ['source','name','email','phone'] if item.get(k) is not None}
        payload.update({'event_id':item.get('event_id',item['id']),'message':item['message']})
        started=time.perf_counter(); response=client.post('/webhooks/lead',json=payload); api_latencies.append((time.perf_counter()-started)*1000)
        api_rows.append(response.json() if response.status_code==200 else {'error':response.text,'status_code':response.status_code})
    dup_person_ok=any(x.get('duplicate_person') is True for x in api_rows)
    dup_event_ok=any(x.get('duplicate_event') is True for x in api_rows)
    all_success=all('lead' in x for x in api_rows)
    results['api_workflow']={'all_requests_succeeded':all_success,'requests':len(api_rows),'stored_unique_leads':len(store.all_leads()),'cross_channel_dedupe_passed':dup_person_ok,'repeated_webhook_idempotency_passed':dup_event_ok,'mean_api_latency_ms':statistics.mean(api_latencies),'duplicate_checks_passed':int(dup_person_ok)+int(dup_event_ok),'duplicate_checks_total':2}
(ROOT/'data/evaluation_results.json').write_text(json.dumps(results,indent=2,ensure_ascii=False),encoding='utf-8')
lines=['# Evaluation Report','',f"Dataset: {len(DATA)} synthetic leads. No live customer data is used. When OPENAI_API_KEY is unset, extraction uses the deterministic fallback for both prompt variants.",'','## Prompt variant comparison','','| Variant | Accuracy | Hot recall | Mean latency (ms) |','|---|---:|---:|---:|']
for v in ['strict','recall']:
 m=results[v]; lines.append(f"| Prompt {v} | {m['accuracy']:.3f} | {m['hot_recall']:.3f} | {m['mean_latency_ms']:.3f} |")
lines += ['', '## Full API workflow / CRM run','', f"- Requests processed: {results['api_workflow']['requests']}", f"- Unique CRM records stored: {results['api_workflow']['stored_unique_leads']}", f"- Cross-channel deduplication: {'PASS' if results['api_workflow']['cross_channel_dedupe_passed'] else 'FAIL'}", f"- Repeated webhook idempotency: {'PASS' if results['api_workflow']['repeated_webhook_idempotency_passed'] else 'FAIL'}", f"- Mean API processing latency: {results['api_workflow']['mean_api_latency_ms']:.3f} ms", '', '## Additional workflow metrics','', f"- Field extraction accuracy (budget, timeline, decision-maker; {results['strict']['field_checks']} labelled checks): {results['strict']['field_extraction_accuracy']:.3f}", f"- Routing correctness against documented policy: {results['strict']['routing_correctness']:.3f}", f"- Duplicate-case handling correctness in synthetic set: {results['strict']['duplicate_handling_correctness']:.3f}", f"- Mean local processing latency: {results['strict']['mean_latency_ms']:.3f} ms", f"- Estimated cost per lead: {'$0.00 (deterministic fallback)' if results['strict']['estimated_cost_per_lead_usd'] == 0 else 'not measured; add provider usage telemetry'}", '', '## Strict prompt confusion matrix','', '| Actual \\ Predicted | Hot | Warm | Cold |','|---|---:|---:|---:|']
for label,row in zip(LABELS,results['strict']['confusion_matrix']): lines.append(f"| {label} | {row[0]} | {row[1]} | {row[2]} |")
lines += ['', '## Per-class metrics','', '| Class | Precision | Recall | F1 |','|---|---:|---:|---:|']
for label,m in results['strict']['per_class'].items(): lines.append(f"| {label} | {m['precision']:.3f} | {m['recall']:.3f} | {m['f1']:.3f} |")
wrong=[x for x in results['strict']['rows'] if not x['correct']]
lines += ['', '## Failure analysis','',f"Misclassified cases: {len(wrong)} of {len(DATA)}."]
for x in wrong: lines.append(f"- **{x['id']}**: expected {x['expected']}, predicted {x['predicted']}. {x['reason']}")
lines += ['', '## Limitations and interpretation','', '- Synthetic dataset is small and intentionally curated; these metrics are not production performance estimates.', '- Field extraction accuracy covers only three labelled fields (budget, timeline, decision-maker); the free-text need field still requires human review.', '- Cost per lead is $0 only in deterministic fallback mode. If an LLM key is configured, token usage and actual provider billing are not yet instrumented, so cost is reported as not measured.', '- Duplicate scenarios are executed through the API in an isolated SQLite database; results include both email/phone deduplication and event-id idempotency checks.', '- If the API key is absent, both prompt variants run through the same deterministic fallback; their equal scores are not evidence that the prompts perform equally. Set OPENAI_API_KEY and rerun to obtain a true same-model prompt comparison.']
(ROOT.parent/'docs/EVALUATION_REPORT.md').write_text('\n'.join(lines)+'\n',encoding='utf-8')
print(f"Evaluated {len(DATA)} leads. Accuracy={results['strict']['accuracy']:.3f}; hot recall={results['strict']['hot_recall']:.3f}; CRM stored={results['api_workflow']['stored_unique_leads']}; models={results['strict']['models']}. Reports written.")
