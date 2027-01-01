import { useEffect, useState, useCallback } from 'react'; import axios from 'axios';
export const user = () => JSON.parse(sessionStorage.getItem('jc') || 'null');
export const api = axios.create({ baseURL: import.meta.env.VITE_API_URL || '/api' });
api.interceptors.request.use(c => { const u = user(); if (u) c.headers.Authorization = `Bearer ${u.token}`; return c; });
api.interceptors.response.use(r => r, e => { if (e.response?.status === 401 && user()) { sessionStorage.clear(); location.assign('/login'); } return Promise.reject(e); });
export const msg = e => e.response?.data?.error || 'Cannot reach the server';
export function useGet(url) {
  const [s, set] = useState({});
  const load = useCallback(() => api.get(url).then(r => set({ url, data: r.data }), e => set({ url, error: msg(e) })), [url]);
  useEffect(() => { load(); }, [load]);
  return [s.url === url ? s : {}, load];
}
export const State = ({ s, empty, children }) => s.error ? <p role="alert" className="card text-red-700">{s.error}</p> : !s.data ? <p>Loading…</p> : empty && !s.data.length ? <p className="card text-slate-500">{empty}</p> : children(s.data);
export const when = d => new Date(d).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' });
const tone = s => /Verified|Low/.test(s) ? 'bg-green-100 text-green-800' : /Critical|Overdue|Review|Rejected|Reopen/.test(s) ? 'bg-red-100 text-red-800' : /Progress|Pending|High/.test(s) ? 'bg-amber-100 text-amber-800' : 'bg-slate-200 text-slate-700';
export const Badge = ({ children }) => <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${tone(children)}`}>{children}</span>;
export const slaText = s => !s ? 'No deadline' : s.done ? (s.escalated ? 'Missed deadline' : 'Met deadline') : `${s.overdue ? 'Overdue by' : 'Time left'} ${(Math.abs(s.remainingMs) / 36e5).toFixed(1)} h`;
// Photos need the login token, so fetch them as blobs.
export function Photo({ url, alt }) {
  const [src, set] = useState();
  useEffect(() => { let u; api.get(url, { responseType: 'blob' }).then(r => set(u = URL.createObjectURL(r.data)), () => {}); return () => u && URL.revokeObjectURL(u); }, [url]);
  return src ? <img src={src} alt={alt} className="max-h-56 rounded-md border" /> : null;
}
// Generic form: fields = [name, label, type, options]
export function Form({ fields, button, onSubmit, initial = {} }) {
  const [v, set] = useState(initial), [busy, setBusy] = useState(false), [note, setNote] = useState();
  const submit = async e => { e.preventDefault(); const form = e.target; setBusy(true); setNote();
    try { await onSubmit(v, new FormData(form)); setNote({ ok: 'Saved' }); form.reset(); set(initial); } catch (x) { setNote({ bad: msg(x) }); } setBusy(false); };
  return <form onSubmit={submit} className="space-y-3">{fields.map(([name, label, type = 'text', options]) => {
    const p = { name, id: name, className: 'in', required: !/optional/.test(label), value: type === 'file' ? undefined : v[name] ?? '', onChange: e => set(o => ({ ...o, [name]: e.target.value })) };
    return <label key={name} className="block text-sm font-medium">{label}{type === 'select' ? <select {...p}><option value="">Choose…</option>{options.map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select> : type === 'area' ? <textarea {...p} rows="3" /> : <input {...p} type={type} step="any" accept={type === 'file' ? 'image/png,image/jpeg' : undefined} />}</label>;
  })}<button className="btn" disabled={busy}>{busy ? 'Working…' : button}</button>{note && <p role="status" className={note.ok ? 'text-green-700' : 'text-red-700'}>{note.ok || note.bad}</p>}</form>;
}
