import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { requireAuth } from '../middleware/auth';

const router = Router();

const AnalyticsDateRangeSchema = z.object({
  startDate: z.string().datetime().optional(),
  endDate: z.string().datetime().optional(),
  period: z.enum(['7d', '30d', '90d', '1y', 'all']).default('30d')
});

// Get user analytics overview
router.get('/overview', requireAuth, async (req, res) => {
  const userId = req.user!.sub;

  const parsed = AnalyticsDateRangeSchema.safeParse(req.query);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid date range', details: parsed.error.issues });
  }

  const { startDate, endDate, period } = parsed.data;

  try {
    // Calculate date range
    let dateFilter: any = {};
    if (startDate && endDate) {
      dateFilter = {
        gte: new Date(startDate),
        lte: new Date(endDate)
      };
    } else {
      const now = new Date();
      let daysBack: number | null = 30;

      switch (period) {
        case '7d': daysBack = 7; break;
        case '30d': daysBack = 30; break;
        case '90d': daysBack = 90; break;
        case '1y': daysBack = 365; break;
        case 'all': daysBack = null; break;
      }

      if (daysBack) {
        const startDate = new Date(now);
        startDate.setDate(startDate.getDate() - daysBack);
        dateFilter = { gte: startDate };
      }
    }

    const whereClause = Object.keys(dateFilter).length > 0 ? { createdAt: dateFilter } : {};

    // Get comprehensive analytics
    const [
      totalPosts,
      totalComments,
      totalVotesReceived,
      followerData,
      postViews,
      topPosts,
      recentActivity,
      engagementByDay,
      subforumActivity
    ] = await Promise.all([
      // Total posts in period
      prisma.forumPost.count({
        where: {
          authorId: userId,
          isHidden: false,
          ...whereClause
        }
      }),

      // Total comments in period
      prisma.comment.count({
        where: {
          authorId: userId,
          isHidden: false,
          ...whereClause
        }
      }),

      // Total votes received on posts and comments
      Promise.all([
        prisma.postVote.aggregate({
          where: {
            post: { authorId: userId },
            ...whereClause
          },
          _sum: { value: true },
          _count: { value: true }
        }),
        prisma.commentVote.aggregate({
          where: {
            comment: { authorId: userId },
            ...whereClause
          },
          _sum: { value: true },
          _count: { value: true }
        })
      ]).then(([postVotes, commentVotes]) => ({
        totalScore: (postVotes._sum.value || 0) + (commentVotes._sum.value || 0),
        totalVotes: (postVotes._count.value || 0) + (commentVotes._count.value || 0)
      })),

      // Follower/Following counts
      Promise.all([
        prisma.userFollow.count({ where: { followingId: userId } }),
        prisma.userFollow.count({ where: { followerId: userId } })
      ]).then(([followers, following]) => ({ followers, following })),

      // Post views (if we had view tracking - placeholder)
      0,

      // Top performing posts
      prisma.$queryRaw`
        SELECT
          p.id,
          p.title,
          p."createdAt",
          COALESCE(SUM(pv.value), 0) as score,
          COUNT(DISTINCT c.id) as "commentCount"
        FROM "ForumPost" p
        LEFT JOIN "PostVote" pv ON p.id = pv."postId"
        LEFT JOIN "Comment" c ON p.id = c."postId" AND c."isHidden" = false
        WHERE p."authorId" = ${userId}
          AND p."isHidden" = false
          ${Object.keys(dateFilter).length > 0 ? `AND p."createdAt" >= ${dateFilter.gte?.toISOString() || new Date(0).toISOString()}` : ''}
        GROUP BY p.id, p.title, p."createdAt"
        ORDER BY score DESC, "commentCount" DESC
        LIMIT 5
      `,

      // Recent activity timeline
      prisma.$queryRaw`
        SELECT
          'post' as type,
          p.id,
          p.title as content,
          p."createdAt",
          s.name as subforum
        FROM "ForumPost" p
        INNER JOIN "Subforum" s ON p."subforumId" = s.id
        WHERE p."authorId" = ${userId} AND p."isHidden" = false

        UNION ALL

        SELECT
          'comment' as type,
          c.id,
          SUBSTRING(c.content, 1, 100) as content,
          c."createdAt",
          s.name as subforum
        FROM "Comment" c
        INNER JOIN "ForumPost" p ON c."postId" = p.id
        INNER JOIN "Subforum" s ON p."subforumId" = s.id
        WHERE c."authorId" = ${userId} AND c."isHidden" = false

        ORDER BY "createdAt" DESC
        LIMIT 10
      `,

      // Engagement by day (last 30 days)
      period !== 'all' ? prisma.$queryRaw`
        WITH RECURSIVE date_series AS (
          SELECT CURRENT_DATE - INTERVAL '${Math.min(parseInt(period.replace(/\D/g, '')), 30)} days' AS date
          UNION ALL
          SELECT date + INTERVAL '1 day'
          FROM date_series
          WHERE date < CURRENT_DATE
        )
        SELECT
          ds.date::date,
          COALESCE(posts.count, 0) as posts,
          COALESCE(comments.count, 0) as comments,
          COALESCE(votes.score, 0) as votes_received
        FROM date_series ds
        LEFT JOIN (
          SELECT DATE(p."createdAt") as date, COUNT(*) as count
          FROM "ForumPost" p
          WHERE p."authorId" = ${userId} AND p."isHidden" = false
          GROUP BY DATE(p."createdAt")
        ) posts ON ds.date = posts.date
        LEFT JOIN (
          SELECT DATE(c."createdAt") as date, COUNT(*) as count
          FROM "Comment" c
          WHERE c."authorId" = ${userId} AND c."isHidden" = false
          GROUP BY DATE(c."createdAt")
        ) comments ON ds.date = comments.date
        LEFT JOIN (
          SELECT DATE(pv."createdAt") as date, SUM(pv.value) as score
          FROM "PostVote" pv
          INNER JOIN "ForumPost" p ON pv."postId" = p.id
          WHERE p."authorId" = ${userId}
          GROUP BY DATE(pv."createdAt")
        ) votes ON ds.date = votes.date
        ORDER BY ds.date
      ` : [],

      // Subforum activity breakdown
      prisma.$queryRaw`
        SELECT
          s.id,
          s.name,
          COUNT(DISTINCT p.id) as "postCount",
          COUNT(DISTINCT c.id) as "commentCount",
          COALESCE(SUM(pv.value), 0) as "totalScore"
        FROM "Subforum" s
        LEFT JOIN "ForumPost" p ON s.id = p."subforumId"
          AND p."authorId" = ${userId}
          AND p."isHidden" = false
          ${Object.keys(dateFilter).length > 0 ? `AND p."createdAt" >= '${dateFilter.gte?.toISOString() || new Date(0).toISOString()}'` : ''}
        LEFT JOIN "Comment" c ON p.id = c."postId"
          AND c."authorId" = ${userId}
          AND c."isHidden" = false
        LEFT JOIN "PostVote" pv ON p.id = pv."postId"
        WHERE s."universityId" = (
          SELECT "universityId" FROM "User" WHERE id = ${userId}
        )
        GROUP BY s.id, s.name
        HAVING COUNT(DISTINCT p.id) > 0 OR COUNT(DISTINCT c.id) > 0
        ORDER BY "totalScore" DESC, "postCount" DESC
        LIMIT 10
      `
    ]);

    const analytics = {
      overview: {
        totalPosts,
        totalComments,
        totalVotesReceived: totalVotesReceived.totalScore,
        totalVoteCount: totalVotesReceived.totalVotes,
        totalFollowers: followerData.followers,
        totalFollowing: followerData.following,
        totalViews: postViews // Placeholder
      },
      topPosts: topPosts as any[],
      recentActivity: recentActivity as any[],
      engagementByDay: engagementByDay as any[],
      subforumActivity: subforumActivity as any[],
      period,
      dateRange: Object.keys(dateFilter).length > 0 ? dateFilter : null
    };

    return res.json(analytics);

  } catch (error) {
    console.error('Failed to get analytics:', error);
    return res.status(500).json({ error: 'Failed to get analytics' });
  }
});

