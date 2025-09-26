import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { requireAuth } from '../middleware/auth';
import { realtimeEvents } from '../services/socket';
import { notificationService } from '../services/notifications';
import { reputationService } from '../services/reputation';

const router = Router();

const CreatePostSchema = z.object({
  title: z.string().min(1).max(200),
  content: z.string().min(1),
  subforumId: z.string().uuid(),
  tags: z.array(z.string()).optional().default([]),
});

const CreateCommentSchema = z.object({
  content: z.string().min(1),
  parentId: z.string().uuid().optional(),
});

const VoteSchema = z.object({
  value: z.number().min(-1).max(1),
});

// Get all subforums
router.get('/', requireAuth, async (req, res) => {
  const universityId = req.user!.universityId;
  const subforums = await prisma.subforum.findMany({
    where: { universityId },
    orderBy: { name: 'asc' },
    select: {
      id: true,
      name: true,
      description: true,
      isOfficial: true,
      _count: { select: { posts: true } }
    },
  });
  return res.json({ items: subforums });
});

// Get posts across forums (optionally filtered)
router.get('/posts', requireAuth, async (req, res) => {
  const { page = '1', limit = '20', subforumId } = req.query;
  const universityId = req.user!.universityId;
  const userId = req.user!.sub;

  const skip = (parseInt(page as string, 10) - 1) * parseInt(limit as string, 10);
  const take = parseInt(limit as string, 10);

  const whereClause: any = {
    isHidden: false,
    subforum: { universityId }
  };

  if (subforumId && typeof subforumId === 'string') {
    whereClause.subforumId = subforumId;
  }

  const posts = await prisma.forumPost.findMany({
    where: whereClause,
    orderBy: [{ isPinned: 'desc' }, { createdAt: 'desc' }],
    skip,
    take,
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
        select: { id: true, name: true }
      },
      _count: {
        select: { comments: true }
      }
    }
  });

  const postIds = posts.map(post => post.id);

  let voteSums: Record<string, number> = {};
  let userVotes: Record<string, number> = {};

  if (postIds.length > 0) {
    const groupedVotes = await prisma.postVote.groupBy({
      by: ['postId'],
      where: { postId: { in: postIds } },
      _sum: { value: true }
    });

    voteSums = groupedVotes.reduce((acc, vote) => {
      acc[vote.postId] = vote._sum.value ?? 0;
      return acc;
    }, {} as Record<string, number>);

    const currentUserVotes = await prisma.postVote.findMany({
      where: { userId, postId: { in: postIds } }
    });

    userVotes = currentUserVotes.reduce((acc, vote) => {
      acc[vote.postId] = vote.value;
      return acc;
    }, {} as Record<string, number>);
  }

  const normalizedPosts = posts.map(post => ({
    ...post,
    score: voteSums[post.id] ?? 0,
    userVote: userVotes[post.id] ?? 0
  }));

  return res.json({
    items: normalizedPosts,
    page: parseInt(page as string, 10),
    limit: parseInt(limit as string, 10)
  });
});

// Get posts in a subforum
router.get('/:subforumId/posts', requireAuth, async (req, res) => {
  const { subforumId } = req.params;
  const { page = '1', limit = '10' } = req.query;
  const universityId = req.user!.universityId;

  // Verify subforum belongs to user's university
  const subforum = await prisma.subforum.findFirst({
    where: { id: subforumId, universityId },
  });
  if (!subforum) return res.status(404).json({ error: 'Subforum not found' });

  const posts = await prisma.forumPost.findMany({
    where: {
      subforumId,
      isHidden: false
    },
    orderBy: [{ isPinned: 'desc' }, { createdAt: 'desc' }],
    skip: (parseInt(page as string) - 1) * parseInt(limit as string),
    take: parseInt(limit as string),
    include: {
      author: {
        select: { id: true, username: true, firstName: true, lastName: true }
      },
      attachments: {
        select: {
          id: true,
          originalName: true,
          mimeType: true,
          size: true,
          type: true,
          url: true,
        }
      },
      _count: { select: { comments: true } }
    },
  });

  return res.json({ items: posts });
});

