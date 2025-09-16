import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { requireAuth } from '../middleware/auth';

const router = Router();

const AdvancedSearchSchema = z.object({
  query: z.string().min(1).optional(),
  type: z.enum(['posts', 'users', 'comments', 'all']).default('all'),
  subforum: z.string().uuid().optional(),
  author: z.string().uuid().optional(),
  dateFrom: z.string().datetime().optional(),
  dateTo: z.string().datetime().optional(),
  sortBy: z.enum(['relevance', 'date', 'votes', 'comments']).default('relevance'),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
  minVotes: z.number().int().min(0).optional(),
  maxVotes: z.number().int().min(0).optional(),
  hasAttachments: z.boolean().optional(),
  verified: z.boolean().optional(),
  page: z.string().default('1'),
  limit: z.string().default('20')
});

// Advanced search endpoint
router.post('/', requireAuth, async (req, res) => {
  const universityId = req.user!.universityId;

  const parsed = AdvancedSearchSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid search parameters', details: parsed.error.issues });
  }

  const {
    query,
    type,
    subforum,
    author,
    dateFrom,
    dateTo,
    sortBy,
    sortOrder,
    minVotes,
    maxVotes,
    hasAttachments,
    verified,
    page,
    limit
  } = parsed.data;

  const skip = (parseInt(page) - 1) * parseInt(limit);
  const take = parseInt(limit);

  try {
    let results: any = { posts: [], users: [], comments: [], total: 0 };

    // Search posts
    if (type === 'posts' || type === 'all') {
      const postWhere: any = {
        isHidden: false,
        author: { universityId }
      };

      if (query) {
        postWhere.OR = [
          { title: { contains: query, mode: 'insensitive' } },
          { content: { contains: query, mode: 'insensitive' } }
        ];
      }

      if (subforum) {
        postWhere.subforumId = subforum;
      }

      if (author) {
        postWhere.authorId = author;
      }

      if (dateFrom || dateTo) {
        postWhere.createdAt = {};
        if (dateFrom) postWhere.createdAt.gte = new Date(dateFrom);
        if (dateTo) postWhere.createdAt.lte = new Date(dateTo);
      }

      if (hasAttachments !== undefined) {
        if (hasAttachments) {
          postWhere.attachments = { some: {} };
        } else {
          postWhere.attachments = { none: {} };
        }
      }

      if (verified !== undefined) {
        postWhere.author.isVerified = verified;
      }

      let orderBy: any = {};
      switch (sortBy) {
        case 'date':
          orderBy = { createdAt: sortOrder };
          break;
        case 'votes':
          orderBy = { votes: sortOrder };
          break;
        case 'comments':
          orderBy = { comments: { _count: sortOrder } };
          break;
        default: // relevance
          orderBy = { createdAt: 'desc' };
      }

      const posts = await prisma.forumPost.findMany({
        where: postWhere,
        include: {
          author: {
            select: {
              id: true,
              username: true,
              firstName: true,
              lastName: true,
              avatarUrl: true,
              isVerified: true,
              reputation: true
            }
          },
          subforum: {
            select: { id: true, name: true }
          },
          _count: {
            select: { comments: true }
          }
        },
        orderBy,
        skip: type === 'posts' ? skip : 0,
        take: type === 'posts' ? take : Math.min(take, 10)
      });

      // Calculate vote scores
      const postsWithScore = await Promise.all(
        posts.map(async (post) => {
          const voteSum = await prisma.postVote.aggregate({
            where: { postId: post.id },
            _sum: { value: true }
          });

          const score = voteSum._sum.value || 0;

          // Filter by vote range if specified
          if (minVotes !== undefined && score < minVotes) return null;
          if (maxVotes !== undefined && score > maxVotes) return null;

          return {
            ...post,
            score,
            type: 'post' as const
          };
        })
      );

      results.posts = postsWithScore.filter(Boolean);
    }

    // Search users
    if (type === 'users' || type === 'all') {
      const userWhere: any = {
        universityId
      };

      if (query) {
        userWhere.OR = [
          { username: { contains: query, mode: 'insensitive' } },
          { firstName: { contains: query, mode: 'insensitive' } },
          { lastName: { contains: query, mode: 'insensitive' } }
        ];
      }

      if (verified !== undefined) {
        userWhere.isVerified = verified;
      }

      const users = await prisma.user.findMany({
        where: userWhere,
        select: {
          id: true,
          username: true,
          firstName: true,
          lastName: true,
          bio: true,
          avatarUrl: true,
          isVerified: true,
          reputation: true,
          createdAt: true,
          _count: {
            select: {
              posts: true,
              comments: true,
              followers: true,
              following: true
            }
          }
        },
        orderBy: sortBy === 'date' ? { createdAt: sortOrder } : { reputation: 'desc' },
        skip: type === 'users' ? skip : 0,
        take: type === 'users' ? take : Math.min(take, 10)
      });

      results.users = users.map(user => ({ ...user, type: 'user' as const }));
    }

    // Search comments
    if (type === 'comments' || type === 'all') {
      const commentWhere: any = {
        isHidden: false,
        author: { universityId }
      };

      if (query) {
        commentWhere.content = { contains: query, mode: 'insensitive' };
      }

      if (author) {
        commentWhere.authorId = author;
      }

      if (dateFrom || dateTo) {
        commentWhere.createdAt = {};
        if (dateFrom) commentWhere.createdAt.gte = new Date(dateFrom);
        if (dateTo) commentWhere.createdAt.lte = new Date(dateTo);
      }

      if (verified !== undefined) {
        commentWhere.author.isVerified = verified;
      }

      const comments = await prisma.comment.findMany({
        where: commentWhere,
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
          post: {
            select: {
              id: true,
              title: true,
              subforum: {
                select: { id: true, name: true }
              }
            }
          },
          _count: {
            select: { replies: true }
          }
        },
        orderBy: { createdAt: sortOrder },
        skip: type === 'comments' ? skip : 0,
        take: type === 'comments' ? take : Math.min(take, 10)
      });

      results.comments = comments.map(comment => ({ ...comment, type: 'comment' as const }));
    }

    // Calculate total for pagination
    if (type === 'all') {
      results.total = results.posts.length + results.users.length + results.comments.length;

      // Combine and sort all results for 'all' type
      const allResults = [...results.posts, ...results.users, ...results.comments];

      if (sortBy === 'date') {
        allResults.sort((a, b) => {
          const dateA = new Date(a.createdAt).getTime();
          const dateB = new Date(b.createdAt).getTime();
          return sortOrder === 'desc' ? dateB - dateA : dateA - dateB;
        });
      }

      results.combined = allResults.slice(skip, skip + take);
    } else {
      const key = type as keyof typeof results;
      results.total = results[key].length;
    }

    return res.json({
      results,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total: results.total
      },
      filters: {
        query,
        type,
        subforum,
        author,
        dateFrom,
        dateTo,
        sortBy,
        sortOrder,
        minVotes,
        maxVotes,
        hasAttachments,
        verified
      }
    });

  } catch (error) {
    console.error('Advanced search failed:', error);
    return res.status(500).json({ error: 'Search failed' });
  }
});

