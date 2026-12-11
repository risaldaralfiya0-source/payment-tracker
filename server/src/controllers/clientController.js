import { z } from 'zod';
import prisma from '../config/prisma.js';
import { HttpError } from '../utils/httpError.js';

const clientSchema = z.object({
  name: z.string().min(2, 'Client name is required'),
  email: z.string().email('Invalid email').optional().or(z.literal('')),
  phone: z.string().optional().or(z.literal('')),
  address: z.string().optional().or(z.literal('')),
});

export async function listClients(req, res) {
  const q = String(req.query.q || '').trim();
  const where = {
    userId: req.user.id,
    ...(q
      ? {
          OR: [
            { name: { contains: q } },
            { email: { contains: q } },
            { phone: { contains: q } },
          ],
        }
      : {}),
  };

  const clients = await prisma.client.findMany({
    where,
    orderBy: { createdAt: 'desc' },
    include: { _count: { select: { invoices: true } } },
  });
  res.json({ clients });
}

export async function getClient(req, res) {
  const id = Number(req.params.id);
  const client = await prisma.client.findFirst({
    where: { id, userId: req.user.id },
    include: {
      invoices: {
        orderBy: { issueDate: 'desc' },
        include: { payments: true },
      },
    },
  });
  if (!client) throw new HttpError(404, 'Client not found');
  res.json({ client });
}

export async function createClient(req, res) {
  const data = clientSchema.parse(req.body);
  const client = await prisma.client.create({
    data: {
      userId: req.user.id,
      name: data.name.trim(),
      email: data.email?.trim() || null,
      phone: data.phone?.trim() || null,
      address: data.address?.trim() || null,
    },
  });
  res.status(201).json({ client });
}

export async function updateClient(req, res) {
  const id = Number(req.params.id);
  const existing = await prisma.client.findFirst({ where: { id, userId: req.user.id } });
  if (!existing) throw new HttpError(404, 'Client not found');

  const data = clientSchema.parse(req.body);
  const client = await prisma.client.update({
    where: { id },
    data: {
      name: data.name.trim(),
      email: data.email?.trim() || null,
      phone: data.phone?.trim() || null,
      address: data.address?.trim() || null,
    },
  });
  res.json({ client });
}

export async function deleteClient(req, res) {
  const id = Number(req.params.id);
  const existing = await prisma.client.findFirst({
    where: { id, userId: req.user.id },
    include: { _count: { select: { invoices: true } } },
  });
  if (!existing) throw new HttpError(404, 'Client not found');
  if (existing._count.invoices > 0) {
    throw new HttpError(400, 'Cannot delete a client with existing invoices. Delete or reassign their invoices first.');
  }
  await prisma.client.delete({ where: { id } });
  res.json({ success: true });
}
