import express from 'express'; import cors from 'cors'; import multer from 'multer';
import jwt from 'jsonwebtoken'; import bcrypt from 'bcryptjs'; import crypto from 'node:crypto';
import fs from 'node:fs/promises'; import path from 'node:path';
import { classify, similarity, match, metres, priority, DEPT, CATS } from './logic.js';
import { User, Complaint, Incident, Verification, Rejection } from './models.js';

const DIR = path.resolve(process.env.UPLOAD_DIR || 'uploads');
const all = ['citizen','admin','officer'];
const WORKABLE = ['Open','Assigned','In Progress'];
const id = p => `${p}-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
class Bad extends Error { constructor(status, message) { super(message); this.status = status; } }
const need = (ok, message, status = 400) => { if (!ok) throw new Bad(status, message); };
const text = (v, max = 1000) => typeof v === 'string' && v.trim() && v.length <= max;
const wrap = fn => (req, res, next) => fn(req, res).catch(next);
const auth = (...roles) => (req, res, next) => {
  try { req.user = jwt.verify(req.headers.authorization?.split(' ')[1], process.env.JWT_SECRET); } catch { return next(new Bad(401, 'Login required')); }
  next(roles.includes(req.user.role) ? undefined : new Bad(403, 'Not allowed'));
};
const session = u => ({ token: jwt.sign({ id: u.id, role: u.role }, process.env.JWT_SECRET, { expiresIn: '8h' }), name: u.name, role: u.role });
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 2 * 1024 * 1024, files: 1 } }).single('photo');
// Type is decided by the file's first bytes, not the client's claim.
async function savePhoto(file) {
  const b = file.buffer;
  const ext = b.subarray(0, 3).toString('hex') === 'ffd8ff' ? 'jpg' : b.subarray(0, 8).toString('hex') === '89504e470d0a1a0a' ? 'png' : null;
  need(ext, 'Only JPG or PNG photos are allowed');
  const name = `${crypto.randomUUID()}.${ext}`;
  await fs.mkdir(DIR, { recursive: true }); await fs.writeFile(path.join(DIR, name), b);
  return name;
}
const ev = (status, note, role) => ({ status, note, role, at: new Date() });
// Atomic status change: applies only if the incident is still in an allowed state.
async function move(filter, set, event, complaintStatus = set.status) {
  const inc = await Incident.findOneAndUpdate(filter, { $set: set, $push: { history: event } }, { new: true });
  need(inc, 'Not allowed in the current state or for this user', 409);
  if (complaintStatus) await Complaint.updateMany({ incidentId: inc._id }, { status: complaintStatus });
  return inc;
}
async function refresh(inc) {
  const linked = await Complaint.find({ _id: { $in: inc.linkedComplaints } });
  const past = await Incident.find({ _id: { $ne: inc._id }, category: inc.category, status: 'Verified Resolved' });
  inc.priority = priority({ severity: Math.max(...linked.map(c => c.severity)), safety: linked.some(c => c.safety),
    affected: new Set(linked.map(c => String(c.citizenId))).size,
    hoursWaiting: (Date.now() - Math.min(...linked.map(c => c.createdAt))) / 36e5,
    recurrence: past.filter(p => metres(p.location, inc.location) <= 150).length });
  const o = inc.override;
  if (o?.score != null) Object.assign(inc.priority, { score: o.score, level: o.score >= 75 ? 'Critical' : o.score >= 55 ? 'High' : o.score >= 35 ? 'Medium' : 'Low', note: `Set by admin: ${o.reason}. Factors above show the calculated values.` });
}
function sla(inc) {
  if (!inc.slaDeadline) return null;
  const done = ['Pending Verification','Verified Resolved','Closed by Admin'].includes(inc.status);
  const remainingMs = inc.slaDeadline - (done ? inc.evidence.at : Date.now());
  return { done, deadline: inc.slaDeadline, remainingMs, overdue: !done && remainingMs < 0, escalated: remainingMs < 0 };
}
const view = inc => ({ ...inc.toObject(), sla: sla(inc) });
async function mine(req) {
  const inc = await Incident.findOne({ incidentId: req.params.id }); need(inc, 'Incident not found', 404);
  const { id: uid, role } = req.user;
  const ok = role === 'admin' || (role === 'officer' && String(inc.assignedOfficer) === uid) || (role === 'citizen' && await Complaint.exists({ incidentId: inc._id, citizenId: uid }));
  need(ok, 'Not allowed', 403);
  return inc;
}

const sims = new Map(); // cached Gemini scores per pair
export const app = express();
const allowedOrigins = [
  'http://localhost:5173',
  'https://janconnect-eight.vercel.app'
];

app.use(cors({
  origin: (origin, callback) => {
    if (!origin || allowedOrigins.includes(origin)) {
      return callback(null, true);
    }
    callback(new Error('Not allowed by CORS'));
  }
}));

app.use(express.json({ limit: '50kb' }));

app.post('/api/auth/register', wrap(async (req, res) => {
  const { name, email, password } = req.body;
  need(text(name, 80) && text(email, 120) && /^\S+@\S+\.\S+$/.test(email) && text(password, 72) && password.length >= 8, 'Name, valid email and 8+ character password required');
  need(!await User.exists({ email: email.toLowerCase() }), 'Email already registered', 409);
  res.status(201).json(session(await User.create({ name, email: email.toLowerCase(), passwordHash: await bcrypt.hash(password, 10) })));
}));
app.post('/api/auth/login', wrap(async (req, res) => {
  const u = await User.findOne({ email: String(req.body.email).toLowerCase() });
  need(u && await bcrypt.compare(String(req.body.password), u.passwordHash), 'Wrong email or password', 401);
  res.json(session(u));
}));
app.get('/api/officers', auth('admin'), wrap(async (req, res) => res.json(await User.find({ role: 'officer' }, 'name email'))));

app.post('/api/complaints', auth('citizen'), upload, wrap(async (req, res) => {
  const { title, description } = req.body;
  const location = req.body.location ?? (req.body.lat && req.body.lng ? { lat: Number(req.body.lat), lng: Number(req.body.lng) } : null);
  need(text(title, 120) && text(description, 2000) && typeof location?.lat === 'number' && typeof location?.lng === 'number' && Math.abs(location.lat) <= 90 && Math.abs(location.lng) <= 180, 'Title, description and valid location required');
  const photo = req.file && await savePhoto(req.file);
  const { reason, source, ...ai } = await classify(`${title}. ${description}`);
  if (CATS.includes(req.body.category)) Object.assign(ai, { category: req.body.category, suggestedDepartment: DEPT[req.body.category] });
  res.status(201).json(await Complaint.create({ complaintId: id('JC'), citizenId: req.user.id, title, description, location, photo, ...ai, aiReason: reason, aiSource: source, history: [ev('Submitted', 'Complaint registered', 'citizen')] }));
}));
app.post('/api/complaints/check-duplicates', auth('citizen'), wrap(async (req, res) => {
  const { title, description, category } = req.body, location = { lat: Number(req.body.lat), lng: Number(req.body.lng) };
  need(text(title, 120) && text(description, 2000) && Number.isFinite(location.lat) && Number.isFinite(location.lng), 'Title, description and location required');
  const me = { title, description, location, category: CATS.includes(category) ? category : (await classify(`${title}. ${description}`)).category };
  const open = await Complaint.find({ category: me.category, status: { $in: ['Submitted', ...WORKABLE] } }).limit(300);
  // No other citizen's text or ID is returned.
  res.json(open.map(c => ({ m: match(me, c), c })).filter(x => x.m).map(({ m, c }) => ({ category: c.category, status: c.status, distance: m.distance, confidence: m.confidence })));
}));
app.get('/api/dashboard', auth(...all), wrap(async (req, res) => {
  const { role, id: uid } = req.user;
  const list = role === 'officer' ? await Incident.find({ assignedOfficer: uid }) : await Complaint.find(role === 'citizen' ? { citizenId: uid } : {});
  const count = (...s) => list.filter(x => s.includes(x.status)).length;
  const out = { Total: list.length, Pending: count('Submitted', 'Open', 'Assigned'), 'In progress': count('In Progress'), 'Awaiting verification': count('Pending Verification'), 'Admin review': count('Admin Review'), Resolved: count('Verified Resolved'), 'Closed unverified': count('Closed by Admin') };
  if (role !== 'citizen') out.Overdue = (role === 'officer' ? list : await Incident.find()).filter(i => sla(i)?.overdue).length;
  res.json(out);
}));
app.patch('/api/incidents/:id/priority', auth('admin'), wrap(async (req, res) => {
  const inc = await mine(req), { score, reason } = req.body;
  need(Number.isInteger(score) && score >= 0 && score <= 100 && text(reason, 200), 'Score 0-100 and reason required');
  await refresh(inc);
  need(!inc.priority.factors.length || !(await Complaint.exists({ incidentId: inc._id, safety: true }) && score < 75), 'Safety-critical incidents cannot go below 75');
  inc.override = { score, reason }; inc.history.push(ev('Priority Changed', `Set to ${score}: ${reason}`, 'admin'));
  await refresh(inc); await inc.save(); res.json(view(inc));
}));
app.get('/api/complaints', auth('citizen','admin'), wrap(async (req, res) => {
  const q = req.user.role === 'citizen' ? { citizenId: req.user.id } : {};
  const { search, status, category, sort } = req.query;
  if (search) { const r = new RegExp(String(search).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i'); q.$or = [{ complaintId: r }, { title: r }]; }
  if (status) q.status = String(status);
  if (category) q.category = String(category);
  res.json(await Complaint.find(q).populate('incidentId', 'incidentId status assignedDepartment verificationStatus').sort({ oldest: 'createdAt', severity: '-severity -createdAt' }[sort] || '-createdAt'));
}));
async function ownComplaint(req) {
  const c = await Complaint.findOne({ complaintId: req.params.id }); need(c, 'Complaint not found', 404);
  need(req.user.role === 'admin' || String(c.citizenId) === req.user.id, 'Not allowed', 403);
  return c;
}
app.get('/api/complaints/:id/timeline', auth('citizen','admin'), wrap(async (req, res) => {
  const c = await ownComplaint(req), inc = c.incidentId && await Incident.findById(c.incidentId);
  res.json({ complaintId: c.complaintId, status: c.status, incidentId: inc?.incidentId ?? null, department: inc?.assignedDepartment ?? null, sla: inc ? sla(inc) : null, priority: inc?.priority ?? null,
    timeline: [...c.history, ...(inc?.history ?? [])].sort((a, b) => a.at - b.at) });
}));
app.get('/api/complaints/:id/photo', auth(...all), wrap(async (req, res) => {
  const c = req.user.role === 'officer' ? await Complaint.findOne({ complaintId: req.params.id }) : await ownComplaint(req);
  need(req.user.role !== 'officer' || (c?.incidentId && await Incident.exists({ _id: c.incidentId, assignedOfficer: req.user.id })), 'Not allowed', 403);
  need(c.photo, 'No photo', 404); res.sendFile(path.join(DIR, c.photo));
}));

app.get('/api/duplicates', auth('admin'), wrap(async (req, res) => {
  const list = await Complaint.find({ status: { $in: ['Submitted', ...WORKABLE] } }).limit(300);
  const no = new Set((await Rejection.find()).map(r => r.pair)), out = [];
  for (const [i, a] of list.entries()) for (const b of list.slice(i + 1)) {
    const pair = [a.complaintId, b.complaintId].sort().join('|');
    if ((a.incidentId && b.incidentId) || no.has(pair) || a.category !== b.category || metres(a.location, b.location) > 150) continue;
    if (!sims.has(pair)) { const s = await similarity(`${a.title}. ${a.description}`, `${b.title}. ${b.description}`); if (s !== null) sims.set(pair, s); }
    const m = match(a, b, sims.get(pair) ?? null);
    if (m) out.push({ a, b, ...m });
  }
  res.json(out.sort((x, y) => y.confidence - x.confidence));
}));
app.post('/api/duplicates/reject', auth('admin'), wrap(async (req, res) => {
  const ids = req.body.complaintIds;
  need(Array.isArray(ids) && ids.length === 2 && await Complaint.countDocuments({ complaintId: { $in: ids.map(String) } }) === 2, 'Two existing complaintIds required');
  const pair = ids.map(String).sort().join('|');
  await Rejection.updateOne({ pair }, { pair }, { upsert: true });
  res.json({ rejected: pair });
}));
app.post('/api/incidents', auth('admin'), wrap(async (req, res) => {
  const ids = req.body.complaintIds;
  need(Array.isArray(ids) && ids.length, 'complaintIds required');
  const picked = await Complaint.find({ complaintId: { $in: ids.map(String) } });
  const old = [...new Set(picked.filter(c => c.incidentId).map(c => String(c.incidentId)))];
  need(picked.length === new Set(ids).size && old.length <= 1, 'Unknown complaint, or complaints belong to different incidents');
  const inc = old[0] ? await Incident.findById(old[0]) : new Incident({ incidentId: id('INC'), category: picked[0].category, location: picked[0].location, assignedDepartment: DEPT[picked[0].category] });
  need(WORKABLE.includes(inc.status), 'This incident no longer accepts complaints', 409);
  const fresh = picked.filter(c => !c.incidentId);
  inc.linkedComplaints.addToSet(...picked.map(c => c._id));
  await refresh(inc); await inc.save();
  await Complaint.updateMany({ _id: { $in: fresh.map(c => c._id) } }, { incidentId: inc._id, status: inc.status, $push: { history: ev('Linked', `Linked to ${inc.incidentId}`, 'admin') } });
  res.json(view(inc));
}));
app.get('/api/incidents', auth('admin','officer'), wrap(async (req, res) => {
  const list = await Incident.find(req.user.role === 'officer' ? { assignedOfficer: req.user.id } : {});
  for (const i of list) await refresh(i);
  const out = list.map(view).sort((a, b) => b.priority.score - a.priority.score);
  res.json(req.query.overdue === 'true' ? out.filter(i => i.sla?.overdue) : out);
}));
app.get('/api/incidents/:id', auth(...all), wrap(async (req, res) => {
  const inc = await mine(req); await refresh(inc);
  const out = view(inc);
  const citizen = req.user.role === 'citizen', q = { incidentId: inc._id };
  out.reports = await Complaint.find(citizen ? { ...q, citizenId: req.user.id } : q, '-_id complaintId title description photo status location');
  const votes = await Verification.find(q).sort('createdAt');
  out.votes = votes.map(x => ({ round: x.round, decision: x.decision, comment: x.comment }));
  out.voted = votes.some(x => x.round === inc.round && String(x.citizenId) === req.user.id);
  if (citizen) { delete out.linkedComplaints; delete out.assignedOfficer; }
  res.json(out);
}));
app.patch('/api/incidents/:id/assign', auth('admin'), wrap(async (req, res) => {
  const inc = await mine(req), { officerId, slaHours, category = inc.category } = req.body;
  need(CATS.includes(category), 'Unknown category');
  need(await User.exists({ _id: officerId, role: 'officer' }), 'Valid officerId required');
  need(typeof slaHours === 'number' && slaHours > 0 && slaHours <= 720, 'slaHours must be 1-720');
  const out = await move({ _id: inc._id, status: { $in: WORKABLE } }, { status: 'Assigned', category, assignedDepartment: DEPT[category], assignedOfficer: officerId, slaDeadline: new Date(Date.now() + slaHours * 36e5) }, ev('Assigned', `Assigned to ${DEPT[category]}`, 'admin'));
  await Complaint.updateMany({ incidentId: inc._id }, { category });
  res.json(view(out));
}));
app.patch('/api/incidents/:id/status', auth('officer'), wrap(async (req, res) => {
  const inc = await mine(req);
  need(req.body.status === 'In Progress', 'Officers can set only In Progress; resolve by uploading evidence');
  need(text(req.body.note), 'Note required');
  res.json(view(await move({ _id: inc._id, status: 'Assigned' }, { status: 'In Progress' }, ev('In Progress', req.body.note, 'officer'))));
}));
app.post('/api/incidents/:id/notes', auth('officer'), wrap(async (req, res) => {
  const inc = await mine(req); need(text(req.body.note), 'Note required');
  res.json(view(await move({ _id: inc._id, status: 'In Progress' }, {}, ev('Progress Note', req.body.note, 'officer'))));
}));
app.post('/api/incidents/:id/resolution', auth('officer'), upload, wrap(async (req, res) => {
  const inc = await mine(req);
  need(text(req.body.note) && req.file, 'Note and photo required');
  need(inc.status === 'In Progress', 'Start work before submitting evidence', 409);
  const photo = await savePhoto(req.file);
  res.json(view(await move({ _id: inc._id, status: 'In Progress' }, { status: 'Pending Verification', verificationStatus: 'Pending', round: inc.round + 1, evidence: { note: req.body.note, photo, at: new Date() } }, ev('Pending Verification', req.body.note, 'officer'))));
}));
app.get('/api/incidents/:id/evidence', auth(...all), wrap(async (req, res) => {
  const inc = await mine(req); need(inc.evidence?.photo, 'No evidence', 404); res.sendFile(path.join(DIR, inc.evidence.photo));
}));
app.post('/api/incidents/:id/verify', auth('citizen'), wrap(async (req, res) => {
  const inc = await mine(req), { decision, comment = '' } = req.body;
  need(['confirm','reject'].includes(decision) && typeof comment === 'string' && comment.length <= 500, 'decision must be confirm or reject');
  need(inc.status === 'Pending Verification', 'Not awaiting verification', 409);
  const key = { incidentId: inc._id, round: inc.round };
  await Verification.create({ ...key, citizenId: req.user.id, decision, comment });
  const filter = { _id: inc._id, round: inc.round, status: 'Pending Verification' };
  if (decision === 'reject') return res.json(view(await move(filter, { status: 'Admin Review', verificationStatus: 'Rejected' }, ev('Admin Review', 'A linked citizen rejected the resolution', 'citizen'))));
  const citizens = await Complaint.distinct('citizenId', { incidentId: inc._id });
  const yes = await Verification.countDocuments({ ...key, decision: 'confirm' });
  if (yes < citizens.length) return res.json({ ...view(inc), confirmations: yes, required: citizens.length });
  res.json(view(await move(filter, { status: 'Verified Resolved', verificationStatus: 'Community Verified' }, ev('Verified Resolved', `Confirmed by all ${citizens.length} linked citizens`, 'citizen'))));
}));
app.post('/api/incidents/:id/review', auth('admin'), wrap(async (req, res) => {
  const inc = await mine(req), { action, note } = req.body;
  need(['reopen','close'].includes(action) && text(note), 'action (reopen or close) and note required');
  const stale = inc.status === 'Pending Verification' && Date.now() - inc.evidence.at > 72 * 36e5;
  need(inc.status === 'Admin Review' || stale, 'Review needs a rejection, or 72 hours without full verification', 409);
  const set = action === 'reopen' ? { status: 'In Progress', verificationStatus: 'Reopened' } : { status: 'Closed by Admin', verificationStatus: 'Not Community Verified' };
  res.json(view(await move({ _id: inc._id, status: inc.status }, set, ev(action === 'reopen' ? 'Reopened' : 'Closed by Admin', note, 'admin'))));
}));
app.get('/api/map', auth('admin'), wrap(async (req, res) =>
  res.json(await Complaint.find({}, '-_id complaintId title category status location demo'))));

app.use((err, req, res, next) => {
  const status = err.code === 11000 ? 409 : err.name === 'CastError' || err.name === 'MulterError' ? 400 : err.status || 500;
  if (status === 500) console.error(err);
  res.status(status).json({ error: err.code === 11000 ? 'Already submitted' : status === 500 ? 'Request failed' : err.message });
});
