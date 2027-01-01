import 'dotenv/config';
import mongoose from 'mongoose';
const { MONGODB_URI, JWT_SECRET, PORT } = process.env;
if (!MONGODB_URI || !JWT_SECRET) throw new Error('Set MONGODB_URI and JWT_SECRET in backend/.env');
const { app } = await import('./app.js');
await mongoose.connect(MONGODB_URI);
app.listen(PORT || 5000, () => console.log(`API on ${PORT || 5000}`));
