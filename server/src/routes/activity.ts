import { Router } from 'express';
import { prisma } from '../lib/prisma';
import { requireAuth } from '../middleware/auth';

const router = Router();

// Get user's activity feed (posts from followed users + their own posts)
router.get('/feed', requireAuth, async (req, res) => {
  const userId = req.user!.sub;
  const { page = '1', limit = '20' } = req.query;

  try {
    // Get IDs of users that the current user follows + their own ID
    const followedUsers = await prisma.userFollow.findMany({
      where: { followerId: userId },
      select: { followingId: true }
    });

    const followedUserIds = followedUsers.map(f => f.followingId);
    const userIds = [...followedUserIds, userId]; // Include own posts

    // Get posts from followed users and own posts
    const posts = await prisma.forumPost.findMany({
      where: {
        authorId: { in: userIds },
        isHidden: false
      },
      orderBy: { createdAt: 'desc' },
      skip: (parseInt(page as string) - 1) * parseInt(limit as string),
      take: parseInt(limit as string),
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
          select: {
            id: true,
            name: true
          }
        },
        _count: {
          select: {
            comments: true
          }
        }
      }
    });

    // Calculate vote scores for each post
    const postsWithScore = await Promise.all(
      posts.map(async (post) => {
        const voteSum = await prisma.postVote.aggregate({
          where: { postId: post.id },
          _sum: { value: true }
        });

        return {
          ...post,
          score: voteSum._sum.value || 0,
          userVote: 0,
          votes: undefined // Remove the votes array from response
        };
      })
    );

    return res.json({
      posts: postsWithScore,
      page: parseInt(page as string),
      limit: parseInt(limit as string)
    });
  } catch (error) {
    console.error('Failed to get activity feed:', error);
    return res.status(500).json({ error: 'Failed to get activity feed' });
  }
});

// Get user's personal activity (their posts, comments, votes)
router.get('/user/:userId', requireAuth, async (req, res) => {
  const { userId } = req.params;
  const { page = '1', limit = '20', type = 'all' } = req.query;
  const currentUserId = req.user!.sub;
  const universityId = req.user!.universityId;

  try {
    // Verify user exists and is in same university
    const user = await prisma.user.findFirst({
      where: { id: userId, universityId },
      select: { id: true, username: true, firstName: true, lastName: true }
    });

    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    const activities: any[] = [];
    const skip = (parseInt(page as string) - 1) * parseInt(limit as string);
    const take = parseInt(limit as string);

    if (type === 'all' || type === 'posts') {
      // Get user's posts
      const posts = await prisma.forumPost.findMany({
        where: {
          authorId: userId,
          isHidden: false
        },
        orderBy: { createdAt: 'desc' },
        skip: type === 'posts' ? skip : 0,
        take: type === 'posts' ? take : take / 3,
        include: {
          subforum: {
            select: { id: true, name: true }
          },
          _count: {
            select: { comments: true }
          }
        }
      });

      posts.forEach(post => {
        activities.push({
          id: `post-${post.id}`,
          type: 'post',
          createdAt: post.createdAt,
          data: {
            post: {
              id: post.id,
              title: post.title,
              content: post.content.slice(0, 150) + (post.content.length > 150 ? '...' : ''),
              subforum: post.subforum,
              commentCount: post._count.comments,
              voteCount: 0 // Will be calculated separately if needed
            }
          }
        });
      });
    }

    if (type === 'all' || type === 'comments') {
      // Get user's comments
      const comments = await prisma.comment.findMany({
        where: {
          authorId: userId,
          isHidden: false
        },
        orderBy: { createdAt: 'desc' },
        skip: type === 'comments' ? skip : 0,
        take: type === 'comments' ? take : take / 3,
        include: {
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
        }
      });

      comments.forEach(comment => {
        activities.push({
          id: `comment-${comment.id}`,
          type: 'comment',
          createdAt: comment.createdAt,
          data: {
            comment: {
              id: comment.id,
              content: comment.content.slice(0, 100) + (comment.content.length > 100 ? '...' : ''),
              post: comment.post,
              voteCount: 0,
              replyCount: comment._count.replies
            }
          }
        });
      });
    }

    if (type === 'all' || type === 'votes') {
      // Get user's votes (only show upvotes for privacy)
      const votes = await prisma.postVote.findMany({
        where: {
          userId,
          value: { gt: 0 } // Only positive votes
        },
        orderBy: { createdAt: 'desc' },
        skip: type === 'votes' ? skip : 0,
        take: type === 'votes' ? take : take / 3,
        include: {
          post: {
            select: {
              id: true,
              title: true,
              authorId: true,
              author: {
                select: { username: true }
              },
              subforum: {
                select: { id: true, name: true }
              }
            }
          }
        }
      });

      votes.forEach(vote => {
        activities.push({
          id: `vote-${vote.id}`,
          type: 'vote',
          createdAt: vote.createdAt,
          data: {
            vote: {
              value: vote.value,
              post: vote.post
            }
          }
        });
      });
    }

    // Sort activities by date and limit
    activities.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    const limitedActivities = activities.slice(skip, skip + take);

    return res.json({
      user,
      activities: limitedActivities,
      page: parseInt(page as string),
      limit: parseInt(limit as string),
      type
    });
  } catch (error) {
    console.error('Failed to get user activity:', error);
    return res.status(500).json({ error: 'Failed to get user activity' });
  }
});

