import { useEffect, useRef, useState } from 'react'; import { Link, useNavigate, useParams } from 'react-router-dom';
import L from 'leaflet'; import 'leaflet/dist/leaflet.css';
import { api, msg, user, useGet, State, Badge, Photo, Form, when, slaText } from './lib.jsx';
const H = ({ children }) => <h1 className="text-2xl font-bold">{children}</h1>;
const CATS = ['Road Damage','Garbage Collection','Water Leakage','Streetlight','Drainage','Other'];
const source = c => c.aiSource === 'gemini' ? 'Gemini AI' : c.aiSource === 'seed' ? 'Demo data' : 'Keyword fallback';

const STEPS = [['Report','Citizens file a complaint with a photo and location.'],['Group','Similar nearby reports become one incident after admin review.'],['Act','An officer gets the case with a deadline and priority score.'],['Verify','Citizens confirm the fix before it counts as verified.']];
export const Landing = () => <div className="min-h-screen bg-slate-900 text-white"><div className="mx-auto max-w-5xl px-6 py-8">
  <p className="text-2xl font-extrabold">Jan<span className="text-red-500">Connect</span></p>
  <div className="max-w-2xl space-y-6 py-20"><h1 className="!text-5xl leading-tight !text-white">One Issue. One Incident. <span className="text-red-500">One Verified Resolution.</span></h1>
    <p className="text-lg text-slate-300">Many reports of the same civic problem become one case, tracked until residents confirm the fix.</p>
    <div className="flex flex-wrap gap-3"><Link className="btn" to="/register">Report an issue</Link><Link className="btn btn2 border border-slate-600" to="/login">Log in</Link></div>
    <p className="flex gap-5 text-sm text-slate-400 underline"><Link to="/admin/login">Admin log in</Link><Link to="/officer/login">Officer log in</Link></p></div>
  <div className="grid gap-4 sm:grid-cols-4">{STEPS.map(([t, d], i) => <div key={t} className="rounded-2xl border border-slate-700 bg-slate-800/60 p-5"><p className="text-3xl font-extrabold text-red-500">{i + 1}</p><p className="mt-2 font-bold">{t}</p><p className="text-sm text-slate-400">{d}</p></div>)}</div></div></div>;

export function Login({ register, role }) {
  const go = useNavigate();
  return <div className="flex min-h-screen items-center justify-center bg-slate-900 p-4"><div className="card w-full max-w-md space-y-4 !p-8"><Link to="/" className="block text-xl font-extrabold">Jan<span className="text-red-600">Connect</span></Link><H>{register ? 'Create account' : role ? `${role[0].toUpperCase() + role.slice(1)} log in` : 'Log in'}</H>
    <Form key={String(register)} button={register ? 'Register' : 'Log in'} fields={[...(register ? [['name','Name']] : []), ['email','Email','email'], ['password','Password (8+ characters)','password']]}
      onSubmit={async v => { const { data } = await api.post(`/auth/${register ? 'register' : 'login'}`, v); if (role && data.role !== role) throw { response: { data: { error: `This is not an ${role} account` } } }; sessionStorage.setItem('jc', JSON.stringify(data)); go('/app'); }} />
    <Link className="text-red-700 underline" to={register ? '/login' : '/register'}>{register ? 'I have an account' : 'Create a citizen account'}</Link>
    <p className="flex gap-4 text-sm underline"><Link to="/login">Citizen</Link><Link to="/admin/login">Admin</Link><Link to="/officer/login">Officer</Link></p></div></div>;
}

