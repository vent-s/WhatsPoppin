import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { requireAuth } from '../middleware/auth';

const router = Router();

const CreateDraftSchema = z.object({
  title: z.string().min(1).max(300),
  content: z.string().min(1).max(10000),
  subforumId: z.string().uuid(),
  scheduledFor: z.string().datetime().optional(),
  attachmentIds: z.array(z.string().uuid()).optional()
});

const UpdateDraftSchema = z.object({
  title: z.string().min(1).max(300).optional(),
  content: z.string().min(1).max(10000).optional(),
  subforumId: z.string().uuid().optional(),
  scheduledFor: z.string().datetime().optional(),
  attachmentIds: z.array(z.string().uuid()).optional()
});

// Create or update draft
router.post('/', requireAuth, async (req, res) => {
  const authorId = req.user!.sub;
  const universityId = req.user!.universityId;

  const parsed = CreateDraftSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid draft data', details: parsed.error.issues });
  }

  const { title, content, subforumId, scheduledFor, attachmentIds } = parsed.data;

  try {
    // Verify subforum exists and user has access
    const subforum = await prisma.subforum.findFirst({
      where: { id: subforumId, universityId }
    });

    if (!subforum) {
      return res.status(404).json({ error: 'Subforum not found' });
    }

    // Verify attachments belong to user if provided
    if (attachmentIds && attachmentIds.length > 0) {
      const attachments = await prisma.attachment.findMany({
        where: {
          id: { in: attachmentIds },
          uploaderId: authorId
        }
      });

      if (attachments.length !== attachmentIds.length) {
        return res.status(400).json({ error: 'Some attachments not found or not owned by user' });
      }
    }

    // Validate scheduled time is in the future
    if (scheduledFor) {
      const scheduledDate = new Date(scheduledFor);
      if (scheduledDate <= new Date()) {
        return res.status(400).json({ error: 'Scheduled time must be in the future' });
      }

      // Don't allow scheduling more than 1 year in advance
      const oneYearFromNow = new Date();
      oneYearFromNow.setFullYear(oneYearFromNow.getFullYear() + 1);
      if (scheduledDate > oneYearFromNow) {
        return res.status(400).json({ error: 'Cannot schedule more than 1 year in advance' });
      }
    }

    const draft = await prisma.draft.create({
      data: {
        title,
        content,
        authorId,
        subforumId,
        scheduledFor: scheduledFor ? new Date(scheduledFor) : null,
        attachmentIds: attachmentIds || []
      },
      include: {
        author: {
          select: {
            id: true,
            username: true,
            firstName: true,
            lastName: true
          }
        },
        subforum: {
          select: {
            id: true,
            name: true
          }
        }
      }
    });

    return res.status(201).json(draft);

  } catch (error) {
    console.error('Failed to create draft:', error);
    return res.status(500).json({ error: 'Failed to create draft' });
  }
});

// Get user's drafts
router.get('/', requireAuth, async (req, res) => {
  const authorId = req.user!.sub;
  const { page = '1', limit = '20', status = 'all' } = req.query;

  try {
    const where: any = { authorId };

    if (status === 'scheduled') {
      where.scheduledFor = { not: null };
      where.publishedAt = null;
    } else if (status === 'unscheduled') {
      where.scheduledFor = null;
      where.publishedAt = null;
    } else if (status === 'published') {
      where.publishedAt = { not: null };
    }

    const drafts = await prisma.draft.findMany({
      where,
      include: {
        author: {
          select: {
            id: true,
            username: true,
            firstName: true,
            lastName: true
          }
        },
        subforum: {
          select: {
            id: true,
            name: true
          }
        }
      },
      orderBy: { updatedAt: 'desc' },
      skip: (parseInt(page as string) - 1) * parseInt(limit as string),
      take: parseInt(limit as string)
    });

    const total = await prisma.draft.count({ where });

    return res.json({
      drafts,
      pagination: {
        page: parseInt(page as string),
        limit: parseInt(limit as string),
        total
      }
    });

  } catch (error) {
    console.error('Failed to get drafts:', error);
    return res.status(500).json({ error: 'Failed to get drafts' });
  }
});

// Get specific draft
router.get('/:draftId', requireAuth, async (req, res) => {
  const { draftId } = req.params;
  const authorId = req.user!.sub;

  try {
    const draft = await prisma.draft.findFirst({
      where: {
        id: draftId,
        authorId
      },
      include: {
        author: {
          select: {
            id: true,
            username: true,
            firstName: true,
            lastName: true
          }
        },
        subforum: {
          select: {
            id: true,
            name: true
          }
        }
      }
    });

    if (!draft) {
      return res.status(404).json({ error: 'Draft not found' });
    }

    return res.json(draft);

  } catch (error) {
    console.error('Failed to get draft:', error);
    return res.status(500).json({ error: 'Failed to get draft' });
  }
});

