import { z } from 'zod';
import prisma from '../config/prisma.js';

const settingsSchema = z.object({
  businessName: z.string().min(1, 'Business name is required'),
  logoUrl: z.union([z.string().url('Logo must be a valid URL'), z.literal('')]).optional().nullable(),
  address: z.string().optional().nullable(),
  currency: z.string().min(1).default('INR'),
  currencySymbol: z.string().min(1).default('₹'),
  defaultTaxPercent: z.coerce.number().min(0).max(100).default(0),
  invoicePrefix: z.string().min(1).default('INV-'),
  nextInvoiceNumber: z.coerce.number().int().min(1).default(1),
});

async function ensureSettings(userId) {
  let settings = await prisma.setting.findUnique({ where: { userId } });
  if (!settings) {
    settings = await prisma.setting.create({
      data: {
        userId,
        businessName: 'My Business',
        currency: 'INR',
        currencySymbol: '₹',
        defaultTaxPercent: 0,
        invoicePrefix: 'INV-',
        nextInvoiceNumber: 1,
      },
    });
  }
  return settings;
}

export async function getSettings(req, res) {
  const settings = await ensureSettings(req.user.id);
  res.json({ settings });
}

export async function updateSettings(req, res) {
  await ensureSettings(req.user.id);
  const data = settingsSchema.parse(req.body);
  const settings = await prisma.setting.update({
    where: { userId: req.user.id },
    data: {
      businessName: data.businessName.trim(),
      logoUrl: data.logoUrl?.trim() || null,
      address: data.address?.trim() || null,
      currency: data.currency.trim(),
      currencySymbol: data.currencySymbol.trim(),
      defaultTaxPercent: data.defaultTaxPercent,
      invoicePrefix: data.invoicePrefix.trim(),
      nextInvoiceNumber: data.nextInvoiceNumber,
    },
  });
  res.json({ settings });
}
