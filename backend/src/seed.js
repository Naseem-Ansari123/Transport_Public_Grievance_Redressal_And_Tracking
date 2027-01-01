import 'dotenv/config';
import mongoose from 'mongoose'; import bcrypt from 'bcryptjs';
import { User, Complaint } from './models.js';
const { MONGODB_URI, SEED_PASSWORD } = process.env;
if (!MONGODB_URI || !(SEED_PASSWORD?.length >= 8)) throw new Error('Set MONGODB_URI and SEED_PASSWORD (8+ characters)');
await mongoose.connect(MONGODB_URI);
const passwordHash = await bcrypt.hash(SEED_PASSWORD, 10);
const users = [];
for (const [name, role] of [['admin','admin'],['officer','officer'],['officer2','officer'],['citizen1','citizen'],['citizen2','citizen'],['citizen3','citizen']])
  users.push(await User.findOneAndUpdate({ email: `${name}@demo.test` }, { name: `Demo ${name}`, role, passwordHash }, { upsert: true, new: true }));
if (process.argv.includes('--reset')) for (const m of Object.values(mongoose.models)) if (m.modelName !== 'User') await m.deleteMany({});
const rows = ['Huge pothole on main road', 'Road is broken near the pothole', 'My bike slipped on a road pothole'];
for (const [i, title] of rows.entries())
  await Complaint.updateOne({ complaintId: `JC-DEMO-${i + 1}` }, { $setOnInsert: { citizenId: users[i + 3]._id, title: `[DEMO] ${title}`, description: 'Sample data: pothole on the main road', category: 'Road Damage', severity: i === 2 ? 90 : 50, safety: i === 2, aiSource: 'seed', demo: true, location: { lat: 19.076 + i * 0.0001, lng: 72.8777 }, history: [{ status: 'Submitted', note: 'Demo complaint', role: 'citizen' }] } }, { upsert: true });
const more = [['Garbage Collection','Garbage not collected',19.082,72.881],['Water Leakage','Water pipe leak',19.069,72.869],['Streetlight','Streetlight not working',19.088,72.865],['Drainage','Blocked drain',19.071,72.89]];
for (const [i, [category, title, lat, lng]] of more.entries())
  await Complaint.updateOne({ complaintId: `JC-DEMO-${i + 4}` }, { $setOnInsert: { citizenId: users[3 + i % 3]._id, title: `[DEMO] ${title}`, description: 'Sample data', category, severity: 50, aiSource: 'seed', demo: true, location: { lat, lng }, history: [{ status: 'Submitted', note: 'Demo complaint', role: 'citizen' }] } }, { upsert: true });
console.log('Seeded 6 demo users (*@demo.test) and 7 demo complaints');
await mongoose.disconnect();