// Get post performance analytics
router.get('/posts/:postId', requireAuth, async (req, res) => {
  const { postId } = req.params;
  const userId = req.user!.sub;

  try {
    // Verify user owns the post
    const post = await prisma.forumPost.findFirst({
      where: {
        id: postId,
        authorId: userId
      },
      include: {
        subforum: {
          select: { id: true, name: true }
        }
      }
    });

    if (!post) {
      return res.status(404).json({ error: 'Post not found' });
    }

    // Get detailed post analytics
    const [
      voteBreakdown,
      commentStats,
      engagementTimeline,
      topComments
    ] = await Promise.all([
      // Vote breakdown
      prisma.postVote.groupBy({
        by: ['value'],
        where: { postId },
        _count: { value: true }
      }),

      // Comment statistics
      prisma.comment.aggregate({
        where: {
          postId,
          isHidden: false
        },
        _count: { id: true },
        _min: { createdAt: true },
        _max: { createdAt: true }
      }),

      // Engagement timeline (votes and comments over time)
      prisma.$queryRaw`
        SELECT
          DATE(created_at) as date,
          'vote' as type,
          COUNT(*) as count
        FROM (
          SELECT pv."createdAt" as created_at FROM "PostVote" pv WHERE pv."postId" = ${postId}
          UNION ALL
          SELECT c."createdAt" as created_at FROM "Comment" c WHERE c."postId" = ${postId} AND c."isHidden" = false
        ) combined
        GROUP BY DATE(created_at), type
        ORDER BY date
      `,

      // Top comments by score
      prisma.$queryRaw`
        SELECT
          c.id,
          c.content,
          c."createdAt",
          u.username,
          COALESCE(SUM(cv.value), 0) as score
        FROM "Comment" c
        INNER JOIN "User" u ON c."authorId" = u.id
        LEFT JOIN "CommentVote" cv ON c.id = cv."commentId"
        WHERE c."postId" = ${postId} AND c."isHidden" = false
        GROUP BY c.id, c.content, c."createdAt", u.username
        ORDER BY score DESC, c."createdAt" DESC
        LIMIT 5
      `
    ]);

    const voteStats = voteBreakdown.reduce((acc, vote) => {
      if (vote.value > 0) acc.upvotes += vote._count.value;
      else if (vote.value < 0) acc.downvotes += vote._count.value;
      return acc;
    }, { upvotes: 0, downvotes: 0 });

    const analytics = {
      post: {
        id: post.id,
        title: post.title,
        createdAt: post.createdAt,
        subforum: post.subforum
      },
      votes: {
        ...voteStats,
        total: voteStats.upvotes + voteStats.downvotes,
        score: voteStats.upvotes - voteStats.downvotes
      },
      comments: {
        total: commentStats._count.id || 0,
        firstCommentAt: commentStats._min.createdAt,
        lastCommentAt: commentStats._max.createdAt
      },
      engagementTimeline: engagementTimeline as any[],
      topComments: topComments as any[]
    };

    return res.json(analytics);

  } catch (error) {
    console.error('Failed to get post analytics:', error);
    return res.status(500).json({ error: 'Failed to get post analytics' });
  }
});

