import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { requireAuth } from '../middleware/auth';
import { realtimeEvents } from '../services/socket';
import { notificationService } from '../services/notifications';

const router = Router();

const FriendRequestSchema = z.object({
  receiverId: z.string().uuid(),
});

// Send friend request
router.post('/request', requireAuth, async (req, res) => {
  const senderId = req.user!.sub;
  const universityId = req.user!.universityId;

  const parsed = FriendRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid request data', details: parsed.error.issues });
  }

  const { receiverId } = parsed.data;

  // Prevent sending friend request to yourself
  if (senderId === receiverId) {
    return res.status(400).json({ error: 'Cannot send friend request to yourself' });
  }

  try {
    // Verify receiver exists and is in same university
    const receiver = await prisma.user.findFirst({
      where: { id: receiverId, universityId },
      select: { id: true, username: true, firstName: true, lastName: true }
    });

    if (!receiver) {
      return res.status(404).json({ error: 'User not found' });
    }

    // Check if friend request already exists
    const existingRequest = await prisma.friendRequest.findUnique({
      where: {
        senderId_receiverId: { senderId, receiverId }
      }
    });

    if (existingRequest) {
      return res.status(409).json({ error: 'Friend request already sent' });
    }

    // Check if reverse request exists (they already sent you one)
    const reverseRequest = await prisma.friendRequest.findUnique({
      where: {
        senderId_receiverId: { senderId: receiverId, receiverId: senderId }
      }
    });

    if (reverseRequest) {
      return res.status(409).json({ error: 'This user has already sent you a friend request' });
    }

    // Create friend request
    const friendRequest = await prisma.friendRequest.create({
      data: {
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
      realtimeEvents.newFriendRequest(receiverId, friendRequest);
    } catch (error) {
      console.error('Failed to emit real-time friend request:', error);
    }

    // Create notification
    try {
      await notificationService.createFriendRequestNotification(
        receiverId,
        {
          senderId,
          senderName: friendRequest.sender.username
        }
      );
    } catch (error) {
      console.error('Failed to create friend request notification:', error);
    }

    return res.status(201).json({ success: true, message: 'Friend request sent' });
  } catch (error) {
    console.error('Failed to send friend request:', error);
    return res.status(500).json({ error: 'Failed to send friend request' });
  }
});

// Get received friend requests
router.get('/requests/received', requireAuth, async (req, res) => {
  const userId = req.user!.sub;
  const { page = '1', limit = '20' } = req.query;

  try {
    const requests = await prisma.friendRequest.findMany({
      where: {
        receiverId: userId,
        status: 'PENDING'
      },
      orderBy: { createdAt: 'desc' },
      skip: (parseInt(page as string) - 1) * parseInt(limit as string),
      take: parseInt(limit as string),
      include: {
        sender: {
          select: {
            id: true,
            username: true,
            firstName: true,
            lastName: true,
            avatarUrl: true,
            reputation: true
          }
        }
      }
    });

    return res.json({ requests });
  } catch (error) {
    console.error('Failed to get friend requests:', error);
    return res.status(500).json({ error: 'Failed to get friend requests' });
  }
});

// Get sent friend requests
router.get('/requests/sent', requireAuth, async (req, res) => {
  const userId = req.user!.sub;
  const { page = '1', limit = '20' } = req.query;

  try {
    const requests = await prisma.friendRequest.findMany({
      where: {
        senderId: userId,
        status: 'PENDING'
      },
      orderBy: { createdAt: 'desc' },
      skip: (parseInt(page as string) - 1) * parseInt(limit as string),
      take: parseInt(limit as string),
      include: {
        receiver: {
          select: {
            id: true,
            username: true,
            firstName: true,
            lastName: true,
            avatarUrl: true,
            reputation: true
          }
        }
      }
    });

    return res.json({ requests });
  } catch (error) {
    console.error('Failed to get sent requests:', error);
    return res.status(500).json({ error: 'Failed to get sent requests' });
  }
});

// Accept friend request
router.post('/requests/:requestId/accept', requireAuth, async (req, res) => {
  const { requestId } = req.params;
  const userId = req.user!.sub;

  try {
    const friendRequest = await prisma.friendRequest.findUnique({
      where: { id: requestId },
      include: {
        sender: {
          select: { id: true, username: true, firstName: true, lastName: true, avatarUrl: true }
        }
      }
    });

    if (!friendRequest) {
      return res.status(404).json({ error: 'Friend request not found' });
    }

    if (friendRequest.receiverId !== userId) {
      return res.status(403).json({ error: 'Not authorized to accept this request' });
    }

    if (friendRequest.status !== 'PENDING') {
      return res.status(400).json({ error: 'Friend request already processed' });
    }

    // Update friend request status
    await prisma.friendRequest.update({
      where: { id: requestId },
      data: { status: 'ACCEPTED' }
    });

    // Create mutual follow relationships (friends follow each other)
    await prisma.$transaction([
      prisma.userFollow.upsert({
        where: {
          followerId_followingId: {
            followerId: friendRequest.senderId,
            followingId: userId
          }
        },
        update: {},
        create: {
          followerId: friendRequest.senderId,
          followingId: userId
        }
      }),
      prisma.userFollow.upsert({
        where: {
          followerId_followingId: {
            followerId: userId,
            followingId: friendRequest.senderId
          }
        },
        update: {},
        create: {
          followerId: userId,
          followingId: friendRequest.senderId
        }
      })
    ]);

    // Get current user info for notification
    const currentUser = await prisma.user.findUnique({
      where: { id: userId },
      select: { username: true }
    });

    // Emit real-time event to sender
    try {
      realtimeEvents.friendRequestAccepted(friendRequest.senderId, {
        friendId: userId,
        friendName: currentUser?.username || 'Unknown'
      });
    } catch (error) {
      console.error('Failed to emit friend request accepted event:', error);
    }

    return res.json({ success: true, message: 'Friend request accepted' });
  } catch (error) {
    console.error('Failed to accept friend request:', error);
    return res.status(500).json({ error: 'Failed to accept friend request' });
  }
});

// Reject friend request
router.post('/requests/:requestId/reject', requireAuth, async (req, res) => {
  const { requestId } = req.params;
  const userId = req.user!.sub;

  try {
    const friendRequest = await prisma.friendRequest.findUnique({
      where: { id: requestId }
    });

    if (!friendRequest) {
      return res.status(404).json({ error: 'Friend request not found' });
    }

    if (friendRequest.receiverId !== userId) {
      return res.status(403).json({ error: 'Not authorized to reject this request' });
    }

    if (friendRequest.status !== 'PENDING') {
      return res.status(400).json({ error: 'Friend request already processed' });
    }

    await prisma.friendRequest.update({
      where: { id: requestId },
      data: { status: 'REJECTED' }
    });

    return res.json({ success: true, message: 'Friend request rejected' });
  } catch (error) {
    console.error('Failed to reject friend request:', error);
    return res.status(500).json({ error: 'Failed to reject friend request' });
  }
});

// Cancel sent friend request
router.delete('/requests/:requestId', requireAuth, async (req, res) => {
  const { requestId } = req.params;
  const userId = req.user!.sub;

  try {
    const friendRequest = await prisma.friendRequest.findUnique({
      where: { id: requestId }
    });

    if (!friendRequest) {
      return res.status(404).json({ error: 'Friend request not found' });
    }

    if (friendRequest.senderId !== userId) {
      return res.status(403).json({ error: 'Not authorized to cancel this request' });
    }

    if (friendRequest.status !== 'PENDING') {
      return res.status(400).json({ error: 'Cannot cancel processed request' });
    }

    await prisma.friendRequest.delete({
      where: { id: requestId }
    });

    return res.json({ success: true, message: 'Friend request cancelled' });
  } catch (error) {
    console.error('Failed to cancel friend request:', error);
    return res.status(500).json({ error: 'Failed to cancel friend request' });
  }
});

// Get friends list (accepted friend requests -> mutual follows)
router.get('/', requireAuth, async (req, res) => {
  const userId = req.user!.sub;
  const { page = '1', limit = '50' } = req.query;

  try {
    // Get users who are mutual followers (friends)
    const friends = await prisma.$queryRaw`
      SELECT DISTINCT
        u.id,
        u.username,
        u."firstName",
        u."lastName",
        u."avatarUrl",
        u.reputation,
        u."isVerified",
        fr."createdAt" as "friendsSince"
      FROM "User" u
      INNER JOIN "UserFollow" uf1 ON uf1."followingId" = u.id AND uf1."followerId" = ${userId}
      INNER JOIN "UserFollow" uf2 ON uf2."followerId" = u.id AND uf2."followingId" = ${userId}
      LEFT JOIN "FriendRequest" fr ON (
        (fr."senderId" = ${userId} AND fr."receiverId" = u.id) OR
        (fr."receiverId" = ${userId} AND fr."senderId" = u.id)
      ) AND fr.status = 'ACCEPTED'
      ORDER BY fr."createdAt" DESC
      LIMIT ${parseInt(limit as string)}
      OFFSET ${(parseInt(page as string) - 1) * parseInt(limit as string)}
    `;

    return res.json({ friends });
  } catch (error) {
    console.error('Failed to get friends:', error);
    return res.status(500).json({ error: 'Failed to get friends' });
  }
});

export default router;