export function Dashboard() {
  const { role } = user(), [s] = useGet('/dashboard');
  return <><H>{role[0].toUpperCase() + role.slice(1)} dashboard</H><State s={s}>{d => <div className="grid gap-3 sm:grid-cols-4">{Object.entries(d).map(([k, n]) => <div key={k} className={`card border-t-4 ${/Resolved/.test(k) ? '!border-t-green-500' : /Overdue|review/.test(k) ? '!border-t-red-600' : /progress|Awaiting/.test(k) ? '!border-t-amber-500' : '!border-t-slate-800'}`}><p className="text-4xl font-extrabold text-slate-900">{n}</p><p className="mt-1 text-sm font-medium text-slate-500">{k}</p></div>)}</div>}</State></>;
}
const STATUSES = ['Submitted','Open','Assigned','In Progress','Pending Verification','Admin Review','Verified Resolved','Closed by Admin'];
const Pick = ({ label, value, set, options }) => <select aria-label={label} className="in max-w-52" value={value} onChange={e => set(e.target.value)}><option value="">{label}</option>{options.map(o => <option key={o}>{o}</option>)}</select>;

export function Submit() {
  const go = useNavigate(), [pos, setPos] = useState({ lat: '', lng: '' }), [err, setErr] = useState(''), seen = useRef(''), [similar, setSimilar] = useState([]);
  const locate = () => navigator.geolocation.getCurrentPosition(p => setPos({ lat: p.coords.latitude, lng: p.coords.longitude }), () => setErr('Location unavailable. Type the coordinates.'));
  return <><H>Submit complaint</H><div className="card max-w-xl space-y-3"><button className="btn btn2" onClick={locate}>Use my location</button>
    <button className="btn btn2 ml-2" onClick={() => setPos({ lat: 19.0761, lng: 72.8777 })}>Use demo location</button>{err && <p className="text-red-700">{err}</p>}
    <Form key={pos.lat} initial={pos} button="Submit complaint" fields={[['title','Title'],['description','Description','area'],['category','Category (optional, leave for auto)','select',CATS.map(c => [c, c])],['lat','Latitude','number'],['lng','Longitude','number'],['photo','Photo (optional, JPG or PNG, 2 MB)','file']]}
      onSubmit={async (v, fd) => { if (!fd.get('photo').size) fd.delete('photo');
        const key = [v.title, v.description, v.lat, v.lng, v.category].join('|');
        if (seen.current !== key) { const { data: found } = await api.post('/complaints/check-duplicates', v); seen.current = key; setSimilar(found);
          if (found.length) throw { response: { data: { error: 'Similar reports exist nearby. Press Submit complaint again to file yours too.' } } }; } const { data } = await api.post('/complaints', fd); go(`/complaints/${data.complaintId}`); }} />
    {similar.map((d, i) => <p key={i} className="text-sm">Possible duplicate: {d.category}, {d.distance} m away, {d.confidence}% match, {d.status}</p>)}</div></>;
}

export function Complaints() {
  const [q, setQ] = useState(''), [status, setStatus] = useState(''), [category, setCategory] = useState(''), [sort, setSort] = useState('');
  const [s] = useGet(`/complaints?${new URLSearchParams({ search: q, status, category, sort })}`);
  return <><H>{user().role === 'admin' ? 'All complaints' : 'My complaints'}</H><div className="flex flex-wrap gap-2"><input className="in max-w-sm" aria-label="Search" placeholder="Search by ID or title" value={q} onChange={e => setQ(e.target.value)} />
    <Pick label="All statuses" value={status} set={setStatus} options={STATUSES} /><Pick label="All categories" value={category} set={setCategory} options={CATS} /><Pick label="newest" value={sort} set={setSort} options={['oldest','severity']} /></div>
    <State s={s} empty="No complaints found.">{list => <div className="card overflow-x-auto"><table className="w-full text-left text-sm"><thead><tr><th>ID</th><th>Title</th><th>Category</th><th>Incident</th><th>Status</th></tr></thead><tbody>
      {list.map(c => <tr key={c._id} className="border-t"><td className="py-2"><Link className="text-red-700 underline" to={`/complaints/${c.complaintId}`}>{c.complaintId}</Link></td><td>{c.title}</td><td>{c.category}</td><td>{c.incidentId?.incidentId || 'Not linked'}</td><td><Badge>{c.status}</Badge></td></tr>)}</tbody></table></div>}</State></>;
}

