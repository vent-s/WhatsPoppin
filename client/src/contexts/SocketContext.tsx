import React, { createContext, useContext, useEffect, useState, ReactNode, useRef } from 'react';
import io from 'socket.io-client';
import { useAuth } from './AuthContext';

interface SocketContextType {
  socket: any | null;
  connected: boolean;
  joinPost: (postId: string) => void;
  leavePost: (postId: string) => void;
  joinSubforum: (subforumId: string) => void;
  leaveSubforum: (subforumId: string) => void;
  markNotificationsRead: (notificationIds: string[]) => void;
}

const SocketContext = createContext<SocketContextType | undefined>(undefined);

const API_URL = process.env.REACT_APP_API_URL || 'http://localhost:4000';

export const SocketProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [socket, setSocket] = useState<any | null>(null);
  const [connected, setConnected] = useState(false);
  const { token, user } = useAuth();
  const socketRef = useRef<any | null>(null);

  useEffect(() => {
    if (!token || !user) {
      if (socketRef.current) {
        socketRef.current.close();
        socketRef.current = null;
      }
      setSocket(null);
      setConnected(false);
      return;
    }

    const newSocket = io(API_URL, {
      auth: {
        token
      },
      autoConnect: true
    });

    newSocket.on('connect', () => {
      console.log('Connected to server');
      setConnected(true);
    });

    newSocket.on('disconnect', () => {
      console.log('Disconnected from server');
      setConnected(false);
    });

    newSocket.on('connect_error', (error: any) => {
      console.error('Connection error:', error);
      setConnected(false);
    });

    // Listen for real-time events
    newSocket.on('new_notification', (notification: any) => {
      console.log('New notification:', notification);
      // Could dispatch to a notification context or show toast
    });

    newSocket.on('new_private_message', (message: any) => {
      console.log('New private message:', message);
      // Could update messages context
    });

    newSocket.on('new_friend_request', (request: any) => {
      console.log('New friend request:', request);
      // Could update friends context
    });

    newSocket.on('friend_request_accepted', (data: any) => {
      console.log('Friend request accepted:', data);
      // Could show notification
    });

    newSocket.on('new_comment', (comment: any) => {
      console.log('New comment:', comment);
      // Could update post comments in real-time
    });

    newSocket.on('new_post', (post: any) => {
      console.log('New post:', post);
      // Could update feed in real-time
    });

    newSocket.on('vote_update', (voteData: any) => {
      console.log('Vote update:', voteData);
      // Could update vote counts in real-time
    });

    newSocket.on('new_follower', (followerData: any) => {
      console.log('New follower:', followerData);
      // Could show notification
    });

    socketRef.current = newSocket;
    setSocket(newSocket);

    return () => {
      newSocket.close();
      socketRef.current = null;
    };
  }, [token, user]);

  const joinPost = (postId: string) => {
    if (socket && connected) {
      socket.emit('join_post', postId);
    }
  };

  const leavePost = (postId: string) => {
    if (socket && connected) {
      socket.emit('leave_post', postId);
    }
  };

  const joinSubforum = (subforumId: string) => {
    if (socket && connected) {
      socket.emit('join_subforum', subforumId);
    }
  };

  const leaveSubforum = (subforumId: string) => {
    if (socket && connected) {
      socket.emit('leave_subforum', subforumId);
    }
  };

  const markNotificationsRead = (notificationIds: string[]) => {
    if (socket && connected) {
      socket.emit('mark_notifications_read', notificationIds);
    }
  };

  const value = {
    socket,
    connected,
    joinPost,
    leavePost,
    joinSubforum,
    leaveSubforum,
    markNotificationsRead
  };

  return (
    <SocketContext.Provider value={value}>
      {children}
    </SocketContext.Provider>
  );
};

export const useSocket = () => {
  const context = useContext(SocketContext);
  if (context === undefined) {
    throw new Error('useSocket must be used within a SocketProvider');
  }
  return context;
};
