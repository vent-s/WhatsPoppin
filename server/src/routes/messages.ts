import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { requireAuth } from '../middleware/auth';
import { realtimeEvents } from '../services/socket';
import { notificationService } from '../services/notifications';

const router = Router();

const SendMessageSchema = z.object({
  content: z.string().min(1).max(2000),
  receiverId: z.string().uuid(),
});

// Get conversations list (users you've messaged with)
router.get('/conversations', requireAuth, async (req, res) => {
  const userId = req.user!.sub;
  const { page = '1', limit = '20' } = req.query;

  try {
    // Get unique conversation partners with their latest message
    const conversations = await prisma.$queryRaw`
      SELECT DISTINCT
        CASE
          WHEN pm."senderId" = ${userId} THEN pm."receiverId"
          ELSE pm."senderId"
        END as "partnerId",
        u.username,
        u."firstName",
        u."lastName",
        u."avatarUrl",
        u."isVerified",
        latest."content" as "lastMessage",
        latest."createdAt" as "lastMessageAt",
        latest."senderId" = ${userId} as "sentByMe",
        unread_count.count::int as "unreadCount"
      FROM "PrivateMessage" pm
      INNER JOIN "User" u ON (
        CASE
          WHEN pm."senderId" = ${userId} THEN pm."receiverId"
          ELSE pm."senderId"
        END = u.id
      )
      INNER JOIN (
        SELECT
          CASE
            WHEN pm2."senderId" = ${userId} THEN pm2."receiverId"
            ELSE pm2."senderId"
          END as partner_id,
          pm2.content,
          pm2."createdAt",
          pm2."senderId",
          ROW_NUMBER() OVER (
            PARTITION BY CASE
              WHEN pm2."senderId" = ${userId} THEN pm2."receiverId"
              ELSE pm2."senderId"
            END
            ORDER BY pm2."createdAt" DESC
          ) as rn
        FROM "PrivateMessage" pm2
        WHERE pm2."senderId" = ${userId} OR pm2."receiverId" = ${userId}
      ) latest ON latest.partner_id = CASE
        WHEN pm."senderId" = ${userId} THEN pm."receiverId"
        ELSE pm."senderId"
      END AND latest.rn = 1
      LEFT JOIN (
        SELECT
          pm3."senderId" as partner_id,
          COUNT(*) as count
        FROM "PrivateMessage" pm3
        WHERE pm3."receiverId" = ${userId} AND pm3."isRead" = false
        GROUP BY pm3."senderId"
      ) unread_count ON unread_count.partner_id = CASE
        WHEN pm."senderId" = ${userId} THEN pm."receiverId"
        ELSE pm."senderId"
      END
      WHERE pm."senderId" = ${userId} OR pm."receiverId" = ${userId}
      ORDER BY latest."createdAt" DESC
      LIMIT ${parseInt(limit as string)}
      OFFSET ${(parseInt(page as string) - 1) * parseInt(limit as string)}
    `;

    return res.json({ conversations });
  } catch (error) {
    console.error('Failed to get conversations:', error);
    return res.status(500).json({ error: 'Failed to get conversations' });
  }
});

// Get messages in a specific conversation
router.get('/conversations/:partnerId', requireAuth, async (req, res) => {
  const { partnerId } = req.params;
  const { page = '1', limit = '50' } = req.query;
  const userId = req.user!.sub;
  const universityId = req.user!.universityId;

  try {
    // Verify partner exists and is in same university
    const partner = await prisma.user.findFirst({
      where: { id: partnerId, universityId },
      select: { id: true, username: true, firstName: true, lastName: true, avatarUrl: true }
    });

    if (!partner) {
      return res.status(404).json({ error: 'User not found' });
    }

    const messages = await prisma.privateMessage.findMany({
      where: {
        OR: [
          { senderId: userId, receiverId: partnerId },
          { senderId: partnerId, receiverId: userId }
        ]
      },
      orderBy: { createdAt: 'desc' },
      skip: (parseInt(page as string) - 1) * parseInt(limit as string),
      take: parseInt(limit as string),
      include: {
        sender: {
          select: { id: true, username: true, firstName: true, lastName: true, avatarUrl: true }
        }
      }
    });

    // Mark messages as read
    await prisma.privateMessage.updateMany({
      where: {
        senderId: partnerId,
        receiverId: userId,
        isRead: false
      },
      data: { isRead: true }
    });

    return res.json({
      partner,
      messages: messages.reverse(), // Show oldest first for conversation flow
      page: parseInt(page as string),
      limit: parseInt(limit as string)
    });
  } catch (error) {
    console.error('Failed to get messages:', error);
    return res.status(500).json({ error: 'Failed to get messages' });
  }
});

// Send a message
router.post('/send', requireAuth, async (req, res) => {
  const senderId = req.user!.sub;
  const universityId = req.user!.universityId;

  const parsed = SendMessageSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid message data', details: parsed.error.issues });
  }

  const { content, receiverId } = parsed.data;

  try {
    // Verify receiver exists and is in same university
    const receiver = await prisma.user.findFirst({
      where: { id: receiverId, universityId },
      select: {
        id: true,
        username: true,
        firstName: true,
        lastName: true,
        preferences: {
          select: { allowDirectMessages: true }
        }
      }
    });

    if (!receiver) {
      return res.status(404).json({ error: 'User not found' });
    }

    // Check if receiver allows direct messages
    if (receiver.preferences?.allowDirectMessages === false) {
      return res.status(403).json({ error: 'User does not accept direct messages' });
    }

    // Prevent messaging yourself
    if (senderId === receiverId) {
      return res.status(400).json({ error: 'Cannot send message to yourself' });
    }

    const message = await prisma.privateMessage.create({
      data: {
        content,
        senderId,
        receiverId
      },
      include: {
        sender: {
          select: { id: true, username: true, firstName: true, lastName: true, avatarUrl: true }
        },
        receiver: {
          select: { id: true, username: true, firstName: true, lastName: true, avatarUrl: true }
        }
      }
    });

    // Emit real-time event
    try {
      realtimeEvents.newPrivateMessage(receiverId, message);
    } catch (error) {
      console.error('Failed to emit real-time message:', error);
    }

    // Create notification
    try {
      await notificationService.createPrivateMessageNotification(
        receiverId,
        {
          senderId,
          senderName: message.sender.username,
          messagePreview: content.slice(0, 50) + (content.length > 50 ? '...' : '')
        }
      );
    } catch (error) {
      console.error('Failed to create message notification:', error);
    }

    return res.status(201).json(message);
  } catch (error) {
    console.error('Failed to send message:', error);
    return res.status(500).json({ error: 'Failed to send message' });
  }
});

// Mark messages as read
router.patch('/conversations/:partnerId/read', requireAuth, async (req, res) => {
  const { partnerId } = req.params;
  const userId = req.user!.sub;

  try {
    await prisma.privateMessage.updateMany({
      where: {
        senderId: partnerId,
        receiverId: userId,
        isRead: false
      },
      data: { isRead: true }
    });

    return res.json({ success: true, message: 'Messages marked as read' });
  } catch (error) {
    console.error('Failed to mark messages as read:', error);
    return res.status(500).json({ error: 'Failed to mark messages as read' });
  }
});

// Get unread message count
router.get('/unread-count', requireAuth, async (req, res) => {
  const userId = req.user!.sub;

  try {
    const count = await prisma.privateMessage.count({
      where: {
        receiverId: userId,
        isRead: false
      }
    });

    return res.json({ count });
  } catch (error) {
    console.error('Failed to get unread count:', error);
    return res.status(500).json({ error: 'Failed to get unread count' });
  }
});

export default router;