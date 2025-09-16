import { prisma } from '../lib/prisma';

export class ReputationService {
  // Reputation values for different actions
  static readonly REPUTATION_VALUES = {
    POST_UPVOTE: 5,
    POST_DOWNVOTE: -2,
    COMMENT_UPVOTE: 2,
    COMMENT_DOWNVOTE: -1,
    POST_CREATED: 1,
    COMMENT_CREATED: 1,
    RECEIVED_FOLLOW: 3,
    POST_PINNED: 10,
    CONTENT_HIDDEN: -10,
  };

  // Update reputation when a post is voted on
  static async updatePostAuthorReputation(postId: string, voteValue: number, previousVote?: number): Promise<void> {
    const post = await prisma.forumPost.findUnique({
      where: { id: postId },
      select: { authorId: true }
    });

    if (!post) return;

    let reputationChange = 0;

    // Calculate reputation change based on vote
    if (voteValue > 0) {
      reputationChange += this.REPUTATION_VALUES.POST_UPVOTE;
    } else if (voteValue < 0) {
      reputationChange += this.REPUTATION_VALUES.POST_DOWNVOTE;
    }

    // Remove previous vote reputation if it existed
    if (previousVote !== undefined) {
      if (previousVote > 0) {
        reputationChange -= this.REPUTATION_VALUES.POST_UPVOTE;
      } else if (previousVote < 0) {
        reputationChange -= this.REPUTATION_VALUES.POST_DOWNVOTE;
      }
    }

    if (reputationChange !== 0) {
      await this.updateUserReputation(post.authorId, reputationChange);
    }
  }

  // Update reputation when a comment is voted on
  static async updateCommentAuthorReputation(commentId: string, voteValue: number, previousVote?: number): Promise<void> {
    const comment = await prisma.comment.findUnique({
      where: { id: commentId },
      select: { authorId: true }
    });

    if (!comment) return;

    let reputationChange = 0;

    if (voteValue > 0) {
      reputationChange += this.REPUTATION_VALUES.COMMENT_UPVOTE;
    } else if (voteValue < 0) {
      reputationChange += this.REPUTATION_VALUES.COMMENT_DOWNVOTE;
    }

    if (previousVote !== undefined) {
      if (previousVote > 0) {
        reputationChange -= this.REPUTATION_VALUES.COMMENT_UPVOTE;
      } else if (previousVote < 0) {
        reputationChange -= this.REPUTATION_VALUES.COMMENT_DOWNVOTE;
      }
    }

    if (reputationChange !== 0) {
      await this.updateUserReputation(comment.authorId, reputationChange);
    }
  }

  // Update reputation when a post is created
  static async updatePostCreationReputation(authorId: string): Promise<void> {
    await this.updateUserReputation(authorId, this.REPUTATION_VALUES.POST_CREATED);
  }

  // Update reputation when a comment is created
  static async updateCommentCreationReputation(authorId: string): Promise<void> {
    await this.updateUserReputation(authorId, this.REPUTATION_VALUES.COMMENT_CREATED);
  }

  // Update reputation when user receives a follow
  static async updateFollowReputation(followedUserId: string): Promise<void> {
    await this.updateUserReputation(followedUserId, this.REPUTATION_VALUES.RECEIVED_FOLLOW);
  }

  // Update reputation when user loses a follow
  static async updateUnfollowReputation(unfollowedUserId: string): Promise<void> {
    await this.updateUserReputation(unfollowedUserId, -this.REPUTATION_VALUES.RECEIVED_FOLLOW);
  }

  // Update reputation when a post is pinned
  static async updatePostPinnedReputation(postId: string): Promise<void> {
    const post = await prisma.forumPost.findUnique({
      where: { id: postId },
      select: { authorId: true }
    });

    if (post) {
      await this.updateUserReputation(post.authorId, this.REPUTATION_VALUES.POST_PINNED);
    }
  }

  // Update reputation when content is hidden (penalty)
  static async updateContentHiddenReputation(authorId: string): Promise<void> {
    await this.updateUserReputation(authorId, this.REPUTATION_VALUES.CONTENT_HIDDEN);
  }

  // Core method to update user reputation
  private static async updateUserReputation(userId: string, change: number): Promise<void> {
    try {
      await prisma.user.update({
        where: { id: userId },
        data: {
          reputation: {
            increment: change
          }
        }
      });
    } catch (error) {
      console.error('Failed to update user reputation:', error);
    }
  }

  // Get user reputation ranking within their university
  static async getUserReputationRank(userId: string): Promise<{ rank: number; total: number; reputation: number }> {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { reputation: true, universityId: true }
    });

    if (!user) {
      throw new Error('User not found');
    }

    // Count users with higher reputation in the same university
    const higherReputationCount = await prisma.user.count({
      where: {
        universityId: user.universityId,
        reputation: {
          gt: user.reputation
        }
      }
    });

    // Total users in university
    const totalUsers = await prisma.user.count({
      where: { universityId: user.universityId }
    });

    return {
      rank: higherReputationCount + 1,
      total: totalUsers,
      reputation: user.reputation
    };
  }

  // Get top users by reputation in a university
  static async getTopUsers(universityId: string, limit = 10) {
    return prisma.user.findMany({
      where: { universityId },
      orderBy: { reputation: 'desc' },
      take: limit,
      select: {
        id: true,
        username: true,
        firstName: true,
        lastName: true,
        reputation: true,
        _count: {
          select: {
            posts: true,
            comments: true,
            followers: true
          }
        }
      }
    });
  }

  // Calculate and update reputation based on existing data (for migration/recalculation)
  static async recalculateUserReputation(userId: string): Promise<void> {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      include: {
        posts: {
          select: { votes: true, isPinned: true, isHidden: true }
        },
        comments: {
          select: { votes: true, isHidden: true }
        },
        _count: {
          select: {
            posts: true,
            comments: true,
            followers: true
          }
        }
      }
    });

    if (!user) return;

    let totalReputation = 0;

    // Post creation reputation
    totalReputation += user._count.posts * this.REPUTATION_VALUES.POST_CREATED;

    // Comment creation reputation
    totalReputation += user._count.comments * this.REPUTATION_VALUES.COMMENT_CREATED;

    // Follow reputation
    totalReputation += user._count.followers * this.REPUTATION_VALUES.RECEIVED_FOLLOW;

    // Post votes reputation
    for (const post of user.posts) {
      if (post.isHidden) {
        totalReputation += this.REPUTATION_VALUES.CONTENT_HIDDEN;
      }
      if (post.isPinned) {
        totalReputation += this.REPUTATION_VALUES.POST_PINNED;
      }
      // Approximate reputation from votes (assuming each vote is worth the base amount)
      totalReputation += post.votes * (this.REPUTATION_VALUES.POST_UPVOTE / 2);
    }

    // Comment votes reputation
    for (const comment of user.comments) {
      if (comment.isHidden) {
        totalReputation += this.REPUTATION_VALUES.CONTENT_HIDDEN;
      }
      totalReputation += comment.votes * (this.REPUTATION_VALUES.COMMENT_UPVOTE / 2);
    }

    // Update user reputation
    await prisma.user.update({
      where: { id: userId },
      data: { reputation: Math.max(0, totalReputation) } // Ensure reputation doesn't go below 0
    });
  }
}

export const reputationService = ReputationService;