export function Complaint() {
  const { id } = useParams(), [t] = useGet(`/complaints/${id}/timeline`), [s] = useGet(`/complaints?search=${id}`), go = useNavigate(), [err, setErr] = useState('');
  return <><H>{id}</H><State s={t}>{d => <><State s={s}>{([c]) => <div className="card space-y-2"><h2 className="font-bold">{c.title}</h2><p>{c.description}</p>
      <p className="text-sm">{c.category}, severity {c.severity}. Suggested department: {c.suggestedDepartment || 'by category'}. Source: <b>{source(c)}</b>. {c.aiReason}</p>{c.photo && <Photo url={`/complaints/${id}/photo`} alt="Complaint" />}</div>}</State>
    <div className="card space-y-2"><p><Badge>{d.status}</Badge> {d.department || 'Not assigned'}. {slaText(d.sla)}{d.priority && `. Priority ${d.priority.score}/100 (${d.priority.level})`}</p>
      {d.incidentId ? <Link className="btn" to={`/incidents/${d.incidentId}`}>Open incident {d.incidentId}</Link> : user().role === 'admin' && <button className="btn" onClick={() => api.post('/incidents', { complaintIds: [id] }).then(r => go(`/incidents/${r.data.incidentId}`), e => setErr(msg(e)))}>Create incident from this complaint</button>}{err && <p className="text-red-700">{err}</p>}</div>
    <Timeline items={d.timeline} /></>}</State></>;
}
const Timeline = ({ items }) => <ol className="card space-y-3">{items.map((e, i) => <li key={i} className="border-l-4 border-red-600 pl-3"><b>{e.status}</b> <span className="text-xs text-slate-500">{when(e.at)}, {e.role}</span><p className="text-sm">{e.note}</p></li>)}</ol>;

export function Verify() {
  const [s] = useGet('/complaints');
  return <><H>Verify fixes</H><State s={s}>{list => { const due = list.filter(c => c.status === 'Pending Verification');
    return due.length ? due.map(c => <Link key={c._id} className="card block" to={`/incidents/${c.incidentId.incidentId}`}>{c.title} <Badge>{c.status}</Badge></Link>) : <p className="card">No fixes are waiting for you.</p>; }}</State></>;
}

export function Duplicates() {
  const [s, load] = useGet('/duplicates'), [picked, set] = useState([]), [note, setNote] = useState('');
  const act = (url, ids) => api.post(url, { complaintIds: ids }).then(r => { setNote(r.data.incidentId ? `Grouped into ${r.data.incidentId}` : 'Match rejected'); set([]); load(); }, e => setNote(msg(e)));
  return <><H>Duplicate suggestions</H><p className="text-sm">Nothing is merged until you confirm. Tick several pairs to group them together.</p>
    {note && <p role="status" className="card">{note}</p>}
    {picked.length > 0 && <button className="btn" onClick={() => act('/incidents', [...new Set(picked)])}>Group {new Set(picked).size} selected complaints</button>}
    <State s={s} empty="No possible duplicates.">{list => list.map(m => { const ids = [m.a.complaintId, m.b.complaintId];
      return <div key={ids.join()} className="card space-y-2"><p><b>{m.confidence}% match</b>. {m.distance} m apart, text {m.textSimilarity}% ({m.textSource})</p>
        <div className="grid gap-2 sm:grid-cols-2">{[m.a, m.b].map(c => <p key={c._id} className="text-sm"><b>{c.complaintId}</b> {c.title}<br />{c.description}</p>)}</div>
        <div className="flex gap-2"><button className="btn" onClick={() => act('/incidents', ids)}>Confirm same incident</button><button className="btn btn2" onClick={() => act('/duplicates/reject', ids)}>Reject</button>
          <label className="self-center text-sm"><input type="checkbox" onChange={e => set(p => e.target.checked ? [...p, ...ids] : p.filter(x => !ids.includes(x)))} /> Select</label></div></div>; })}</State></>;
}

