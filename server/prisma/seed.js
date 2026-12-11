import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const DEMO_EMAIL = 'demo@example.com';
const DEMO_PASSWORD = 'password123';

async function ensureDemoSettings(userId) {
  const existing = await prisma.setting.findUnique({ where: { userId } });
  if (existing) return;

  await prisma.setting.create({
    data: {
      userId,
      businessName: 'Acme Studio',
      address: '123 Market Street, Mumbai, MH 400001',
      currency: 'INR',
      currencySymbol: '₹',
      defaultTaxPercent: 18,
      invoicePrefix: 'INV-',
      nextInvoiceNumber: 1005,
    },
  });
}

async function main() {
  const email = DEMO_EMAIL;

  // If the demo user already exists, verify (and repair) its password instead
  // of skipping. A stale or corrupt hash is a common reason the documented
  // demo login stops working, and re-running the seed should fix it without
  // deleting any existing clients, invoices, or payments.
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    const passwordMatches = await bcrypt
      .compare(DEMO_PASSWORD, existing.password)
      .catch(() => false);

    if (!passwordMatches) {
      const password = await bcrypt.hash(DEMO_PASSWORD, 10);
      await prisma.user.update({ where: { id: existing.id }, data: { password } });
      console.log('Demo user password was invalid and has been repaired.');
    } else {
      console.log('Demo user exists and the password is verified.');
    }

    await ensureDemoSettings(existing.id);
    console.log(`Demo login: ${DEMO_EMAIL} / ${DEMO_PASSWORD}`);
    return;
  }

  const password = await bcrypt.hash(DEMO_PASSWORD, 10);
  const user = await prisma.user.create({
    data: {
      name: 'Demo User',
      email,
      password,
      settings: {
        create: {
          businessName: 'Acme Studio',
          address: '123 Market Street, Mumbai, MH 400001',
          currency: 'INR',
          currencySymbol: '₹',
          defaultTaxPercent: 18,
          invoicePrefix: 'INV-',
          nextInvoiceNumber: 1005,
        },
      },
    },
  });

  const [acme, globex, sunrise] = await Promise.all([
    prisma.client.create({
      data: { userId: user.id, name: 'Acme Corp', email: 'billing@acmecorp.com', phone: '+91 98765 43210', address: '221B Baker Street, Mumbai' },
    }),
    prisma.client.create({
      data: { userId: user.id, name: 'Globex Technologies', email: 'accounts@globex.io', phone: '+91 91234 56789', address: 'Plot 9, Cyber City, Gurugram' },
    }),
    prisma.client.create({
      data: { userId: user.id, name: 'Sunrise Retail', email: 'hello@sunriseretail.in', phone: '+91 99887 76655', address: '12 MG Road, Pune' },
    }),
  ]);

  const today = new Date();
  const daysAgo = (n) => {
    const d = new Date(today);
    d.setDate(d.getDate() - n);
    return d;
  };
  const daysFromNow = (n) => {
    const d = new Date(today);
    d.setDate(d.getDate() + n);
    return d;
  };

  // Invoice 1 - Paid
  const inv1 = await prisma.invoice.create({
    data: {
      userId: user.id,
      clientId: acme.id,
      invoiceNumber: 'INV-1001',
      issueDate: daysAgo(30),
      dueDate: daysAgo(15),
      status: 'PAID',
      subtotal: 10000,
      taxTotal: 1800,
      discount: 0,
      total: 11800,
      notes: 'Website design project - phase 1',
      items: {
        create: [
          { description: 'Website design', quantity: 1, rate: 8000, taxPercent: 18, amount: 9440 },
          { description: 'Hosting setup', quantity: 1, rate: 2000, taxPercent: 18, amount: 2360 },
        ],
      },
    },
  });

  await prisma.payment.create({
    data: { userId: user.id, invoiceId: inv1.id, amount: 11800, date: daysAgo(20), method: 'BANK', notes: 'Full payment received' },
  });

  // Invoice 2 - Partially paid
  const inv2 = await prisma.invoice.create({
    data: {
      userId: user.id,
      clientId: globex.id,
      invoiceNumber: 'INV-1002',
      issueDate: daysAgo(20),
      dueDate: daysFromNow(10),
      status: 'PARTIALLY_PAID',
      subtotal: 25000,
      taxTotal: 4500,
      discount: 500,
      total: 29000,
      notes: 'Mobile app development milestone 1',
      items: {
        create: [
          { description: 'Mobile app UI', quantity: 1, rate: 15000, taxPercent: 18, amount: 17700 },
          { description: 'Backend API', quantity: 1, rate: 10000, taxPercent: 18, amount: 11800 },
        ],
      },
    },
  });

  await prisma.payment.create({
    data: { userId: user.id, invoiceId: inv2.id, amount: 15000, date: daysAgo(10), method: 'UPI', notes: 'Advance payment' },
  });

  // Invoice 3 - Sent / Overdue (due date in past)
  const inv3 = await prisma.invoice.create({
    data: {
      userId: user.id,
      clientId: sunrise.id,
      invoiceNumber: 'INV-1003',
      issueDate: daysAgo(25),
      dueDate: daysAgo(5),
      status: 'SENT',
      subtotal: 5000,
      taxTotal: 900,
      discount: 0,
      total: 5900,
      notes: 'Monthly maintenance',
      items: {
        create: [
          { description: 'Maintenance & support (March)', quantity: 1, rate: 5000, taxPercent: 18, amount: 5900 },
        ],
      },
    },
  });

  // Invoice 4 - Draft
  await prisma.invoice.create({
    data: {
      userId: user.id,
      clientId: acme.id,
      invoiceNumber: 'INV-1004',
      issueDate: today,
      dueDate: daysFromNow(14),
      status: 'DRAFT',
      subtotal: 12000,
      taxTotal: 2160,
      discount: 0,
      total: 14160,
      notes: 'Phase 2 proposal',
      items: {
        create: [
          { description: 'Landing page redesign', quantity: 2, rate: 4000, taxPercent: 18, amount: 9440 },
          { description: 'SEO audit', quantity: 1, rate: 4000, taxPercent: 18, amount: 4720 },
        ],
      },
    },
  });

  console.log('Seed complete.');
  console.log(`Demo login: ${DEMO_EMAIL} / ${DEMO_PASSWORD}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
