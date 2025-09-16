import { prisma } from '../lib/prisma';
import { notificationService } from './notifications';
import { reputationService } from './reputation';

export class ModerationService {
  // Check if user has moderation privileges in a subforum
  static async hasModerationAccess(userId: string, subforumId: string): Promise<boolean> {
    const membership = await prisma.subforumMember.findUnique({
      where: {
        subforumId_userId: {
          subforumId,
          userId
        }
      }
    });

    return membership?.role === 'MODERATOR' || membership?.role === 'ADMIN';
  }

  // Hide a post (moderator action)
  static async hidePost(postId: string, moderatorId: string, reason: string): Promise<void> {
    const post = await prisma.forumPost.findUnique({
      where: { id: postId },
      include: {
        author: { select: { id: true, username: true } },
        subforum: { select: { id: true, name: true } }
      }
    });

    if (!post) {
      throw new Error('Post not found');
    }

    // Check if moderator has access
    const hasAccess = await this.hasModerationAccess(moderatorId, post.subforumId);
    if (!hasAccess) {
      throw new Error('Insufficient permissions');
    }

    // Hide the post
    await prisma.forumPost.update({
      where: { id: postId },
      data: {
        isHidden: true,
        hideReason: reason,
        hiddenBy: moderatorId,
        hiddenAt: new Date()
      }
    });

    // Notify the post author
    try {
      const moderator = await prisma.user.findUnique({
        where: { id: moderatorId },
        select: { username: true }
      });

      if (moderator) {
        await notificationService.createModerationNotification(
          post.authorId,
          'POST_HIDDEN',
          {
            postId: post.id,
            postTitle: post.title,
            moderator: moderator.username,
            reason,
            subforum: post.subforum.name
          }
        );
      }
    } catch (error) {
      console.error('Failed to send moderation notification:', error);
    }

    // Update user reputation for hidden content
    try {
      await reputationService.updateContentHiddenReputation(post.authorId);
    } catch (error) {
      console.error('Failed to update reputation for hidden post:', error);
    }
  }

  // Unhide a post
  static async unhidePost(postId: string, moderatorId: string): Promise<void> {
    const post = await prisma.forumPost.findUnique({
      where: { id: postId },
      include: { subforum: { select: { id: true } } }
    });

    if (!post) {
      throw new Error('Post not found');
    }

    const hasAccess = await this.hasModerationAccess(moderatorId, post.subforumId);
    if (!hasAccess) {
      throw new Error('Insufficient permissions');
    }

    await prisma.forumPost.update({
      where: { id: postId },
      data: {
        isHidden: false,
        hideReason: null,
        hiddenBy: null,
        hiddenAt: null
      }
    });
  }

  // Hide a comment
  static async hideComment(commentId: string, moderatorId: string, reason: string): Promise<void> {
    const comment = await prisma.comment.findUnique({
      where: { id: commentId },
      include: {
        author: { select: { id: true, username: true } },
        post: {
          include: {
            subforum: { select: { id: true, name: true } }
          }
        }
      }
    });

    if (!comment) {
      throw new Error('Comment not found');
    }

    const hasAccess = await this.hasModerationAccess(moderatorId, comment.post.subforumId);
    if (!hasAccess) {
      throw new Error('Insufficient permissions');
    }

    await prisma.comment.update({
      where: { id: commentId },
      data: {
        isHidden: true,
        hideReason: reason,
        hiddenBy: moderatorId,
        hiddenAt: new Date()
      }
    });

    // Notify the comment author
    try {
      const moderator = await prisma.user.findUnique({
        where: { id: moderatorId },
        select: { username: true }
      });

      if (moderator) {
        await notificationService.createModerationNotification(
          comment.authorId,
          'COMMENT_HIDDEN',
          {
            commentId: comment.id,
            postTitle: comment.post.title,
            moderator: moderator.username,
            reason,
            subforum: comment.post.subforum.name
          }
        );
      }
    } catch (error) {
      console.error('Failed to send moderation notification:', error);
    }
  }

