import { Server as HttpServer } from 'http';
import { Server as SocketIOServer, Socket } from 'socket.io';
import * as jwt from 'jsonwebtoken';
import { env } from '../config/env';
import { prisma } from '../lib/prisma';

export interface AuthenticatedSocket extends Socket {
  userId: string;
  universityId: string;
}

let io: SocketIOServer;

export function initializeSocket(httpServer: HttpServer) {
  io = new SocketIOServer(httpServer, {
    cors: {
      origin: "*", // Configure this properly for production
      methods: ["GET", "POST"]
    }
  });

  // Authentication middleware
  io.use(async (socket: Socket, next: (err?: Error) => void) => {
    try {
      const token = socket.handshake.auth.token;
      if (!token) {
        return next(new Error('Authentication error'));
      }

      const payload = jwt.verify(token, env.jwtSecret) as { sub: string; id: string; universityId: string };

      // Verify user exists and is active
      const user = await prisma.user.findUnique({
        where: { id: payload.sub },
        select: { id: true, universityId: true, username: true }
      });

      if (!user) {
        return next(new Error('User not found'));
      }

      (socket as AuthenticatedSocket).userId = user.id;
      (socket as AuthenticatedSocket).universityId = user.universityId;

      next();
    } catch (err) {
      next(new Error('Authentication error'));
    }
  });

  io.on('connection', (socket: Socket) => {
    const authenticatedSocket = socket as AuthenticatedSocket;
    console.log(`User ${authenticatedSocket.userId} connected`);

    // Join user to their university room for broadcast notifications
    authenticatedSocket.join(`university:${authenticatedSocket.universityId}`);

    // Join user to their personal notification room
    authenticatedSocket.join(`user:${authenticatedSocket.userId}`);

    // Handle joining specific post rooms for real-time comments
    authenticatedSocket.on('join_post', (postId: string) => {
      authenticatedSocket.join(`post:${postId}`);
      console.log(`User ${authenticatedSocket.userId} joined post room: ${postId}`);
    });

    // Handle leaving post rooms
    authenticatedSocket.on('leave_post', (postId: string) => {
      authenticatedSocket.leave(`post:${postId}`);
      console.log(`User ${authenticatedSocket.userId} left post room: ${postId}`);
    });

    // Handle joining subforum rooms for new posts
    authenticatedSocket.on('join_subforum', (subforumId: string) => {
      authenticatedSocket.join(`subforum:${subforumId}`);
      console.log(`User ${authenticatedSocket.userId} joined subforum room: ${subforumId}`);
    });

    // Handle leaving subforum rooms
    authenticatedSocket.on('leave_subforum', (subforumId: string) => {
      authenticatedSocket.leave(`subforum:${subforumId}`);
      console.log(`User ${authenticatedSocket.userId} left subforum room: ${subforumId}`);
    });

    // Handle marking notifications as read
    authenticatedSocket.on('mark_notifications_read', async (notificationIds: string[]) => {
      try {
        await prisma.notification.updateMany({
          where: {
            id: { in: notificationIds },
            userId: authenticatedSocket.userId
          },
          data: { isRead: true }
        });

        authenticatedSocket.emit('notifications_marked_read', { ids: notificationIds });
      } catch (error) {
        authenticatedSocket.emit('error', { message: 'Failed to mark notifications as read' });
      }
    });

    authenticatedSocket.on('disconnect', () => {
      console.log(`User ${authenticatedSocket.userId} disconnected`);
    });
  });

  return io;
}

export function getIO(): SocketIOServer {
  if (!io) {
    throw new Error('Socket.io not initialized');
  }
  return io;
}

// Real-time event emitters
export const realtimeEvents = {
  // Emit when a new comment is added to a post
  newComment: (postId: string, comment: any) => {
    getIO().to(`post:${postId}`).emit('new_comment', comment);
  },

  // Emit when a new post is created in a subforum
  newPost: (subforumId: string, post: any) => {
    getIO().to(`subforum:${subforumId}`).emit('new_post', post);
  },

  // Emit when a post/comment is voted
  newVote: (postId: string, voteData: any) => {
    getIO().to(`post:${postId}`).emit('vote_update', voteData);
  },

  // Emit notification to specific user
  newNotification: (userId: string, notification: any) => {
    getIO().to(`user:${userId}`).emit('new_notification', notification);
  },

  // Emit when someone follows a user
  newFollower: (userId: string, followerData: any) => {
    getIO().to(`user:${userId}`).emit('new_follower', followerData);
  },

  // Emit when a new private message is sent
  newPrivateMessage: (userId: string, message: any) => {
    getIO().to(`user:${userId}`).emit('new_private_message', message);
  },

  // Emit when a friend request is sent
  newFriendRequest: (userId: string, requestData: any) => {
    getIO().to(`user:${userId}`).emit('new_friend_request', requestData);
  },

  // Emit when a friend request is accepted
  friendRequestAccepted: (userId: string, friendData: any) => {
    getIO().to(`user:${userId}`).emit('friend_request_accepted', friendData);
  }
};