// Get reputation history
router.get('/reputation', requireAuth, async (req, res) => {
  const userId = req.user!.sub;

  try {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { reputation: true }
    });

    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    // Get reputation-affecting activities
    const [postVotes, commentVotes, follows] = await Promise.all([
      prisma.$queryRaw`
        SELECT
          pv."createdAt",
          pv.value,
          'post_vote' as type,
          p.title as context
        FROM "PostVote" pv
        INNER JOIN "ForumPost" p ON pv."postId" = p.id
        WHERE p."authorId" = ${userId}
        ORDER BY pv."createdAt" DESC
        LIMIT 50
      `,

      prisma.$queryRaw`
        SELECT
          cv."createdAt",
          cv.value,
          'comment_vote' as type,
          SUBSTRING(c.content, 1, 50) as context
        FROM "CommentVote" cv
        INNER JOIN "Comment" c ON cv."commentId" = c.id
        WHERE c."authorId" = ${userId}
        ORDER BY cv."createdAt" DESC
        LIMIT 50
      `,

      prisma.$queryRaw`
        SELECT
          uf."createdAt",
          1 as value,
          'follow' as type,
          u.username as context
        FROM "UserFollow" uf
        INNER JOIN "User" u ON uf."followerId" = u.id
        WHERE uf."followingId" = ${userId}
        ORDER BY uf."createdAt" DESC
        LIMIT 20
      `
    ]);

    // Combine and sort all reputation events
    const allEvents = [...(postVotes as any[]), ...(commentVotes as any[]), ...(follows as any[])]
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, 50);

    return res.json({
      currentReputation: user.reputation,
      recentEvents: allEvents
    });

  } catch (error) {
    console.error('Failed to get reputation history:', error);
    return res.status(500).json({ error: 'Failed to get reputation history' });
  }
});