// Get trending posts (high activity in last 24 hours)
router.get('/trending', requireAuth, async (req, res) => {
  const { page = '1', limit = '20', timeframe = '24h' } = req.query;
  const universityId = req.user!.universityId;
  const userId = req.user!.sub;

  try {
    let timeFilter = new Date();
    switch (timeframe) {
      case '1h':
        timeFilter.setHours(timeFilter.getHours() - 1);
        break;
      case '6h':
        timeFilter.setHours(timeFilter.getHours() - 6);
        break;
      case '24h':
        timeFilter.setDate(timeFilter.getDate() - 1);
        break;
      case '7d':
        timeFilter.setDate(timeFilter.getDate() - 7);
        break;
      default:
        timeFilter.setDate(timeFilter.getDate() - 1);
    }

    // Get posts with high activity (comments + votes) in the timeframe
    const trendingPosts = await prisma.$queryRaw`
      SELECT
        p.id,
        p.title,
        p.content,
        p."createdAt",
        p."authorId",
        a.username as "authorUsername",
        a."firstName" as "authorFirstName",
        a."lastName" as "authorLastName",
        a."avatarUrl" as "authorAvatarUrl",
        a."isVerified" as "authorIsVerified",
        a.reputation as "authorReputation",
        s.id as "subforumId",
        s.name as "subforumName",
        s."displayName" as "subforumDisplayName",
        (
          COALESCE(
            (SELECT COUNT(*) FROM "Comment" c WHERE c."postId" = p.id AND c."createdAt" >= ${timeFilter}), 0
          ) +
          COALESCE(
            (SELECT COUNT(*) FROM "PostVote" pv WHERE pv."postId" = p.id AND pv."createdAt" >= ${timeFilter}), 0
          ) * 2
        ) as activity_score,
        COALESCE((SELECT SUM(pv.value) FROM "PostVote" pv WHERE pv."postId" = p.id), 0) as vote_score,
        (SELECT COUNT(*) FROM "Comment" c WHERE c."postId" = p.id) as comment_count,
        COALESCE((SELECT pv.value FROM "PostVote" pv WHERE pv."postId" = p.id AND pv."userId" = ${userId}), 0) as user_vote
      FROM "Post" p
      INNER JOIN "User" a ON p."authorId" = a.id
      INNER JOIN "Subforum" s ON p."subforumId" = s.id
      WHERE p."isHidden" = false
        AND a."universityId" = ${universityId}
        AND p."createdAt" >= ${timeFilter}
      ORDER BY activity_score DESC, vote_score DESC, p."createdAt" DESC
      LIMIT ${parseInt(limit as string)}
      OFFSET ${(parseInt(page as string) - 1) * parseInt(limit as string)}
    `;

    // Format the response
    const formattedPosts = (trendingPosts as any[]).map(post => ({
      id: post.id,
      title: post.title,
      content: post.content,
      createdAt: post.createdAt,
      score: parseInt(post.vote_score),
      userVote: parseInt(post.user_vote),
      activityScore: parseInt(post.activity_score),
      author: {
        id: post.authorId,
        username: post.authorUsername,
        firstName: post.authorFirstName,
        lastName: post.authorLastName,
        avatarUrl: post.authorAvatarUrl,
        isVerified: post.authorIsVerified,
        reputation: post.authorReputation
      },
      subforum: {
        id: post.subforumId,
        name: post.subforumName,
        displayName: post.subforumDisplayName
      },
      _count: {
        comments: parseInt(post.comment_count)
      }
    }));

    return res.json({
      posts: formattedPosts,
      page: parseInt(page as string),
      limit: parseInt(limit as string),
      timeframe
    });
  } catch (error) {
    console.error('Failed to get trending posts:', error);
    return res.status(500).json({ error: 'Failed to get trending posts' });
  }
});

// Get recent activity summary for dashboard
router.get('/summary', requireAuth, async (req, res) => {
  const userId = req.user!.sub;
  const universityId = req.user!.universityId;

  try {
    // Get counts for the last 24 hours
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);

    const [
      newFollowers,
      newMessages,
      friendRequests,
      postVotes,
      commentVotes,
      newComments
    ] = await Promise.all([
      // New followers in last 24h
      prisma.userFollow.count({
        where: {
          followingId: userId,
          createdAt: { gte: yesterday }
        }
      }),

      // New unread messages
      prisma.privateMessage.count({
        where: {
          receiverId: userId,
          isRead: false
        }
      }),

      // Pending friend requests
      prisma.friendRequest.count({
        where: {
          receiverId: userId,
          status: 'PENDING'
        }
      }),

      // Votes on user's posts in last 24h
      prisma.postVote.count({
        where: {
          post: { authorId: userId },
          createdAt: { gte: yesterday },
          value: { gt: 0 }
        }
      }),

      // Votes on user's comments in last 24h
      prisma.commentVote.count({
        where: {
          comment: { authorId: userId },
          createdAt: { gte: yesterday },
          value: { gt: 0 }
        }
      }),

      // Comments on user's posts in last 24h
      prisma.comment.count({
        where: {
          post: { authorId: userId },
          createdAt: { gte: yesterday },
          authorId: { not: userId } // Don't count own comments
        }
      })
    ]);

    return res.json({
      summary: {
        newFollowers,
        newMessages,
        friendRequests,
        postVotes,
        commentVotes,
        newComments,
        totalEngagement: postVotes + commentVotes + newComments
      },
      period: '24h'
    });
  } catch (error) {
    console.error('Failed to get activity summary:', error);
    return res.status(500).json({ error: 'Failed to get activity summary' });
  }
});

export default router;