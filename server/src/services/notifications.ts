import { prisma } from '../lib/prisma';
import { realtimeEvents } from './socket';

export interface CreateNotificationData {
  userId: string;
  type: 'POST_COMMENT' | 'COMMENT_REPLY' | 'POST_VOTE' | 'COMMENT_VOTE' | 'USER_FOLLOW' | 'MENTION' | 'POST_PIN' | 'PRIVATE_MESSAGE' | 'FRIEND_REQUEST' | 'MODERATION';
  title: string;
  message: string;
  data?: Record<string, any>;
}

export const notificationService = {
  // Create and emit a notification
  async create(notificationData: CreateNotificationData) {
    try {
      const notification = await prisma.notification.create({
        data: notificationData,
        include: {
          user: {
            select: { id: true, username: true, firstName: true, lastName: true }
          }
        }
      });

      // Emit real-time notification
      realtimeEvents.newNotification(notificationData.userId, notification);

      return notification;
    } catch (error) {
      console.error('Failed to create notification:', error);
      throw error;
    }
  },

  // Create notification when someone comments on a post
  async createPostCommentNotification(postAuthorId: string, commenterData: any, postData: any) {
    if (postAuthorId === commenterData.id) return; // Don't notify self

    return this.create({
      userId: postAuthorId,
      type: 'POST_COMMENT',
      title: 'New comment on your post',
      message: `${commenterData.username} commented on your post "${postData.title}"`,
      data: {
        postId: postData.id,
        commentId: commenterData.commentId,
        commenterUsername: commenterData.username,
        postTitle: postData.title
      }
    });
  },

  // Create notification when someone replies to a comment
  async createCommentReplyNotification(commentAuthorId: string, replierData: any, commentData: any, postData: any) {
    if (commentAuthorId === replierData.id) return; // Don't notify self

    return this.create({
      userId: commentAuthorId,
      type: 'COMMENT_REPLY',
      title: 'New reply to your comment',
      message: `${replierData.username} replied to your comment on "${postData.title}"`,
      data: {
        postId: postData.id,
        commentId: commentData.id,
        replyId: replierData.commentId,
        replierUsername: replierData.username,
        postTitle: postData.title
      }
    });
  },

  // Create notification when someone votes on a post
  async createPostVoteNotification(postAuthorId: string, voterData: any, postData: any, voteValue: number) {
    if (postAuthorId === voterData.id) return; // Don't notify self
    if (voteValue <= 0) return; // Only notify for upvotes

    return this.create({
      userId: postAuthorId,
      type: 'POST_VOTE',
      title: 'Your post was upvoted',
      message: `${voterData.username} upvoted your post "${postData.title}"`,
      data: {
        postId: postData.id,
        voterUsername: voterData.username,
        postTitle: postData.title,
        voteValue
      }
    });
  },

  // Create notification when someone follows a user
  async createFollowNotification(followedUserId: string, followerData: any) {
    return this.create({
      userId: followedUserId,
      type: 'USER_FOLLOW',
      title: 'New follower',
      message: `${followerData.username} started following you`,
      data: {
        followerId: followerData.id,
        followerUsername: followerData.username
      }
    });
  },

  // Get user's notifications with pagination
  async getUserNotifications(userId: string, page = 1, limit = 20) {
    const notifications = await prisma.notification.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
    });

    const unreadCount = await prisma.notification.count({
      where: { userId, isRead: false }
    });

    return { notifications, unreadCount };
  },

  // Mark notifications as read
  async markAsRead(userId: string, notificationIds: string[]) {
    return prisma.notification.updateMany({
      where: {
        id: { in: notificationIds },
        userId,
        isRead: false
      },
      data: { isRead: true }
    });
  },

  // Mark all notifications as read
  async markAllAsRead(userId: string) {
    return prisma.notification.updateMany({
      where: { userId, isRead: false },
      data: { isRead: true }
    });
  },

  // Delete old read notifications (cleanup)
  async cleanupOldNotifications(daysOld = 30) {
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - daysOld);

    return prisma.notification.deleteMany({
      where: {
        isRead: true,
        createdAt: { lt: cutoffDate }
      }
    });
  },

  // Create moderation notification
  async createModerationNotification(
    userId: string,
    type: 'POST_HIDDEN' | 'COMMENT_HIDDEN' | 'REPUTATION_CHANGE',
    data: any
  ) {
    let message = '';

    switch (type) {
      case 'POST_HIDDEN':
        message = `Your post "${data.postTitle}" was hidden by moderator ${data.moderator} in ${data.subforum}. Reason: ${data.reason}`;
        break;
      case 'COMMENT_HIDDEN':
        message = `Your comment on "${data.postTitle}" was hidden by moderator ${data.moderator} in ${data.subforum}. Reason: ${data.reason}`;
        break;
      case 'REPUTATION_CHANGE':
        const changeText = data.change > 0 ? `increased by ${data.change}` : `decreased by ${Math.abs(data.change)}`;
        message = `Your reputation was ${changeText} by moderator ${data.moderator}. Reason: ${data.reason}`;
        break;
    }

    const notification = await prisma.notification.create({
      data: {
        userId,
        type: 'MODERATION',
        title: 'Moderation Action',
        message,
        data
      }
    });

    // Emit real-time notification
    try {
      const { realtimeEvents } = await import('./socket');
      realtimeEvents.newNotification(userId, notification);
    } catch (error) {
      console.error('Failed to emit real-time notification:', error);
    }

    return notification;
  },

  // Create private message notification
  async createPrivateMessageNotification(
    userId: string,
    data: { senderId: string; senderName: string; messagePreview: string }
  ) {
    const notification = await prisma.notification.create({
      data: {
        userId,
        type: 'PRIVATE_MESSAGE',
        title: 'New Message',
        message: `New message from ${data.senderName}: ${data.messagePreview}`,
        data
      }
    });

    // Emit real-time notification
    try {
      const { realtimeEvents } = await import('./socket');
      realtimeEvents.newNotification(userId, notification);
    } catch (error) {
      console.error('Failed to emit real-time notification:', error);
    }

    return notification;
  },

  // Create friend request notification
  async createFriendRequestNotification(
    userId: string,
    data: { senderId: string; senderName: string }
  ) {
    const notification = await prisma.notification.create({
      data: {
        userId,
        type: 'FRIEND_REQUEST',
        title: 'Friend Request',
        message: `${data.senderName} sent you a friend request`,
        data
      }
    });

    // Emit real-time notification
    try {
      const { realtimeEvents } = await import('./socket');
      realtimeEvents.newNotification(userId, notification);
    } catch (error) {
      console.error('Failed to emit real-time notification:', error);
    }

    return notification;
  }
};