import { Router } from 'express';
import { z } from 'zod';
import * as jwt from 'jsonwebtoken';
import { prisma } from '../lib/prisma';
import { hashPassword, verifyPassword } from '../utils/hash';
import { env } from '../config/env';
import { requireAuth } from '../middleware/auth';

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
  password: z.string().min(env.nodeEnv === 'development' ? 0 : 6).max(100),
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

  const token = jwt.sign({
    sub: user.id,
    id: user.id,
    universityId: user.universityId,
    email: user.email,
    username: user.username,
    firstName: user.firstName,
    lastName: user.lastName,
  }, env.jwtSecret, { expiresIn: '1d' });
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

router.get('/me', requireAuth, async (req, res) => {
  if (!req.user) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  if (env.nodeEnv === 'development' && req.user.id.startsWith('dev-user')) {
    return res.json({
      id: req.user.id,
      email: req.user.email ?? '',
      username: req.user.username ?? '',
      firstName: req.user.firstName ?? null,
      lastName: req.user.lastName ?? null,
      universityId: req.user.universityId,
    });
  }

  const user = await prisma.user.findUnique({
    where: { id: req.user.id },
    select: {
      id: true,
      email: true,
      username: true,
      firstName: true,
      lastName: true,
      universityId: true,
    },
  });

  if (!user) {
    return res.status(404).json({ error: 'User not found' });
  }

  return res.json(user);
});

router.post('/login', async (req, res) => {
  const parsed = LoginSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid payload', details: parsed.error.issues });
  }
  const { email, password } = parsed.data;

  // In development mode, bypass database and use hardcoded user
  if (env.nodeEnv === 'development') {
    const domain = domainFromEmail(email);
    if (!domain || !['utexas.edu', 'my.utexas.edu'].includes(domain)) {
      return res.status(403).json({ error: 'Email domain not permitted. Use @utexas.edu or @my.utexas.edu' });
    }

    // Create a mock user for development
    const mockUser = {
      id: 'dev-user-123',
      email: email,
      username: email.split('@')[0],
      firstName: 'Dev',
      lastName: 'User',
      universityId: 'ut-austin-dev',
    };

    const token = jwt.sign({
      sub: mockUser.id,
      id: mockUser.id,
      universityId: mockUser.universityId,
      email: mockUser.email,
      username: mockUser.username,
      firstName: mockUser.firstName,
      lastName: mockUser.lastName,
    }, env.jwtSecret, { expiresIn: '1d' });
    return res.json({
      token,
      user: mockUser,
    });
  }

  // Production path (with database)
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

  const token = jwt.sign({
    sub: user.id,
    id: user.id,
    universityId: user.universityId,
    email: user.email,
    username: user.username,
    firstName: user.firstName,
    lastName: user.lastName,
  }, env.jwtSecret, { expiresIn: '1d' });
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
