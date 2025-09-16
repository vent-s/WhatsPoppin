import { Router } from 'express';
import { z } from 'zod';
import * as jwt from 'jsonwebtoken';
import { prisma } from '../lib/prisma';
import { hashPassword, verifyPassword } from '../utils/hash';
import { env } from '../config/env';

const router = Router();

const RegisterSchema = z.object({
  email: z.string().email(),
  username: z.string().min(3).max(50),
  password: z.string().min(6).max(100),
  firstName: z.string().optional(),
  lastName: z.string().optional(),
});

const LoginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6).max(100),
});

function domainFromEmail(email: string): string | null {
  const parts = email.split('@');
  if (parts.length !== 2) return null;
  return parts[1].toLowerCase();
}

router.post('/register', async (req, res) => {
  const parsed = RegisterSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid payload', details: parsed.error.issues });
  }
  const { email, username, password, firstName, lastName } = parsed.data;

  const domain = domainFromEmail(email);
  if (!domain) return res.status(400).json({ error: 'Invalid email' });

  const university = await prisma.university.findFirst({ where: { domains: { has: domain } } });
  if (!university) {
    // Get all allowed domains for better error message
    const universities = await prisma.university.findMany({ select: { domains: true, name: true } });
    const allowedDomains = universities.flatMap(u => u.domains);
    return res.status(403).json({
      error: 'Email domain not permitted',
      message: `Domain '${domain}' is not allowed. Allowed domains: ${allowedDomains.join(', ')}`,
      allowedDomains
    });
  }

  const existing = await prisma.user.findFirst({ where: { OR: [{ email }, { username }] } });
  if (existing) {
    return res.status(409).json({ error: 'Email or username already in use' });
  }

  const passwordHash = await hashPassword(password);

  const user = await prisma.user.create({
    data: {
      email,
      username,
      passwordHash,
      firstName,
      lastName,
      universityId: university.id,
    },
  });

  const token = jwt.sign({ sub: user.id, id: user.id, universityId: user.universityId }, env.jwtSecret, { expiresIn: '1d' });
  return res.status(201).json({
    token,
    user: {
      id: user.id,
      email: user.email,
      username: user.username,
      firstName: user.firstName,
      lastName: user.lastName,
      universityId: user.universityId,
    },
  });
});

router.post('/login', async (req, res) => {
  const parsed = LoginSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid payload', details: parsed.error.issues });
  }
  const { email, password } = parsed.data;

  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) return res.status(401).json({ error: 'Invalid credentials' });
  const ok = await verifyPassword(password, user.passwordHash);
  if (!ok) return res.status(401).json({ error: 'Invalid credentials' });

  // Ensure the university still allows the domain
  const domain = domainFromEmail(email);
  const university = domain
    ? await prisma.university.findFirst({ where: { id: user.universityId, domains: { has: domain } } })
    : null;
  if (!university) return res.status(403).json({ error: 'Email domain not permitted' });

  const token = jwt.sign({ sub: user.id, id: user.id, universityId: user.universityId }, env.jwtSecret, { expiresIn: '1d' });
  return res.json({
    token,
    user: {
      id: user.id,
      email: user.email,
      username: user.username,
      firstName: user.firstName,
      lastName: user.lastName,
      universityId: user.universityId,
    },
  });
});

export default router;

