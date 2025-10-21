require('dotenv').config();
const bcrypt = require('bcrypt');
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();
async function seed(){
  const adminEmail = process.env.ADMIN_EMAIL;
  const adminPass = process.env.ADMIN_PASSWORD;
  if (!adminEmail || !adminPass) {
    console.log('Please set ADMIN_EMAIL and ADMIN_PASSWORD in .env');
    process.exit(1);
  }
  const existing = await prisma.user.findUnique({ where: { email: adminEmail } });
  if (existing) { console.log('Admin already exists'); process.exit(0); }
  const hash = await bcrypt.hash(adminPass, 12);
  await prisma.user.create({ data: { email: adminEmail, password: hash, role:'admin', fullName:'Admin' } });
  console.log('Admin user created:', adminEmail);
  process.exit(0);
}
seed().catch(e=>{ console.error(e); process.exit(1); });