// Create a new post
router.post('/:subforumId/posts', requireAuth, async (req, res) => {
  const { subforumId } = req.params;
  const universityId = req.user!.universityId;

  const parsed = CreatePostSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid payload', details: parsed.error.issues });
  }

  // Verify subforum belongs to user's university
  const subforum = await prisma.subforum.findFirst({
    where: { id: subforumId, universityId },
  });
  if (!subforum) return res.status(404).json({ error: 'Subforum not found' });

  const post = await prisma.forumPost.create({
    data: {
      title: parsed.data.title,
      content: parsed.data.content,
      subforumId: parsed.data.subforumId,
      tags: parsed.data.tags,
      authorId: req.user!.sub,
    },
    include: {
      author: {
        select: { id: true, username: true, firstName: true, lastName: true }
      },
      subforum: {
        select: { id: true, name: true }
      },
      attachments: {
        select: {
          id: true,
          originalName: true,
          mimeType: true,
          size: true,
          type: true,
          url: true,
        }
      },
      _count: { select: { comments: true } }
    },
  });

  // Emit real-time event for new post
  realtimeEvents.newPost(subforumId, post);

  // Update author reputation
  try {
    await reputationService.updatePostCreationReputation(req.user!.sub);
  } catch (error) {
    console.error('Failed to update post creation reputation:', error);
  }

  return res.status(201).json({
    ...post,
    score: 0,
    userVote: 0
  });
});

// Get a specific post with comments
router.get('/:subforumId/posts/:postId', requireAuth, async (req, res) => {
  const { subforumId, postId } = req.params;
  const universityId = req.user!.universityId;

  // Verify subforum belongs to user's university
  const subforum = await prisma.subforum.findFirst({
    where: { id: subforumId, universityId },
  });
  if (!subforum) return res.status(404).json({ error: 'Subforum not found' });

  const post = await prisma.forumPost.findFirst({
    where: { id: postId, subforumId },
    include: {
      author: {
        select: { id: true, username: true, firstName: true, lastName: true }
      },
      comments: {
        where: {
          parentId: null,
          isHidden: false
        },
        orderBy: { votes: 'desc' },
        include: {
          author: {
            select: { id: true, username: true, firstName: true, lastName: true }
          },
          attachments: {
            select: {
              id: true,
              originalName: true,
              mimeType: true,
              size: true,
              type: true,
              url: true,
            }
          },
          replies: {
            where: { isHidden: false },
            orderBy: { createdAt: 'asc' },
            include: {
              author: {
                select: { id: true, username: true, firstName: true, lastName: true }
              },
              attachments: {
                select: {
                  id: true,
                  originalName: true,
                  mimeType: true,
                  size: true,
                  type: true,
                  url: true,
                }
              }
            }
          }
        }
      }
    },
  });

  if (!post) return res.status(404).json({ error: 'Post not found' });

  // Increment view count
  await prisma.forumPost.update({
    where: { id: postId },
    data: { viewCount: { increment: 1 } }
  });

  return res.json(post);
});

// Add comment to post
router.post('/:subforumId/posts/:postId/comments', requireAuth, async (req, res) => {
  const { subforumId, postId } = req.params;
  const universityId = req.user!.universityId;

  const parsed = CreateCommentSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid payload', details: parsed.error.issues });
  }

  // Verify post exists and belongs to user's university
  const post = await prisma.forumPost.findFirst({
    where: {
      id: postId,
      subforumId,
      subforum: { universityId }
    },
    include: {
      author: {
        select: { id: true, username: true, firstName: true, lastName: true }
      }
    }
  });
  if (!post) return res.status(404).json({ error: 'Post not found' });

  // If replying to a comment, get parent comment info
  let parentComment = null;
  if (parsed.data.parentId) {
    parentComment = await prisma.comment.findFirst({
      where: { id: parsed.data.parentId },
      include: {
        author: {
          select: { id: true, username: true, firstName: true, lastName: true }
        }
      }
    });
  }

  const comment = await prisma.comment.create({
    data: {
      content: parsed.data.content,
      authorId: req.user!.sub,
      postId,
      parentId: parsed.data.parentId,
    },
    include: {
      author: {
        select: { id: true, username: true, firstName: true, lastName: true }
      },
      attachments: {
        select: {
          id: true,
          originalName: true,
          mimeType: true,
          size: true,
          type: true,
          url: true,
        }
      }
    },
  });

  // Emit real-time event for new comment
  realtimeEvents.newComment(postId, comment);

  // Create notifications
  try {
    if (parentComment) {
      // Notify parent comment author about reply
      await notificationService.createCommentReplyNotification(
        parentComment.authorId,
        { id: req.user!.sub, username: comment.author.username, commentId: comment.id },
        parentComment,
        post
      );
    } else {
      // Notify post author about new comment
      await notificationService.createPostCommentNotification(
        post.authorId,
        { id: req.user!.sub, username: comment.author.username, commentId: comment.id },
        post
      );
    }
  } catch (error) {
    console.error('Failed to create notification:', error);
    // Don't fail the comment creation if notification fails
  }

  // Update author reputation
  try {
    await reputationService.updateCommentCreationReputation(req.user!.sub);
  } catch (error) {
    console.error('Failed to update comment creation reputation:', error);
  }

  return res.status(201).json(comment);
});

