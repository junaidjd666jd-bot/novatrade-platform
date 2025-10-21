require('dotenv').config();
const express = require('express');
const bodyParser = require('body-parser');
const cors = require('cors');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();
const app = express();
app.use(cors());
app.use(bodyParser.json());
const JWT_SECRET = process.env.JWT_SECRET || 'change_me';
const PORT = process.env.PORT || 4000;
async function ensureAdmin() {
  try {
    const adminEmail = process.env.ADMIN_EMAIL;
    const adminPass = process.env.ADMIN_PASSWORD;
    if (!adminEmail || !adminPass) {
      console.log('ADMIN_EMAIL or ADMIN_PASSWORD not provided; skip seed.');
      return;
    }
    const existing = await prisma.user.findUnique({ where: { email: adminEmail } });
    if (!existing) {
      const hash = await bcrypt.hash(adminPass, 12);
      await prisma.user.create({ data: { email: adminEmail, password: hash, role: 'admin', fullName: 'Admin' } });
      console.log('Admin user created:', adminEmail);
    } else {
      console.log('Admin user already exists:', adminEmail);
    }
  } catch (e) { console.error('Seed admin error', e); }
}
app.post('/api/auth/register', async (req,res)=>{
  const { email, password, fullName } = req.body;
  if (!email || !password) return res.status(400).json({ error: 'Email and password required' });
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) return res.status(400).json({ error: 'Email already registered' });
  const hash = await bcrypt.hash(password, 12);
  const user = await prisma.user.create({ data: { email, password: hash, fullName } });
  res.json({ ok:true, userId: user.id });
});
app.post('/api/auth/login', async (req,res)=>{
  const { email, password } = req.body;
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) return res.status(400).json({ error: 'Invalid credentials' });
  const match = await bcrypt.compare(password, user.password);
  if (!match) return res.status(400).json({ error: 'Invalid credentials' });
  const token = jwt.sign({ uid: user.id, role: user.role }, JWT_SECRET, { expiresIn: '8h' });
  res.json({ token, user: { id: user.id, email: user.email, fullName: user.fullName, role: user.role, balance: user.balance } });
});
function auth(req,res,next){
  const h = req.headers.authorization;
  if (!h) return res.status(401).json({ error:'Missing auth' });
  const parts = h.split(' ');
  if (parts.length!==2) return res.status(401).json({ error:'Bad auth' });
  try { const decoded = jwt.verify(parts[1], JWT_SECRET); req.user = decoded; next(); } catch(e){ return res.status(401).json({ error:'Invalid token' }); }
}
app.get('/api/me', auth, async (req,res)=>{
  const user = await prisma.user.findUnique({ where: { id: req.user.uid } });
  if (!user) return res.status(404).json({ error:'Not found' });
  res.json({ id: user.id, email: user.email, fullName: user.fullName, role: user.role, balance: user.balance });
});
app.get('/api/admin/users', auth, async (req,res)=>{
  if (req.user.role !== 'admin') return res.status(403).json({ error:'forbidden' });
  const users = await prisma.user.findMany({ select: { id:true, email:true, fullName:true, balance:true, role:true, createdAt:true } });
  res.json(users);
});
app.post('/api/admin/deposit', auth, async (req,res)=>{
  if (req.user.role !== 'admin') return res.status(403).json({ error:'forbidden' });
  const { userId, amount } = req.body;
  if (!userId || typeof amount !== 'number') return res.status(400).json({ error:'invalid' });
  const u = await prisma.user.update({ where:{ id: userId }, data: { balance: { increment: amount } } });
  res.json({ ok:true, balance: u.balance });
});
app.post('/api/admin/withdraw', auth, async (req,res)=>{
  if (req.user.role !== 'admin') return res.status(403).json({ error:'forbidden' });
  const { userId, amount } = req.body;
  if (!userId || typeof amount !== 'number') return res.status(400).json({ error:'invalid' });
  const u = await prisma.user.update({ where:{ id: userId }, data: { balance: { decrement: amount } } });
  res.json({ ok:true, balance: u.balance });
});
app.get('/api/instruments', async (req,res)=>{
  const items = await prisma.instrument.findMany();
  res.json(items);
});
app.post('/api/orders', auth, async (req,res)=>{
  const { accountId, instrumentId, side, quantity, price } = req.body;
  const order = await prisma.order.create({ data: { accountId, instrumentId, side, quantity, price, status:'filled' } });
  res.json(order);
});
app.get('/api/health', (req,res)=>res.json({ ok:true }));
app.listen(PORT, async ()=>{ console.log('Backend running on', PORT); await ensureAdmin(); });
