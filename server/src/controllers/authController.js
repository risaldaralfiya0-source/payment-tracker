import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import prisma from '../config/prisma.js';
import { HttpError } from '../utils/httpError.js';

const RESET_TOKEN_TTL_MS = 30 * 60 * 1000; // 30 minutes

const passwordSchema = z
  .string()
  .min(6, 'Password must be at least 6 characters')
  .max(72, 'Password must be at most 72 characters');

const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .max(254, 'Email is too long')
  .email('Valid email is required');

const signupSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Name must be at least 2 characters')
    .max(80, 'Name must be at most 80 characters'),
  email: emailSchema,
  password: passwordSchema,
});

const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, 'Password is required').max(72, 'Password is too long'),
});

const forgotPasswordSchema = z.object({
  email: emailSchema,
});

const resetPasswordSchema = z.object({
  token: z
    .string()
    .trim()
    .regex(/^[a-f0-9]{64}$/i, 'Reset token is invalid'),
  password: passwordSchema,
});

function normalizeEmail(email) {
  return email.trim().toLowerCase();
}

function hashResetToken(token) {
  return crypto.createHash('sha256').update(token).digest('hex');
}

function signToken(user) {
  return jwt.sign({ id: user.id, email: user.email }, process.env.JWT_SECRET, { expiresIn: '7d' });
}

function safeUser(user) {
  return { id: user.id, name: user.name, email: user.email, createdAt: user.createdAt };
}

export async function signup(req, res) {
  const data = signupSchema.parse(req.body);
  const email = normalizeEmail(data.email);
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) throw new HttpError(409, 'Email is already registered');

  const hashed = await bcrypt.hash(data.password, 10);
  let user;
  try {
    user = await prisma.user.create({
      data: {
        name: data.name.trim(),
        email,
        password: hashed,
        settings: {
          create: {
            businessName: `${data.name.trim()}'s Business`,
            currency: 'INR',
            currencySymbol: '₹',
            defaultTaxPercent: 0,
            invoicePrefix: 'INV-',
            nextInvoiceNumber: 1,
          },
        },
      },
    });
  } catch (err) {
    // Handle a concurrent signup for the same email between the check and insert.
    if (err?.code === 'P2002') throw new HttpError(409, 'Email is already registered');
    throw err;
  }

  const token = signToken(user);
  res.status(201).json({ token, user: safeUser(user) });
}

export async function login(req, res) {
  const data = loginSchema.parse(req.body);
  const user = await prisma.user.findUnique({ where: { email: normalizeEmail(data.email) } });
  if (!user) throw new HttpError(401, 'Invalid email or password');

  // Treat a malformed/corrupt stored hash as invalid credentials instead of a 500.
  const ok = await bcrypt.compare(data.password, user.password).catch(() => false);
  if (!ok) throw new HttpError(401, 'Invalid email or password');

  const token = signToken(user);
  res.json({ token, user: safeUser(user) });
}

export async function forgotPassword(req, res) {
  const data = forgotPasswordSchema.parse(req.body);
  const user = await prisma.user.findUnique({ where: { email: data.email } });

  // Use the same response whether or not the account exists so this endpoint
  // cannot be used to discover registered email addresses.
  const message =
    'If an account exists for that email, a password reset link has been created.';

  if (!user) {
    return res.json({ message });
  }

  const token = crypto.randomBytes(32).toString('hex');
  await prisma.user.update({
    where: { id: user.id },
    data: {
      resetTokenHash: hashResetToken(token),
      resetTokenExpiresAt: new Date(Date.now() + RESET_TOKEN_TTL_MS),
    },
  });

  const payload = { message };

  // There is no email provider configured in this project, so in development
  // the reset link is returned to the client (and logged) for testing. Wire
  // this up to an email service before deploying to production.
  if (process.env.NODE_ENV !== 'production') {
    const resetUrl = `${process.env.CLIENT_ORIGIN || 'http://localhost:5173'}/reset-password?token=${token}`;
    console.log(`Password reset link for ${user.email}: ${resetUrl}`);
    payload.devResetToken = token;
    payload.devResetUrl = resetUrl;
  }

  res.json(payload);
}

export async function resetPassword(req, res) {
  const data = resetPasswordSchema.parse(req.body);
  const user = await prisma.user.findFirst({
    where: {
      resetTokenHash: hashResetToken(data.token),
      resetTokenExpiresAt: { gt: new Date() },
    },
  });

  if (!user) {
    throw new HttpError(400, 'This password reset link is invalid or has expired. Please request a new one.');
  }

  const hashed = await bcrypt.hash(data.password, 10);
  await prisma.user.update({
    where: { id: user.id },
    data: {
      password: hashed,
      resetTokenHash: null,
      resetTokenExpiresAt: null,
    },
  });

  res.json({ message: 'Password reset successfully. You can now sign in with your new password.' });
}

export async function me(req, res) {
  const user = await prisma.user.findUnique({ where: { id: req.user.id } });
  if (!user) throw new HttpError(404, 'User not found');
  res.json({ user: safeUser(user) });
}