// Vote on a post
router.post('/:subforumId/posts/:postId/vote', requireAuth, async (req, res) => {
  const { subforumId, postId } = req.params;
  const universityId = req.user!.universityId;

  const parsed = VoteSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid payload', details: parsed.error.issues });
  }

  // Verify post exists and belongs to user's university
  const post = await prisma.forumPost.findFirst({
    where: {
      id: postId,
      subforumId,
      subforum: { universityId }
    },
    include: {
      author: {
        select: { id: true, username: true, firstName: true, lastName: true }
      }
    }
  });
  if (!post) return res.status(404).json({ error: 'Post not found' });

  // Get existing vote to calculate reputation change
  const existingVote = await prisma.postVote.findUnique({
    where: {
      userId_postId: { userId: req.user!.sub, postId }
    }
  });

  // Upsert vote
  if (parsed.data.value === 0) {
    // Remove vote
    await prisma.postVote.deleteMany({
      where: { userId: req.user!.sub, postId }
    });
  } else {
    await prisma.postVote.upsert({
      where: {
        userId_postId: { userId: req.user!.sub, postId }
      },
      update: { value: parsed.data.value },
      create: {
        userId: req.user!.sub,
        postId,
        value: parsed.data.value
      },
    });
  }

  // Update post author reputation
  try {
    await reputationService.updatePostAuthorReputation(
      postId,
      parsed.data.value,
      existingVote?.value
    );
  } catch (error) {
    console.error('Failed to update post vote reputation:', error);
  }

  // Recalculate vote count
  const voteSum = await prisma.postVote.aggregate({
    where: { postId },
    _sum: { value: true }
  });

  await prisma.forumPost.update({
    where: { id: postId },
    data: { votes: voteSum._sum.value || 0 }
  });

  const finalVoteCount = voteSum._sum.value || 0;

  // Emit real-time vote update
  realtimeEvents.newVote(postId, {
    postId,
    votes: finalVoteCount,
    type: 'post'
  });

  // Create notification for upvotes
  try {
    if (parsed.data.value > 0) {
      const currentUser = await prisma.user.findUnique({
        where: { id: req.user!.sub },
        select: { username: true }
      });

      if (currentUser) {
        await notificationService.createPostVoteNotification(
          post.authorId,
          { id: req.user!.sub, username: currentUser.username },
          post,
          parsed.data.value
        );
      }
    }
  } catch (error) {
    console.error('Failed to create vote notification:', error);
  }

  return res.json({ success: true, votes: finalVoteCount });
});

// Vote on a comment
router.post('/:subforumId/posts/:postId/comments/:commentId/vote', requireAuth, async (req, res) => {
  const { subforumId, postId, commentId } = req.params;
  const universityId = req.user!.universityId;

  const parsed = VoteSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid payload', details: parsed.error.issues });
  }

  // Verify comment exists and belongs to user's university
  const comment = await prisma.comment.findFirst({
    where: {
      id: commentId,
      postId,
      post: {
        subforumId,
        subforum: { universityId }
      }
    },
  });
  if (!comment) return res.status(404).json({ error: 'Comment not found' });

  // Get existing vote to calculate reputation change
  const existingVote = await prisma.commentVote.findUnique({
    where: {
      userId_commentId: { userId: req.user!.sub, commentId }
    }
  });

  // Upsert vote
  if (parsed.data.value === 0) {
    // Remove vote
    await prisma.commentVote.deleteMany({
      where: { userId: req.user!.sub, commentId }
    });
  } else {
    await prisma.commentVote.upsert({
      where: {
        userId_commentId: { userId: req.user!.sub, commentId }
      },
      update: { value: parsed.data.value },
      create: {
        userId: req.user!.sub,
        commentId,
        value: parsed.data.value
      },
    });
  }

  // Update comment author reputation
  try {
    await reputationService.updateCommentAuthorReputation(
      commentId,
      parsed.data.value,
      existingVote?.value
    );
  } catch (error) {
    console.error('Failed to update comment vote reputation:', error);
  }

  // Recalculate vote count
  const voteSum = await prisma.commentVote.aggregate({
    where: { commentId },
    _sum: { value: true }
  });

  await prisma.comment.update({
    where: { id: commentId },
    data: { votes: voteSum._sum.value || 0 }
  });

  return res.json({ success: true, votes: voteSum._sum.value || 0 });
});

export default router;