// Get search suggestions
router.get('/suggestions', requireAuth, async (req, res) => {
  const { q } = req.query;
  const universityId = req.user!.universityId;

  if (!q || typeof q !== 'string' || q.length < 2) {
    return res.json({ suggestions: [] });
  }

  try {
    const [users, subforums, popularTerms] = await Promise.all([
      // User suggestions
      prisma.user.findMany({
        where: {
          universityId,
          OR: [
            { username: { contains: q, mode: 'insensitive' } },
            { firstName: { contains: q, mode: 'insensitive' } },
            { lastName: { contains: q, mode: 'insensitive' } }
          ]
        },
        select: {
          id: true,
          username: true,
          firstName: true,
          lastName: true,
          avatarUrl: true,
          isVerified: true
        },
        take: 5
      }),

      // Subforum suggestions
      prisma.subforum.findMany({
        where: {
          universityId,
          OR: [
            { name: { contains: q, mode: 'insensitive' } },
            { description: { contains: q, mode: 'insensitive' } }
          ]
        },
        select: {
          id: true,
          name: true,
          description: true
        },
        take: 5
      }),

      // Popular search terms from recent posts
      prisma.forumPost.findMany({
        where: {
          author: { universityId },
          isHidden: false,
          OR: [
            { title: { contains: q, mode: 'insensitive' } },
            { content: { contains: q, mode: 'insensitive' } }
          ]
        },
        select: {
          title: true
        },
        orderBy: { createdAt: 'desc' },
        take: 10
      })
    ]);

    const suggestions = {
      users: users.map(user => ({
        type: 'user',
        id: user.id,
        text: user.username,
        subtitle: `${user.firstName} ${user.lastName}`,
        avatar: user.avatarUrl,
        verified: user.isVerified
      })),
      subforums: subforums.map(subforum => ({
        type: 'subforum',
        id: subforum.id,
        text: subforum.name,
        subtitle: subforum.description
      })),
      terms: popularTerms.map(post => ({
        type: 'term',
        text: post.title
      })).slice(0, 5)
    };

    return res.json({ suggestions });

  } catch (error) {
    console.error('Failed to get search suggestions:', error);
    return res.status(500).json({ error: 'Failed to get suggestions' });
  }
});

// Save search query for analytics
router.post('/analytics', requireAuth, async (req, res) => {
  const { query, type, resultCount } = req.body;
  const userId = req.user!.sub;

  try {
    // This could be expanded to store search analytics
    // For now, just acknowledge the request
    return res.json({ success: true });
  } catch (error) {
    console.error('Failed to save search analytics:', error);
    return res.status(500).json({ error: 'Failed to save analytics' });
  }
});

export default router;