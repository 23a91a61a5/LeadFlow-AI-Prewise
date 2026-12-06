
import React, {useEffect,useMemo,useState} from 'react';
import {createRoot} from 'react-dom/client';
import {AreaChart,Area,XAxis,YAxis,Tooltip,ResponsiveContainer,CartesianGrid} from 'recharts';
import {Activity,ArrowUpRight,BrainCircuit,CheckCircle2,ChevronRight,Clock3,Filter,Inbox,LayoutDashboard,Plus,RefreshCw,Search,ShieldCheck,Users,XCircle} from 'lucide-react';
import './style.css';

const API=import.meta.env.VITE_API_URL||'http://127.0.0.1:8000';
const money=(n)=>new Intl.NumberFormat('en-IN').format(n);

function App(){
 const [leads,setLeads]=useState([]);
 const [metrics,setMetrics]=useState({});
 const [tab,setTab]=useState('Overview');
 const [query,setQuery]=useState('');
 const [filter,setFilter]=useState('All');
 const [selected,setSelected]=useState(null);
 const [showForm,setShowForm]=useState(false);
 const [busy,setBusy]=useState(false);
 const [toast,setToast]=useState('');
 const [apiConnected,setApiConnected]=useState(false);

 const [form,setForm]=useState({
  source:'website',
  event_id:'web-'+Date.now(),
  name:'',
  email:'',
  phone:'',
  company:'',
  location:'',
  message:''
 });

 async function load(){
  try{
   const [a,b]=await Promise.all([
    fetch(API+'/leads'),
    fetch(API+'/metrics')
   ]);

   if(!a.ok||!b.ok) throw Error('API unavailable');

   setLeads(await a.json());
   setMetrics(await b.json());
   setApiConnected(true);
  }catch(e){
   setApiConnected(false);
   setToast('Backend not connected. Please check the API.');
  }
 }

 useEffect(()=>{
  load();
  const t=setInterval(load,8000);
  return ()=>clearInterval(t);
 },[]);

 const filtered=useMemo(()=>
  leads.filter(l=>
   (filter==='All'||l.score===filter||l.status===filter)&&
   (`${l.name||''} ${l.email||''} ${l.company||''} ${l.message||''}`)
   .toLowerCase()
   .includes(query.toLowerCase())
  ),[leads,filter,query]);

 async function submit(e){
  e.preventDefault();
  setBusy(true);

  try{
   const r=await fetch(API+'/webhooks/lead',{
    method:'POST',
    headers:{'Content-Type':'application/json'},
    body:JSON.stringify(form)
   });

   const data=await r.json();

   if(!r.ok) throw Error(data.detail||'Could not process lead');

   setToast(data.message||`Lead processed: ${data.action}`);
   setShowForm(false);

   setForm({
    source:'website',
    event_id:'web-'+Date.now(),
    name:'',
    email:'',
    phone:'',
    company:'',
    location:'',
    message:''
   });

   await load();
  }catch(e){
   setToast(e.message);
  }finally{
   setBusy(false);
  }
 }

 // Fetch complete lead details when a row is clicked.
 async function openLead(lead){
  try{
   const r=await fetch(`${API}/leads/${lead.id}`);

   if(!r.ok) throw Error('Could not load lead details');

   const data=await r.json();

   setSelected({
    ...lead,
    ...data,
    history:Array.isArray(data.history)?data.history:[]
   });
  }catch(e){
   setToast(e.message);
  }
 }

 async function statusChange(id,status){
  try{
   const r=await fetch(`${API}/leads/${id}/status`,{
    method:'POST',
    headers:{'Content-Type':'application/json'},
    body:JSON.stringify({status})
   });

   const d=await r.json();

   if(!r.ok) throw Error(d.detail||'Status update failed');

   setSelected({
    ...d,
    history:Array.isArray(d.history)?d.history:[]
   });

   await load();
  }catch(e){
   setToast(e.message);
  }
 }

 const counts=[
  {label:'Total leads',value:metrics.total||0,icon:Users,tone:'blue'},
  {label:'Hot opportunities',value:metrics.hot||0,icon:Activity,tone:'green'},
  {label:'Warm prospects',value:metrics.warm||0,icon:Clock3,tone:'amber'},
  {label:'Human review',value:metrics.human_review||0,icon:ShieldCheck,tone:'purple'}
 ];

 const chart=useMemo(()=>
  Array.from({length:7},(_,i)=>{
   const d=new Date();
   d.setDate(d.getDate()-6+i);

   return {
    day:d.toLocaleDateString('en-IN',{weekday:'short'}),
    leads:leads.filter(l=>
     new Date(l.created_at).toDateString()===d.toDateString()
    ).length
   };
  }),[leads]);

 return (
  <div className="app-shell">

   <aside className="sidebar">
    <div className="brand">
     <div className="brand-mark"><BrainCircuit size={22}/></div>
     <div>
      <b>LeadFlow<span>AI</span></b>
      <small>LEAD OPERATIONS</small>
     </div>
    </div>

    <div className="workspace">
     <div className="workspace-dot"/> Prewise Demo <ChevronRight size={14}/>
    </div>

    <div className="nav-label">WORKSPACE</div>

    {[
     ['Overview',LayoutDashboard],
     ['All leads',Inbox],
     ['Human review',ShieldCheck],
     ['Activity log',Activity]
    ].map(([n,I])=>(
     <button
      key={n}
      className={'nav-item '+(tab===n?'active':'')}
      onClick={()=>setTab(n)}
     >
      <I size={17}/>
      {n}
      {n==='Human review'&&metrics.human_review>0?
       <em>{metrics.human_review}</em>:null}
     </button>
    ))}

    <div className="sidebar-bottom">
     <div className="secure">
      <ShieldCheck size={17}/>
      <div>
       <b>Guardrails active</b>
       <small>Opt-out & injection checks</small>
      </div>
      <span className="online"/>
     </div>

     <div className="profile">
      <div className="avatar">AI</div>
      <div>
       <b>Workspace Admin</b>
       <small>Demo environment</small>
      </div>
      <span>•••</span>
     </div>
    </div>
   </aside>

   <main className="main">

    <header className="topbar">
     <div>
      <div className="crumb">
       Workspace <ChevronRight size={13}/> {tab}
      </div>
      <h1>{tab==='Overview'?'Good afternoon':tab}</h1>
      <p className="subhead">
       Monitor, qualify and convert incoming opportunities.
      </p>
     </div>

     <div className="top-actions">
      <div className="api-pill">
       <i style={{background:apiConnected?'#53d49b':'#e6b65f'}}/>
       API {apiConnected?'connected':'offline'}
      </div>

      <button className="icon-btn" onClick={load} title="Refresh">
       <RefreshCw size={17}/>
      </button>

      <button className="primary" onClick={()=>setShowForm(true)}>
       <Plus size={17}/> Add lead
      </button>
     </div>
    </header>

    {tab==='Overview'&&(
     <>
      <section className="stat-grid">
       {counts.map(({label,value,icon:Icon,tone})=>(
        <div className="stat-card" key={label}>
         <div className={'stat-icon '+tone}><Icon size={19}/></div>
         <div className="stat-label">{label}</div>
         <div className="stat-value">{money(value)}</div>
         <div className="stat-foot">
          Updated just now <ArrowUpRight size={13}/>
         </div>
        </div>
       ))}
      </section>

      <section className="overview-grid">

       <div className="panel chart-panel">
        <div className="panel-head">
         <div>
          <h3>Lead activity</h3>
          <p>Incoming leads across channels</p>
         </div>
         <span className="period">Last 7 days⌄</span>
        </div>

        <div className="chart-wrap">
         <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={chart}>
           <defs>
            <linearGradient id="leadFill" x1="0" y1="0" x2="0" y2="1">
             <stop offset="0%" stopColor="#5b8def" stopOpacity={.28}/>
             <stop offset="100%" stopColor="#5b8def" stopOpacity={0}/>
            </linearGradient>
           </defs>

           <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#202c40"/>
           <XAxis dataKey="day" axisLine={false} tickLine={false} tick={{fill:'#7f8da3',fontSize:12}}/>
           <YAxis axisLine={false} tickLine={false} tick={{fill:'#7f8da3',fontSize:12}}/>
           <Tooltip contentStyle={{background:'#111c2e',border:'1px solid #26354b',borderRadius:10,color:'#fff'}}/>
           <Area type="monotone" dataKey="leads" stroke="#6c9cff" strokeWidth={2.5} fill="url(#leadFill)"/>
          </AreaChart>
         </ResponsiveContainer>
        </div>
       </div>

       <div className="panel distribution">
        <div className="panel-head">
         <div>
          <h3>Lead distribution</h3>
          <p>Current qualification scores</p>
         </div>
        </div>

        {[
         ['Hot',metrics.hot||0,'green'],
         ['Warm',metrics.warm||0,'amber'],
         ['Cold',metrics.cold||0,'slate']
        ].map(([name,val,color])=>(
         <div className="dist-row" key={name}>
          <div><span className={'dot '+color}/>{name}</div>
          <b>{val}</b>
          <div className="bar">
           <i className={color} style={{width:`${metrics.total?val/metrics.total*100:0}%`}}/>
          </div>
         </div>
        ))}

        <div className="dist-note">
         <ShieldCheck size={15}/>
         Low-confidence & sensitive leads are routed to humans.
        </div>
       </div>

      </section>
     </>
    )}

    <section className="panel leads-panel">
     <div className="panel-head leads-head">
      <div>
       <h3>{tab==='Human review'?'Human review queue':'Recent leads'}</h3>
       <p>{tab==='Human review'?'Cases requiring a human decision':'Your latest captured opportunities'}</p>
      </div>

      <button className="text-btn" onClick={()=>setTab('All leads')}>
       View all <ChevronRight size={15}/>
      </button>
     </div>

     <div className="toolbar">
      <div className="search">
       <Search size={16}/>
       <input
        value={query}
        onChange={e=>setQuery(e.target.value)}
        placeholder="Search leads, company or email..."
       />
      </div>

      <div className="filter-wrap">
       <Filter size={15}/>
       <select value={filter} onChange={e=>setFilter(e.target.value)}>
        <option>All</option>
        <option>Hot</option>
        <option>Warm</option>
        <option>Cold</option>
        <option>Handed Over</option>
        <option>Parked</option>
       </select>
      </div>
     </div>

     <div className="table-scroll">
      <table>
       <thead>
        <tr>
         <th>LEAD / COMPANY</th>
         <th>SOURCE</th>
         <th>AI SCORE</th>
         <th>CONFIDENCE</th>
         <th>STATUS</th>
         <th>UPDATED</th>
         <th/>
        </tr>
       </thead>

       <tbody>
        {filtered
         .filter(l=>tab!=='Human review'||l.status==='Handed Over')
         .slice(0,tab==='Overview'?6:100)
         .map(l=>(
          <tr
           key={l.id}
           onClick={()=>openLead(l)}
           style={{cursor:'pointer'}}
          >
           <td>
            <div className="lead-cell">
             <div className="lead-avatar">
              {(l.name||'L').slice(0,1).toUpperCase()}
             </div>
             <div>
              <b>{l.name||'Unknown lead'}</b>
              <small>{l.email||l.phone||'No contact provided'}</small>
             </div>
            </div>
           </td>

           <td>
            <span className="source">
             <i className={l.source}/>{l.source}
            </span>
           </td>

           <td>
            <span className={'score '+l.score?.toLowerCase()}>
             {l.score||'Pending'}
            </span>
           </td>

           <td>
            <div className="confidence">
             <span>{Math.round((l.confidence||0)*100)}%</span>
             <i><b style={{width:`${(l.confidence||0)*100}%`}}/></i>
            </div>
           </td>

           <td>
            <span className={'status '+l.status?.toLowerCase().replaceAll(' ','-')}>
             {l.status}
            </span>
           </td>

           <td className="muted">
            {new Date(l.updated_at).toLocaleDateString()}
           </td>

           <td><ChevronRight size={16} className="chev"/></td>
          </tr>
         ))}
       </tbody>
      </table>

      {filtered.length===0&&(
       <div className="empty">
        <Inbox size={28}/>
        <b>No leads found</b>
        <span>Capture a sample lead to see the workflow in action.</span>
        <button className="primary" onClick={()=>setShowForm(true)}>
         <Plus size={15}/> Add lead
        </button>
       </div>
      )}
     </div>
    </section>

    <footer>
     <span>LeadFlow AI <b>v1.0.0</b></span>
     <span><i className="online"/> All systems operational</span>
    </footer>

   </main>

   {showForm&&(
    <div className="overlay" onClick={()=>setShowForm(false)}>
     <div className="modal" onClick={e=>e.stopPropagation()}>
      <div className="modal-head">
       <div>
        <h2>Capture a new lead</h2>
        <p>Simulate an Instagram or website webhook.</p>
       </div>
       <button className="icon-btn" onClick={()=>setShowForm(false)}>
        <XCircle size={20}/>
       </button>
      </div>

      <form onSubmit={submit}>
       <div className="field">
        <label>Lead source</label>
        <select
         value={form.source}
         onChange={e=>setForm({...form,source:e.target.value,event_id:e.target.value+'-'+Date.now()})}
        >
         <option value="website">Website form</option>
         <option value="instagram">Instagram DM / comment</option>
        </select>
       </div>

       <div className="two-fields">
        <div className="field">
         <label>Name</label>
         <input value={form.name} onChange={e=>setForm({...form,name:e.target.value})} placeholder="e.g. Asha Rao"/>
        </div>
        <div className="field">
         <label>Company</label>
         <input value={form.company} onChange={e=>setForm({...form,company:e.target.value})} placeholder="Company name"/>
        </div>
       </div>

       <div className="two-fields">
        <div className="field">
         <label>Email</label>
         <input type="email" value={form.email} onChange={e=>setForm({...form,email:e.target.value})} placeholder="name@company.com"/>
        </div>
        <div className="field">
         <label>Phone</label>
         <input value={form.phone} onChange={e=>setForm({...form,phone:e.target.value})} placeholder="+91..."/>
        </div>
       </div>

       <div className="field">
        <label>Enquiry message *</label>
        <textarea required rows="4" value={form.message} onChange={e=>setForm({...form,message:e.target.value})} placeholder="Describe the lead's requirement, budget and timeline..."/>
       </div>

       <div className="form-note">
        <ShieldCheck size={15}/>
        Messages are treated as untrusted input. Opt-outs and sensitive cases are guarded.
       </div>

       <button className="primary full" disabled={busy}>
        {busy?'Processing lead...':'Run AI qualification'}
        <ArrowUpRight size={16}/>
       </button>
      </form>
     </div>
    </div>
   )}

   {selected&&(
    <div className="overlay" onClick={()=>setSelected(null)}>
     <div className="modal detail-modal" onClick={e=>e.stopPropagation()}>
      <div className="modal-head">
       <div>
        <span className={'score '+selected.score?.toLowerCase()}>
         {selected.score}
        </span>
        <h2>{selected.name||'Unknown lead'}</h2>
        <p>{selected.email||selected.phone||'No contact details'}</p>
       </div>

       <button className="icon-btn" onClick={()=>setSelected(null)}>
        <XCircle size={20}/>
       </button>
      </div>

      <div className="detail-grid">
       <div>
        <small>CONFIDENCE</small>
        <b>{Math.round((selected.confidence||0)*100)}%</b>
       </div>
       <div>
        <small>SOURCE</small>
        <b>{selected.source}</b>
       </div>
       <div>
        <small>STATUS</small>
        <b>{selected.status}</b>
       </div>
      </div>

      <div className="detail-section">
       <h4>AI reasoning</h4>
       <p>{selected.reason||'No reasoning available.'}</p>
      </div>

      <div className="detail-section">
       <h4>Qualification data</h4>
       <div className="qualification">
        {Object.entries(selected.qualification||{})
         .filter(([k,v])=>
          !['missing_fields','clarifying_questions'].includes(k)&&
          v!==null&&v!==''&&(!Array.isArray(v)||v.length)
         )
         .map(([k,v])=>(
          <div key={k}>
           <small>{k.replaceAll('_',' ')}</small>
           <b>{String(v)}</b>
          </div>
         ))}
       </div>
      </div>

      {selected.qualification?.clarifying_questions?.length>0&&(
       <div className="detail-section">
        <h4>Clarifying questions</h4>
        {selected.qualification.clarifying_questions.map(q=>(
         <p key={q}>• {q}</p>
        ))}
       </div>
      )}

      <div className="detail-section">
       <h4>Activity history</h4>
       <div className="timeline">
        {(selected.history||[]).map((h,i)=>(
         <div className="timeline-item" key={i}>
          <i/>
          <div>
           <b>{(h.event||'Activity').replaceAll('_',' ')}</b>
           <p>{h.detail||''}</p>
           <small>{h.at?new Date(h.at).toLocaleString():'Date unavailable'}</small>
          </div>
         </div>
        ))}
        {(!selected.history||selected.history.length===0)&&(
         <p>No activity history available.</p>
        )}
       </div>
      </div>

      <div className="detail-actions">
       {selected.status==='Handed Over'&&(
        <button className="primary" onClick={()=>statusChange(selected.id,'Closed')}>
         Close review
        </button>
       )}

       {['Follow-up Sent','Parked'].includes(selected.status)&&(
        <button className="secondary" onClick={()=>statusChange(selected.id,'Closed')}>
         Mark closed
        </button>
       )}

       <button className="secondary" onClick={()=>setSelected(null)}>
        Done
       </button>
      </div>
     </div>
    </div>
   )}

   {toast&&(
    <div className="toast" onClick={()=>setToast('')}>
     <CheckCircle2 size={17}/>
     {toast}
     <XCircle size={16}/>
    </div>
   )}

  </div>
 );
}

createRoot(document.getElementById('root')).render(<App/>);