// Get comparative analytics (user vs community average)
router.get('/comparison', requireAuth, async (req, res) => {
  const userId = req.user!.sub;
  const universityId = req.user!.universityId;

  try {
    const [userStats, communityStats] = await Promise.all([
      // User stats
      prisma.$queryRaw`
        SELECT
          COUNT(DISTINCT p.id) as "postCount",
          COUNT(DISTINCT c.id) as "commentCount",
          COALESCE(AVG(post_scores.score), 0) as "avgPostScore",
          COALESCE(AVG(comment_scores.score), 0) as "avgCommentScore"
        FROM "User" u
        LEFT JOIN "ForumPost" p ON u.id = p."authorId" AND p."isHidden" = false
        LEFT JOIN "Comment" c ON u.id = c."authorId" AND c."isHidden" = false
        LEFT JOIN (
          SELECT p.id, COALESCE(SUM(pv.value), 0) as score
          FROM "ForumPost" p
          LEFT JOIN "PostVote" pv ON p.id = pv."postId"
          WHERE p."authorId" = ${userId}
          GROUP BY p.id
        ) post_scores ON post_scores.id = p.id
        LEFT JOIN (
          SELECT c.id, COALESCE(SUM(cv.value), 0) as score
          FROM "Comment" c
          LEFT JOIN "CommentVote" cv ON c.id = cv."commentId"
          WHERE c."authorId" = ${userId}
          GROUP BY c.id
        ) comment_scores ON comment_scores.id = c.id
        WHERE u.id = ${userId}
      `,

      // Community stats
      prisma.$queryRaw`
        SELECT
          AVG(user_posts.post_count) as "avgPostCount",
          AVG(user_comments.comment_count) as "avgCommentCount",
          AVG(user_post_scores.avg_score) as "avgPostScore",
          AVG(user_comment_scores.avg_score) as "avgCommentScore"
        FROM "User" u
        LEFT JOIN (
          SELECT p."authorId", COUNT(*) as post_count
          FROM "ForumPost" p
          WHERE p."isHidden" = false
          GROUP BY p."authorId"
        ) user_posts ON u.id = user_posts."authorId"
        LEFT JOIN (
          SELECT c."authorId", COUNT(*) as comment_count
          FROM "Comment" c
          WHERE c."isHidden" = false
          GROUP BY c."authorId"
        ) user_comments ON u.id = user_comments."authorId"
        LEFT JOIN (
          SELECT p."authorId", AVG(COALESCE(pv_sum.score, 0)) as avg_score
          FROM "ForumPost" p
          LEFT JOIN (
            SELECT pv."postId", SUM(pv.value) as score
            FROM "PostVote" pv
            GROUP BY pv."postId"
          ) pv_sum ON p.id = pv_sum."postId"
          WHERE p."isHidden" = false
          GROUP BY p."authorId"
        ) user_post_scores ON u.id = user_post_scores."authorId"
        LEFT JOIN (
          SELECT c."authorId", AVG(COALESCE(cv_sum.score, 0)) as avg_score
          FROM "Comment" c
          LEFT JOIN (
            SELECT cv."commentId", SUM(cv.value) as score
            FROM "CommentVote" cv
            GROUP BY cv."commentId"
          ) cv_sum ON c.id = cv_sum."commentId"
          WHERE c."isHidden" = false
          GROUP BY c."authorId"
        ) user_comment_scores ON u.id = user_comment_scores."authorId"
        WHERE u."universityId" = ${universityId}
      `
    ]);

    const userStatsData = (userStats as any[])[0];
    const communityStatsData = (communityStats as any[])[0];

    const comparison = {
      user: {
        postCount: parseInt(userStatsData.postCount || 0),
        commentCount: parseInt(userStatsData.commentCount || 0),
        avgPostScore: parseFloat(userStatsData.avgPostScore || 0),
        avgCommentScore: parseFloat(userStatsData.avgCommentScore || 0)
      },
      community: {
        avgPostCount: parseFloat(communityStatsData.avgPostCount || 0),
        avgCommentCount: parseFloat(communityStatsData.avgCommentCount || 0),
        avgPostScore: parseFloat(communityStatsData.avgPostScore || 0),
        avgCommentScore: parseFloat(communityStatsData.avgCommentScore || 0)
      }
    };

    return res.json(comparison);

  } catch (error) {
    console.error('Failed to get comparison analytics:', error);
    return res.status(500).json({ error: 'Failed to get comparison analytics' });
  }
});

export default router;