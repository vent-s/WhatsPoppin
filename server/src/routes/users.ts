import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { requireAuth } from '../middleware/auth';
import { realtimeEvents } from '../services/socket';
import { notificationService } from '../services/notifications';
import { reputationService } from '../services/reputation';

const router = Router();

const UpdateProfileSchema = z.object({
  firstName: z.string().min(1).max(50).optional(),
  lastName: z.string().min(1).max(50).optional(),
  bio: z.string().max(500).optional(),
  location: z.string().max(100).optional(),
  website: z.string().url().optional().or(z.literal('')),
  avatarUrl: z.string().url().optional().or(z.literal(''))
});

// Get user profile
router.get('/:userId', requireAuth, async (req, res) => {
  const { userId } = req.params;
  const currentUserId = req.user!.sub;
  const universityId = req.user!.universityId;

  const user = await prisma.user.findFirst({
    where: { id: userId, universityId },
    select: {
      id: true,
      username: true,
      firstName: true,
      lastName: true,
      bio: true,
      avatarUrl: true,
      location: true,
      website: true,
      isVerified: true,
      reputation: true,
      createdAt: true,
      _count: {
        select: {
          posts: true,
          comments: true,
          followers: true,
          following: true,
        }
      },
      followers: {
        where: { followerId: currentUserId },
        select: { id: true }
      }
    },
  });

  if (!user) return res.status(404).json({ error: 'User not found' });

  const isFollowing = user.followers.length > 0;

  return res.json({
    ...user,
    followers: undefined, // Remove the followers array, just return the count
    isFollowing,
  });
});

// Follow a user
router.post('/:userId/follow', requireAuth, async (req, res) => {
  const { userId } = req.params;
  const followerId = req.user!.sub;
  const universityId = req.user!.universityId;

  if (userId === followerId) {
    return res.status(400).json({ error: 'Cannot follow yourself' });
  }

  // Verify target user exists and is in same university
  const targetUser = await prisma.user.findFirst({
    where: { id: userId, universityId },
  });

  if (!targetUser) return res.status(404).json({ error: 'User not found' });

  // Create follow relationship
  try {
    await prisma.userFollow.create({
      data: {
        followerId,
        followingId: userId,
      },
    });

    // Get follower info for notifications
    const follower = await prisma.user.findUnique({
      where: { id: followerId },
      select: { id: true, username: true, firstName: true, lastName: true }
    });

    if (follower) {
      // Emit real-time event
      realtimeEvents.newFollower(userId, {
        follower,
        followedAt: new Date()
      });

      // Create notification
      try {
        await notificationService.createFollowNotification(userId, follower);
      } catch (error) {
        console.error('Failed to create follow notification:', error);
      }
    }

    // Update followed user reputation
    try {
      await reputationService.updateFollowReputation(userId);
    } catch (error) {
      console.error('Failed to update follow reputation:', error);
    }

    return res.status(201).json({ success: true, message: 'User followed' });
  } catch (error) {
    // Handle duplicate follow
    return res.status(409).json({ error: 'Already following this user' });
  }
});

// Unfollow a user
router.delete('/:userId/follow', requireAuth, async (req, res) => {
  const { userId } = req.params;
  const followerId = req.user!.sub;

  await prisma.userFollow.deleteMany({
    where: {
      followerId,
      followingId: userId,
    },
  });

  // Update unfollowed user reputation
  try {
    await reputationService.updateUnfollowReputation(userId);
  } catch (error) {
    console.error('Failed to update unfollow reputation:', error);
  }

  return res.json({ success: true, message: 'User unfollowed' });
});

// Get user's followers
router.get('/:userId/followers', requireAuth, async (req, res) => {
  const { userId } = req.params;
  const { page = '1', limit = '20' } = req.query;
  const universityId = req.user!.universityId;

  // Verify user exists and is in same university
  const user = await prisma.user.findFirst({
    where: { id: userId, universityId },
  });

  if (!user) return res.status(404).json({ error: 'User not found' });

  const followers = await prisma.userFollow.findMany({
    where: { followingId: userId },
    skip: (parseInt(page as string) - 1) * parseInt(limit as string),
    take: parseInt(limit as string),
    include: {
      follower: {
        select: {
          id: true,
          username: true,
          firstName: true,
          lastName: true,
        }
      }
    },
    orderBy: { createdAt: 'desc' },
  });

  return res.json({
    items: followers.map(f => f.follower)
  });
});

// Get user's following
router.get('/:userId/following', requireAuth, async (req, res) => {
  const { userId } = req.params;
  const { page = '1', limit = '20' } = req.query;
  const universityId = req.user!.universityId;

  // Verify user exists and is in same university
  const user = await prisma.user.findFirst({
    where: { id: userId, universityId },
  });

  if (!user) return res.status(404).json({ error: 'User not found' });

  const following = await prisma.userFollow.findMany({
    where: { followerId: userId },
    skip: (parseInt(page as string) - 1) * parseInt(limit as string),
    take: parseInt(limit as string),
    include: {
      following: {
        select: {
          id: true,
          username: true,
          firstName: true,
          lastName: true,
        }
      }
    },
    orderBy: { createdAt: 'desc' },
  });

  return res.json({
    items: following.map(f => f.following)
  });
});

// Update user profile
router.patch('/profile', requireAuth, async (req, res) => {
  const userId = req.user!.sub;

  const parsed = UpdateProfileSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid profile data', details: parsed.error.issues });
  }

  try {
    const updatedUser = await prisma.user.update({
      where: { id: userId },
      data: {
        ...parsed.data,
        // Convert empty strings to null
        website: parsed.data.website === '' ? null : parsed.data.website,
        avatarUrl: parsed.data.avatarUrl === '' ? null : parsed.data.avatarUrl,
      },
      select: {
        id: true,
        username: true,
        firstName: true,
        lastName: true,
        bio: true,
        avatarUrl: true,
        location: true,
        website: true,
        isVerified: true,
        reputation: true,
        createdAt: true,
      }
    });

    return res.json(updatedUser);
  } catch (error) {
    console.error('Failed to update profile:', error);
    return res.status(500).json({ error: 'Failed to update profile' });
  }
});

export default router;