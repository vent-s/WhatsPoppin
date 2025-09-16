import { Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../middleware/auth';
import { moderationService } from '../services/moderation';

const router = Router();

const HideContentSchema = z.object({
  reason: z.string().min(1).max(500),
});

const ReputationSchema = z.object({
  change: z.number().min(-50).max(50),
  reason: z.string().min(1).max(200),
});

// Hide a post
router.post('/posts/:postId/hide', requireAuth, async (req, res) => {
  const { postId } = req.params;
  const moderatorId = req.user!.sub;

  const parsed = HideContentSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid request', details: parsed.error.issues });
  }

  try {
    await moderationService.hidePost(postId, moderatorId, parsed.data.reason);
    return res.json({ success: true, message: 'Post hidden successfully' });
  } catch (error: any) {
    return res.status(403).json({ error: error.message });
  }
});

// Unhide a post
router.post('/posts/:postId/unhide', requireAuth, async (req, res) => {
  const { postId } = req.params;
  const moderatorId = req.user!.sub;

  try {
    await moderationService.unhidePost(postId, moderatorId);
    return res.json({ success: true, message: 'Post unhidden successfully' });
  } catch (error: any) {
    return res.status(403).json({ error: error.message });
  }
});

// Pin a post
router.post('/posts/:postId/pin', requireAuth, async (req, res) => {
  const { postId } = req.params;
  const moderatorId = req.user!.sub;

  try {
    await moderationService.pinPost(postId, moderatorId);
    return res.json({ success: true, message: 'Post pinned successfully' });
  } catch (error: any) {
    return res.status(403).json({ error: error.message });
  }
});

// Unpin a post
router.post('/posts/:postId/unpin', requireAuth, async (req, res) => {
  const { postId } = req.params;
  const moderatorId = req.user!.sub;

  try {
    await moderationService.unpinPost(postId, moderatorId);
    return res.json({ success: true, message: 'Post unpinned successfully' });
  } catch (error: any) {
    return res.status(403).json({ error: error.message });
  }
});

// Hide a comment
router.post('/comments/:commentId/hide', requireAuth, async (req, res) => {
  const { commentId } = req.params;
  const moderatorId = req.user!.sub;

  const parsed = HideContentSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid request', details: parsed.error.issues });
  }

  try {
    await moderationService.hideComment(commentId, moderatorId, parsed.data.reason);
    return res.json({ success: true, message: 'Comment hidden successfully' });
  } catch (error: any) {
    return res.status(403).json({ error: error.message });
  }
});

// Unhide a comment
router.post('/comments/:commentId/unhide', requireAuth, async (req, res) => {
  const { commentId } = req.params;
  const moderatorId = req.user!.sub;

  try {
    await moderationService.unhideComment(commentId, moderatorId);
    return res.json({ success: true, message: 'Comment unhidden successfully' });
  } catch (error: any) {
    return res.status(403).json({ error: error.message });
  }
});

// Update user reputation
router.post('/users/:userId/reputation', requireAuth, async (req, res) => {
  const { userId } = req.params;
  const { subforumId } = req.query;
  const moderatorId = req.user!.sub;

  if (!subforumId || typeof subforumId !== 'string') {
    return res.status(400).json({ error: 'subforumId is required' });
  }

  const parsed = ReputationSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid request', details: parsed.error.issues });
  }

  try {
    await moderationService.updateUserReputation(
      userId,
      parsed.data.change,
      moderatorId,
      subforumId,
      parsed.data.reason
    );
    return res.json({ success: true, message: 'User reputation updated successfully' });
  } catch (error: any) {
    return res.status(403).json({ error: error.message });
  }
});

// Get moderation log for a subforum
router.get('/subforums/:subforumId/log', requireAuth, async (req, res) => {
  const { subforumId } = req.params;
  const { page = '1', limit = '20' } = req.query;
  const moderatorId = req.user!.sub;

  try {
    const log = await moderationService.getModerationLog(
      subforumId,
      moderatorId,
      parseInt(page as string),
      parseInt(limit as string)
    );
    return res.json(log);
  } catch (error: any) {
    return res.status(403).json({ error: error.message });
  }
});

export default router;