import express from 'express';
import { createServer } from 'http';
import cors from 'cors';
import helmet from 'helmet';
import { env } from './config/env';
import authRoutes from './routes/auth';
import forumsRoutes from './routes/forums';
import usersRoutes from './routes/users';
import attachmentsRoutes from './routes/attachments';
import notificationsRoutes from './routes/notifications';
import searchRoutes from './routes/search';
import moderationRoutes from './routes/moderation';
import reputationRoutes from './routes/reputation';
import messagesRoutes from './routes/messages';
import friendsRoutes from './routes/friends';
import activityRoutes from './routes/activity';
import preferencesRoutes from './routes/preferences';
import advancedSearchRoutes from './routes/advanced-search';
import draftsRoutes from './routes/drafts';
import analyticsRoutes from './routes/analytics';
import { prisma } from './lib/prisma';
import { initializeSocket } from './services/socket';

const app = express();
app.use(helmet());
app.use(cors());
app.use(express.json({ limit: '1mb' }));

app.get('/health', async (_req, res) => {
  try {
    const uniCount = await prisma.university.count();
    const sfCount = await prisma.subforum.count();
    return res.json({ status: 'ok', universities: uniCount, subforums: sfCount });
  } catch {
    return res.json({ status: 'ok' });
  }
});

app.use('/api/auth', authRoutes);
app.use('/api/forums', forumsRoutes);
app.use('/api/users', usersRoutes);
app.use('/api/attachments', attachmentsRoutes);
app.use('/api/notifications', notificationsRoutes);
app.use('/api/search', searchRoutes);
app.use('/api/moderation', moderationRoutes);
app.use('/api/reputation', reputationRoutes);
app.use('/api/messages', messagesRoutes);
app.use('/api/friends', friendsRoutes);
app.use('/api/activity', activityRoutes);
app.use('/api/preferences', preferencesRoutes);
app.use('/api/advanced-search', advancedSearchRoutes);
app.use('/api/drafts', draftsRoutes);
app.use('/api/analytics', analyticsRoutes);

app.use((err: any, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error(err);
  res.status(500).json({ error: 'Internal server error' });
});

// Create HTTP server and initialize Socket.io
const httpServer = createServer(app);
initializeSocket(httpServer);

httpServer.listen(env.port, () => {
  console.log(`WhatsPoppin API with Socket.io listening on http://localhost:${env.port}`);
});