const Table = ({ list }) => <div className="card overflow-x-auto"><table className="w-full text-left text-sm"><thead><tr><th>Incident</th><th>Category</th><th>Priority</th><th>Reports</th><th>SLA</th><th>Status</th></tr></thead><tbody>
  {list.map(i => <tr key={i._id} className="border-t"><td className="py-2"><Link className="text-red-700 underline" to={`/incidents/${i.incidentId}`}>{i.incidentId}</Link></td><td>{i.category}</td><td>{i.priority.score} <Badge>{i.priority.level}</Badge></td><td>{i.linkedComplaints.length}</td><td className={i.sla?.overdue ? 'font-bold text-red-700' : ''}>{slaText(i.sla)}</td><td><Badge>{i.status}</Badge></td></tr>)}</tbody></table></div>;
export function Incidents() { const [s] = useGet('/incidents'), [f, set] = useState(''); return <><H>Incidents</H><Pick label="All statuses" value={f} set={set} options={STATUSES} /><State s={s} empty="No incidents yet.">{l => <Table list={l.filter(i => !f || i.status === f)} />}</State></>; }
export function Sla() { const [s] = useGet('/incidents'); return <><H>SLA monitoring</H><State s={s} empty="No incidents yet.">{l => { const d = l.filter(i => i.sla); return <><p>{d.filter(i => i.sla.overdue).length} overdue, escalation flagged in red.</p><Table list={d.sort((a, b) => a.sla.remainingMs - b.sla.remainingMs)} /></>; }}</State></>; }

const Box = ({ title, children }) => <div className="card max-w-xl"><h2 className="mb-2 font-bold">{title}</h2>{children}</div>;
export function Incident() {
  const { id } = useParams(), { role } = user(), [s, load] = useGet(`/incidents/${id}`), [o] = useGet(role === 'admin' ? '/officers' : `/incidents/${id}`);
  const url = `/incidents/${id}`, send = (method, path) => async v => { await api[method](url + path, v); await load(); };
  return <><H>{id}</H><State s={s}>{i => { const open = ['Open','Assigned','In Progress'].includes(i.status);
    const vote = decision => async v => { await api.post(`${url}/verify`, { decision, comment: v.comment }); await load(); };
    return <>
    <div className="card space-y-1"><p><Badge>{i.status}</Badge> <Badge>{i.verificationStatus}</Badge></p><p>{i.category}, {i.assignedDepartment}. {slaText(i.sla)}</p></div>
    <div className="card"><h2 className="text-lg font-bold">Priority {i.priority.score}/100 <Badge>{i.priority.level}</Badge></h2>{i.priority.factors.map(f => <p key={f.name} className="text-sm">{f.name}: {f.value} × {f.weight * 100}% = {f.points}</p>)}<p className="text-sm text-slate-500">{i.priority.note}</p></div>
    <div className="card space-y-3"><h2 className="font-bold">{role === 'citizen' ? 'Your linked reports' : 'Linked reports'}</h2>{i.reports.map(r => <div key={r.complaintId} className="text-sm">{role === 'officer' ? <b>{r.complaintId}</b> : <Link className="underline" to={`/complaints/${r.complaintId}`}>{r.complaintId}</Link>} {r.title}. {r.description} <a className="underline" target="_blank" rel="noreferrer" href={`https://www.openstreetmap.org/?mlat=${r.location.lat}&mlon=${r.location.lng}#map=18/${r.location.lat}/${r.location.lng}`}>Location {r.location.lat.toFixed(4)}, {r.location.lng.toFixed(4)}</a>{r.photo && <Photo url={`/complaints/${r.complaintId}/photo`} alt="Before repair" />}</div>)}</div>
    {i.evidence?.at && <Box title="Resolution evidence"><p>{i.evidence.note}</p><p className="text-xs">{when(i.evidence.at)}</p><Photo key={i.round} url={`${url}/evidence?r=${i.round}`} alt="After repair" />
      {i.votes.map((v, n) => <p key={n} className="text-sm">Attempt {v.round}: {v.decision} {v.comment}</p>)}</Box>}
    {role === 'admin' && open && o.data && <Box title="Assign and set deadline"><Form button="Assign" initial={{ category: i.category }} fields={[['category','Category','select',CATS.map(c => [c, c])],['officerId','Officer','select',o.data.map(x => [x._id, x.name])],['slaHours','Deadline in hours','number']]} onSubmit={v => send('patch', '/assign')({ ...v, slaHours: Number(v.slaHours) })} /></Box>}
    {role === 'admin' && <Box title="Change priority"><Form button="Save priority" fields={[['score','Score 0 to 100','number'],['reason','Reason']]} onSubmit={v => send('patch', '/priority')({ ...v, score: Number(v.score) })} /></Box>}
    {role === 'officer' && i.status === 'Assigned' && <Box title="Start work"><Form button="Mark In Progress" fields={[['note','Note','area']]} onSubmit={v => send('patch', '/status')({ ...v, status: 'In Progress' })} /></Box>}
    {role === 'officer' && i.status === 'In Progress' && <><Box title="Add progress note"><Form button="Add note" fields={[['note','Progress note','area']]} onSubmit={send('post', '/notes')} /></Box>
      <Box title="Submit resolution"><Form button="Upload evidence" fields={[['note','What was repaired','area'],['photo','After-repair photo','file']]} onSubmit={(v, fd) => send('post', '/resolution')(fd)} /></Box></>}
    {role === 'citizen' && i.status === 'Pending Verification' && (i.voted ? <p className="card">Your vote is recorded. Waiting for the other linked citizens.</p> : <Box title="Is it fixed?"><div className="grid gap-4 sm:grid-cols-2"><Form button="Yes, it is fixed" fields={[]} onSubmit={vote('confirm')} /><Form button="No, reject" fields={[['comment','What is still wrong','area']]} onSubmit={vote('reject')} /></div></Box>)}
    {role === 'admin' && ['Admin Review','Pending Verification'].includes(i.status) && <Box title="Admin review"><p className="mb-2 text-sm">Available after a rejection, or 72 hours without full verification.</p><Form button="Apply" fields={[['action','Action','select',[['reopen','Reopen work'],['close','Close without community verification']]],['note','Reason','area']]} onSubmit={send('post', '/review')} /></Box>}
    <Timeline items={i.history} /></>; }}</State></>;
}