  // Unhide a comment
  static async unhideComment(commentId: string, moderatorId: string): Promise<void> {
    const comment = await prisma.comment.findUnique({
      where: { id: commentId },
      include: {
        post: {
          include: { subforum: { select: { id: true } } }
        }
      }
    });

    if (!comment) {
      throw new Error('Comment not found');
    }

    const hasAccess = await this.hasModerationAccess(moderatorId, comment.post.subforumId);
    if (!hasAccess) {
      throw new Error('Insufficient permissions');
    }

    await prisma.comment.update({
      where: { id: commentId },
      data: {
        isHidden: false,
        hideReason: null,
        hiddenBy: null,
        hiddenAt: null
      }
    });
  }

  // Pin a post (only moderators/admins)
  static async pinPost(postId: string, moderatorId: string): Promise<void> {
    const post = await prisma.forumPost.findUnique({
      where: { id: postId },
      include: { subforum: { select: { id: true } } }
    });

    if (!post) {
      throw new Error('Post not found');
    }

    const hasAccess = await this.hasModerationAccess(moderatorId, post.subforumId);
    if (!hasAccess) {
      throw new Error('Insufficient permissions');
    }

    await prisma.forumPost.update({
      where: { id: postId },
      data: { isPinned: true }
    });

    // Update post author reputation for pinned post
    try {
      await reputationService.updatePostPinnedReputation(postId);
    } catch (error) {
      console.error('Failed to update reputation for pinned post:', error);
    }
  }

  // Unpin a post
  static async unpinPost(postId: string, moderatorId: string): Promise<void> {
    const post = await prisma.forumPost.findUnique({
      where: { id: postId },
      include: { subforum: { select: { id: true } } }
    });

    if (!post) {
      throw new Error('Post not found');
    }

    const hasAccess = await this.hasModerationAccess(moderatorId, post.subforumId);
    if (!hasAccess) {
      throw new Error('Insufficient permissions');
    }

    await prisma.forumPost.update({
      where: { id: postId },
      data: { isPinned: false }
    });
  }

  // Get moderation log for a subforum
  static async getModerationLog(subforumId: string, moderatorId: string, page = 1, limit = 20) {
    const hasAccess = await this.hasModerationAccess(moderatorId, subforumId);
    if (!hasAccess) {
      throw new Error('Insufficient permissions');
    }

    const skip = (page - 1) * limit;

    // Get hidden posts
    const hiddenPosts = await prisma.forumPost.findMany({
      where: {
        subforumId,
        isHidden: true
      },
      select: {
        id: true,
        title: true,
        hideReason: true,
        hiddenBy: true,
        hiddenAt: true,
        author: { select: { username: true } }
      },
      orderBy: { hiddenAt: 'desc' },
      skip,
      take: Math.floor(limit / 2)
    });

    // Get hidden comments
    const hiddenComments = await prisma.comment.findMany({
      where: {
        post: { subforumId },
        isHidden: true
      },
      select: {
        id: true,
        content: true,
        hideReason: true,
        hiddenBy: true,
        hiddenAt: true,
        author: { select: { username: true } },
        post: { select: { title: true } }
      },
      orderBy: { hiddenAt: 'desc' },
      skip,
      take: Math.ceil(limit / 2)
    });

    return {
      hiddenPosts,
      hiddenComments,
      page,
      limit
    };
  }

  // Update user reputation (for moderators)
  static async updateUserReputation(
    targetUserId: string,
    change: number,
    moderatorId: string,
    subforumId: string,
    reason: string
  ): Promise<void> {
    const hasAccess = await this.hasModerationAccess(moderatorId, subforumId);
    if (!hasAccess) {
      throw new Error('Insufficient permissions');
    }

    await prisma.user.update({
      where: { id: targetUserId },
      data: {
        reputation: {
          increment: change
        }
      }
    });

    // Create a notification for reputation change
    try {
      const moderator = await prisma.user.findUnique({
        where: { id: moderatorId },
        select: { username: true }
      });

      if (moderator) {
        await notificationService.createModerationNotification(
          targetUserId,
          'REPUTATION_CHANGE',
          {
            change,
            moderator: moderator.username,
            reason
          }
        );
      }
    } catch (error) {
      console.error('Failed to send reputation notification:', error);
    }
  }
}

export const moderationService = ModerationService;