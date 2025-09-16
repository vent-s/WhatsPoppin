import React, { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useSocket } from '../contexts/SocketContext';
import axios from 'axios';

interface Post {
  id: string;
  title: string;
  content: string;
  author: {
    id: string;
    username: string;
    firstName: string;
    lastName: string;
    avatarUrl?: string;
    isVerified: boolean;
  };
  subforum: {
    id: string;
    name: string;
  };
  score: number;
  userVote: number;
  _count: {
    comments: number;
  };
  createdAt: string;
}

const API_URL = process.env.REACT_APP_API_URL || 'http://localhost:4000';

const Dashboard: React.FC = () => {
  const { user } = useAuth();
  const { connected } = useSocket();
  const [posts, setPosts] = useState<Post[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    fetchActivityFeed();
  }, []);

  const fetchActivityFeed = async () => {
    try {
      const response = await axios.get(`${API_URL}/api/activity/feed`);
      setPosts(response.data.posts);
    } catch (err: any) {
      setError('Failed to load activity feed');
      console.error('Error fetching activity feed:', err);
    } finally {
      setLoading(false);
    }
  };

  const formatTimeAgo = (dateString: string) => {
    const date = new Date(dateString);
    const now = new Date();
    const diffInSeconds = Math.floor((now.getTime() - date.getTime()) / 1000);

    if (diffInSeconds < 60) return 'Just now';
    if (diffInSeconds < 3600) return `${Math.floor(diffInSeconds / 60)}m ago`;
    if (diffInSeconds < 86400) return `${Math.floor(diffInSeconds / 3600)}h ago`;
    return `${Math.floor(diffInSeconds / 86400)}d ago`;
  };

  const handleVote = async (postId: string, value: number) => {
    try {
      await axios.post(`${API_URL}/api/forums/posts/${postId}/vote`, { value });

      // Update local state
      setPosts(posts.map(post =>
        post.id === postId
          ? {
              ...post,
              score: post.score - post.userVote + value,
              userVote: value
            }
          : post
      ));
    } catch (err) {
      console.error('Error voting:', err);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600 mx-auto"></div>
          <p className="mt-4 text-gray-600">Loading your feed...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto py-6 px-4 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-gray-900">
          Welcome back, {user?.firstName}!
        </h1>
        <p className="mt-1 text-gray-600">
          Here's what's happening in your university community
        </p>
        {connected && (
          <div className="mt-2 flex items-center text-sm text-green-600">
            <div className="h-2 w-2 bg-green-400 rounded-full mr-2"></div>
            Real-time updates enabled
          </div>
        )}
      </div>

      {/* Quick Stats */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8">
        <div className="bg-white overflow-hidden shadow rounded-lg">
          <div className="p-5">
            <div className="flex items-center">
              <div className="flex-shrink-0">
                <div className="w-8 h-8 bg-primary-500 rounded-md flex items-center justify-center">
                  <span className="text-white font-medium">P</span>
                </div>
              </div>
              <div className="ml-5 w-0 flex-1">
                <dl>
                  <dt className="text-sm font-medium text-gray-500 truncate">Posts</dt>
                  <dd className="text-lg font-medium text-gray-900">12</dd>
                </dl>
              </div>
            </div>
          </div>
        </div>

        <div className="bg-white overflow-hidden shadow rounded-lg">
          <div className="p-5">
            <div className="flex items-center">
              <div className="flex-shrink-0">
                <div className="w-8 h-8 bg-green-500 rounded-md flex items-center justify-center">
                  <span className="text-white font-medium">R</span>
                </div>
              </div>
              <div className="ml-5 w-0 flex-1">
                <dl>
                  <dt className="text-sm font-medium text-gray-500 truncate">Reputation</dt>
                  <dd className="text-lg font-medium text-gray-900">{user?.reputation || 0}</dd>
                </dl>
              </div>
            </div>
          </div>
        </div>

        <div className="bg-white overflow-hidden shadow rounded-lg">
          <div className="p-5">
            <div className="flex items-center">
              <div className="flex-shrink-0">
                <div className="w-8 h-8 bg-blue-500 rounded-md flex items-center justify-center">
                  <span className="text-white font-medium">F</span>
                </div>
              </div>
              <div className="ml-5 w-0 flex-1">
                <dl>
                  <dt className="text-sm font-medium text-gray-500 truncate">Friends</dt>
                  <dd className="text-lg font-medium text-gray-900">8</dd>
                </dl>
              </div>
            </div>
          </div>
        </div>

        <div className="bg-white overflow-hidden shadow rounded-lg">
          <div className="p-5">
            <div className="flex items-center">
              <div className="flex-shrink-0">
                <div className="w-8 h-8 bg-yellow-500 rounded-md flex items-center justify-center">
                  <span className="text-white font-medium">M</span>
                </div>
              </div>
              <div className="ml-5 w-0 flex-1">
                <dl>
                  <dt className="text-sm font-medium text-gray-500 truncate">Messages</dt>
                  <dd className="text-lg font-medium text-gray-900">3</dd>
                </dl>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Activity Feed */}
      <div className="bg-white shadow rounded-lg">
        <div className="px-6 py-4 border-b border-gray-200">
          <h2 className="text-lg font-medium text-gray-900">Activity Feed</h2>
          <p className="text-sm text-gray-600">Recent posts from people you follow</p>
        </div>

        {error && (
          <div className="p-4 bg-red-50 border-l-4 border-red-400">
            <p className="text-red-700">{error}</p>
          </div>
        )}

        <div className="divide-y divide-gray-200">
          {posts.length === 0 ? (
            <div className="p-8 text-center">
              <p className="text-gray-500">No posts in your feed yet.</p>
              <p className="text-sm text-gray-400 mt-1">
                Follow some users or join subforums to see content here.
              </p>
            </div>
          ) : (
            posts.map((post) => (
              <div key={post.id} className="p-6 hover:bg-gray-50 transition-colors">
                <div className="flex items-start space-x-3">
                  {post.author.avatarUrl ? (
                    <img
                      className="h-10 w-10 rounded-full"
                      src={post.author.avatarUrl}
                      alt={post.author.username}
                    />
                  ) : (
                    <div className="h-10 w-10 rounded-full bg-primary-600 flex items-center justify-center">
                      <span className="text-white font-medium">
                        {post.author.firstName[0]}{post.author.lastName[0]}
                      </span>
                    </div>
                  )}

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center space-x-2">
                      <p className="text-sm font-medium text-gray-900">
                        {post.author.username}
                        {post.author.isVerified && (
                          <span className="ml-1 text-blue-500">✓</span>
                        )}
                      </p>
                      <span className="text-sm text-gray-500">•</span>
                      <p className="text-sm text-gray-500">
                        {formatTimeAgo(post.createdAt)}
                      </p>
                      <span className="text-sm text-gray-500">•</span>
                      <p className="text-sm text-primary-600">{post.subforum.name}</p>
                    </div>

                    <h3 className="mt-1 text-lg font-semibold text-gray-900">
                      {post.title}
                    </h3>

                    <p className="mt-2 text-gray-700 line-clamp-3">
                      {post.content.substring(0, 200)}
                      {post.content.length > 200 && '...'}
                    </p>

                    <div className="mt-4 flex items-center space-x-6">
                      {/* Vote buttons */}
                      <div className="flex items-center space-x-1">
                        <button
                          onClick={() => handleVote(post.id, post.userVote === 1 ? 0 : 1)}
                          className={`p-1 rounded ${
                            post.userVote === 1
                              ? 'text-orange-500 bg-orange-50'
                              : 'text-gray-400 hover:text-orange-500'
                          }`}
                        >
                          ▲
                        </button>
                        <span className="text-sm font-medium text-gray-900">
                          {post.score}
                        </span>
                        <button
                          onClick={() => handleVote(post.id, post.userVote === -1 ? 0 : -1)}
                          className={`p-1 rounded ${
                            post.userVote === -1
                              ? 'text-blue-500 bg-blue-50'
                              : 'text-gray-400 hover:text-blue-500'
                          }`}
                        >
                          ▼
                        </button>
                      </div>

                      {/* Comments */}
                      <div className="flex items-center space-x-1 text-gray-500">
                        <span className="text-sm">{post._count.comments} comments</span>
                      </div>

                      {/* Share */}
                      <button className="text-sm text-gray-500 hover:text-gray-700">
                        Share
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};

export default Dashboard;