// Update draft
router.patch('/:draftId', requireAuth, async (req, res) => {
  const { draftId } = req.params;
  const authorId = req.user!.sub;
  const universityId = req.user!.universityId;

  const parsed = UpdateDraftSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid draft data', details: parsed.error.issues });
  }

  try {
    // Verify draft exists and belongs to user
    const existingDraft = await prisma.draft.findFirst({
      where: {
        id: draftId,
        authorId
      }
    });

    if (!existingDraft) {
      return res.status(404).json({ error: 'Draft not found' });
    }

    // If draft is already published, don't allow updates
    if (existingDraft.publishedAt) {
      return res.status(400).json({ error: 'Cannot update published draft' });
    }

    const updateData: any = {};

    // Validate and add fields that are being updated
    if (parsed.data.title !== undefined) updateData.title = parsed.data.title;
    if (parsed.data.content !== undefined) updateData.content = parsed.data.content;
    if (parsed.data.attachmentIds !== undefined) updateData.attachmentIds = parsed.data.attachmentIds;

    if (parsed.data.subforumId !== undefined) {
      const subforum = await prisma.subforum.findFirst({
        where: { id: parsed.data.subforumId, universityId }
      });

      if (!subforum) {
        return res.status(404).json({ error: 'Subforum not found' });
      }

      updateData.subforumId = parsed.data.subforumId;
    }

    if (parsed.data.scheduledFor !== undefined) {
      if (parsed.data.scheduledFor) {
        const scheduledDate = new Date(parsed.data.scheduledFor);
        if (scheduledDate <= new Date()) {
          return res.status(400).json({ error: 'Scheduled time must be in the future' });
        }
        updateData.scheduledFor = scheduledDate;
      } else {
        updateData.scheduledFor = null;
      }
    }

    const updatedDraft = await prisma.draft.update({
      where: { id: draftId },
      data: updateData,
      include: {
        author: {
          select: {
            id: true,
            username: true,
            firstName: true,
            lastName: true
          }
        },
        subforum: {
          select: {
            id: true,
            name: true
          }
        }
      }
    });

    return res.json(updatedDraft);

  } catch (error) {
    console.error('Failed to update draft:', error);
    return res.status(500).json({ error: 'Failed to update draft' });
  }
});

// Publish draft immediately
router.post('/:draftId/publish', requireAuth, async (req, res) => {
  const { draftId } = req.params;
  const authorId = req.user!.sub;

  try {
    const draft = await prisma.draft.findFirst({
      where: {
        id: draftId,
        authorId,
        publishedAt: null
      }
    });

    if (!draft) {
      return res.status(404).json({ error: 'Draft not found or already published' });
    }

    // Create the actual post
    const post = await prisma.forumPost.create({
      data: {
        title: draft.title,
        content: draft.content,
        authorId: draft.authorId,
        subforumId: draft.subforumId
      },
      include: {
        author: {
          select: {
            id: true,
            username: true,
            firstName: true,
            lastName: true,
            avatarUrl: true,
            isVerified: true
          }
        },
        subforum: {
          select: {
            id: true,
            name: true
          }
        }
      }
    });

    // Update attachments to reference the new post
    if (draft.attachmentIds && draft.attachmentIds.length > 0) {
      await prisma.attachment.updateMany({
        where: {
          id: { in: draft.attachmentIds },
          uploaderId: authorId
        },
        data: {
          postId: post.id
        }
      });
    }

    // Mark draft as published
    await prisma.draft.update({
      where: { id: draftId },
      data: {
        publishedAt: new Date(),
        publishedPostId: post.id
      }
    });

    return res.status(201).json(post);

  } catch (error) {
    console.error('Failed to publish draft:', error);
    return res.status(500).json({ error: 'Failed to publish draft' });
  }
});

// Delete draft
router.delete('/:draftId', requireAuth, async (req, res) => {
  const { draftId } = req.params;
  const authorId = req.user!.sub;

  try {
    const draft = await prisma.draft.findFirst({
      where: {
        id: draftId,
        authorId
      }
    });

    if (!draft) {
      return res.status(404).json({ error: 'Draft not found' });
    }

    await prisma.draft.delete({
      where: { id: draftId }
    });

    return res.json({ success: true, message: 'Draft deleted' });

  } catch (error) {
    console.error('Failed to delete draft:', error);
    return res.status(500).json({ error: 'Failed to delete draft' });
  }
});

// Get scheduled posts ready to publish (internal endpoint for cron job)
router.get('/system/ready-to-publish', async (req, res) => {
  try {
    const readyDrafts = await prisma.draft.findMany({
      where: {
        scheduledFor: {
          lte: new Date()
        },
        publishedAt: null
      },
      include: {
        author: true,
        subforum: true
      }
    });

    return res.json({ drafts: readyDrafts });

  } catch (error) {
    console.error('Failed to get ready drafts:', error);
    return res.status(500).json({ error: 'Failed to get ready drafts' });
  }
});

export default router;