export function MapPage() {
  const [s] = useGet('/map'), el = useRef();
  const color = { 'Road Damage': '#dc2626', 'Garbage Collection': '#16a34a', 'Water Leakage': '#2563eb', Streetlight: '#d97706', Drainage: '#7c3aed', Other: '#475569' };
  useEffect(() => { if (!s.data) return;
    const map = L.map(el.current).setView([19.076, 72.877], 14);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { attribution: '© OpenStreetMap contributors' }).addTo(map);
    const groups = {}; s.data.forEach(c => (groups[`${c.location.lat.toFixed(3)},${c.location.lng.toFixed(3)}`] ||= []).push(c));
    Object.values(groups).forEach(g => { const box = document.createElement('div'); box.style.whiteSpace = 'pre-line';
      box.textContent = g.map(c => `${c.complaintId}${c.demo ? ' (demo)' : ''}\n${c.title}\n${c.category}, ${c.status}`).join('\n\n');
      L.circleMarker(g[0].location, { radius: 7 + g.length * 3, color: color[g[0].category], fillOpacity: .6 }).bindPopup(box).bindTooltip(`${g.length}`).addTo(map); });
    return () => map.remove(); }, [s.data]);
  return <><H>Complaint map</H><p className="flex flex-wrap gap-3 text-sm">{Object.entries(color).map(([k, c]) => <span key={k} style={{ color: c }}>● {k}</span>)}</p>{s.error && <p>{s.error}</p>}<div ref={el} className="h-[500px] rounded-lg border" /><p className="text-sm">Larger circles are clusters of nearby reports. Entries marked demo use sample coordinates.</p></>;
}
