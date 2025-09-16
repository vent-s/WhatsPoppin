import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { requireAuth } from '../middleware/auth';

const router = Router();

const SearchSchema = z.object({
  q: z.string().min(1).max(200),
  type: z.enum(['all', 'posts', 'users']).optional().default('all'),
  page: z.string().optional().default('1'),
  limit: z.string().optional().default('10'),
});

// Global search endpoint
router.get('/', requireAuth, async (req, res) => {
  const parsed = SearchSchema.safeParse(req.query);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid search parameters', details: parsed.error.issues });
  }

  const { q, type, page, limit } = parsed.data;
  const universityId = req.user!.universityId;
  const pageNum = parseInt(page);
  const limitNum = parseInt(limit);
  const skip = (pageNum - 1) * limitNum;

  try {
    const results: any = {
      query: q,
      type,
      page: pageNum,
      limit: limitNum,
    };

    // Search posts
    if (type === 'all' || type === 'posts') {
      const posts = await prisma.forumPost.findMany({
        where: {
          subforum: { universityId },
          OR: [
            { title: { contains: q, mode: 'insensitive' } },
            { content: { contains: q, mode: 'insensitive' } },
            { tags: { hasSome: [q] } }
          ]
        },
        orderBy: [
          { isPinned: 'desc' },
          { votes: 'desc' },
          { createdAt: 'desc' }
        ],
        skip: type === 'posts' ? skip : 0,
        take: type === 'posts' ? limitNum : Math.min(limitNum, 5),
        include: {
          author: {
            select: { id: true, username: true, firstName: true, lastName: true }
          },
          subforum: {
            select: { id: true, name: true }
          },
          _count: { select: { comments: true } }
        }
      });

      results.posts = {
        items: posts,
        total: type === 'posts' ? await prisma.forumPost.count({
          where: {
            subforum: { universityId },
            OR: [
              { title: { contains: q, mode: 'insensitive' } },
              { content: { contains: q, mode: 'insensitive' } },
              { tags: { hasSome: [q] } }
            ]
          }
        }) : posts.length
      };
    }

    // Search users
    if (type === 'all' || type === 'users') {
      const users = await prisma.user.findMany({
        where: {
          universityId,
          OR: [
            { username: { contains: q, mode: 'insensitive' } },
            { firstName: { contains: q, mode: 'insensitive' } },
            { lastName: { contains: q, mode: 'insensitive' } }
          ]
        },
        orderBy: [
          { createdAt: 'desc' }
        ],
        skip: type === 'users' ? skip : 0,
        take: type === 'users' ? limitNum : Math.min(limitNum, 5),
        select: {
          id: true,
          username: true,
          firstName: true,
          lastName: true,
          createdAt: true,
          _count: {
            select: {
              posts: true,
              comments: true,
              followers: true,
              following: true
            }
          }
        }
      });

      results.users = {
        items: users,
        total: type === 'users' ? await prisma.user.count({
          where: {
            universityId,
            OR: [
              { username: { contains: q, mode: 'insensitive' } },
              { firstName: { contains: q, mode: 'insensitive' } },
              { lastName: { contains: q, mode: 'insensitive' } }
            ]
          }
        }) : users.length
      };
    }

    return res.json(results);
  } catch (error) {
    console.error('Search error:', error);
    return res.status(500).json({ error: 'Search failed' });
  }
});

// Search within a specific subforum
router.get('/subforum/:subforumId', requireAuth, async (req, res) => {
  const { subforumId } = req.params;
  const parsed = SearchSchema.safeParse(req.query);

  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid search parameters', details: parsed.error.issues });
  }

  const { q, page, limit } = parsed.data;
  const universityId = req.user!.universityId;
  const pageNum = parseInt(page);
  const limitNum = parseInt(limit);
  const skip = (pageNum - 1) * limitNum;

  try {
    // Verify subforum exists and belongs to user's university
    const subforum = await prisma.subforum.findFirst({
      where: { id: subforumId, universityId }
    });

    if (!subforum) {
      return res.status(404).json({ error: 'Subforum not found' });
    }

    const posts = await prisma.forumPost.findMany({
      where: {
        subforumId,
        OR: [
          { title: { contains: q, mode: 'insensitive' } },
          { content: { contains: q, mode: 'insensitive' } },
          { tags: { hasSome: [q] } }
        ]
      },
      orderBy: [
        { isPinned: 'desc' },
        { votes: 'desc' },
        { createdAt: 'desc' }
      ],
      skip,
      take: limitNum,
      include: {
        author: {
          select: { id: true, username: true, firstName: true, lastName: true }
        },
        _count: { select: { comments: true } }
      }
    });

    const total = await prisma.forumPost.count({
      where: {
        subforumId,
        OR: [
          { title: { contains: q, mode: 'insensitive' } },
          { content: { contains: q, mode: 'insensitive' } },
          { tags: { hasSome: [q] } }
        ]
      }
    });

    return res.json({
      query: q,
      subforum: { id: subforum.id, name: subforum.name },
      posts: {
        items: posts,
        total,
        page: pageNum,
        limit: limitNum
      }
    });
  } catch (error) {
    console.error('Subforum search error:', error);
    return res.status(500).json({ error: 'Search failed' });
  }
});

// Get search suggestions/autocomplete
router.get('/suggestions', requireAuth, async (req, res) => {
  const { q } = req.query;

  if (!q || typeof q !== 'string' || q.length < 2) {
    return res.json({ suggestions: [] });
  }

  const universityId = req.user!.universityId;

  try {
    // Get popular tags that match the query
    const tags = await prisma.forumPost.findMany({
      where: {
        subforum: { universityId },
        tags: { hasSome: [q] }
      },
      select: { tags: true },
      take: 10
    });

    // Extract and deduplicate matching tags
    const matchingTags = Array.from(new Set(
      tags.flatMap(post => post.tags)
        .filter(tag => tag.toLowerCase().includes(q.toLowerCase()))
    )).slice(0, 5);

    // Get matching usernames
    const users = await prisma.user.findMany({
      where: {
        universityId,
        username: { contains: q, mode: 'insensitive' }
      },
      select: { username: true },
      take: 5,
      orderBy: { createdAt: 'desc' }
    });

    // Get matching subforum names
    const subforums = await prisma.subforum.findMany({
      where: {
        universityId,
        name: { contains: q, mode: 'insensitive' }
      },
      select: { name: true },
      take: 3,
      orderBy: { createdAt: 'desc' }
    });

    return res.json({
      suggestions: {
        tags: matchingTags,
        users: users.map(u => u.username),
        subforums: subforums.map(s => s.name)
      }
    });
  } catch (error) {
    console.error('Suggestions error:', error);
    return res.json({ suggestions: [] });
  }
});

export default router;