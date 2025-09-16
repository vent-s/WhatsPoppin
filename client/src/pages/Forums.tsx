import React, { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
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

interface Subforum {
  id: string;
  name: string;
  description?: string;
  _count: {
    posts: number;
    members: number;
  };
}

const API_URL = process.env.REACT_APP_API_URL || 'http://localhost:4000';

const Forums: React.FC = () => {
  const { user, token } = useAuth();
  const [posts, setPosts] = useState<Post[]>([]);
  const [subforums, setSubforums] = useState<Subforum[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showCreatePost, setShowCreatePost] = useState(false);
  const [newPost, setNewPost] = useState({ title: '', content: '', subforumId: '' });

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const [postsResponse, subforumsResponse] = await Promise.all([
        axios.get(`${API_URL}/api/forums/posts`, {
          headers: { Authorization: `Bearer ${token}` }
        }),
        axios.get(`${API_URL}/api/forums`, {
          headers: { Authorization: `Bearer ${token}` }
        })
      ]);

      setPosts(postsResponse.data);
      setSubforums(subforumsResponse.data);
    } catch (err: any) {
      setError('Failed to load forum data');
      console.error('Error fetching forum data:', err);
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
      await axios.post(`${API_URL}/api/forums/posts/${postId}/vote`,
        { value },
        { headers: { Authorization: `Bearer ${token}` } }
      );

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

  const handleCreatePost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPost.title || !newPost.content || !newPost.subforumId) return;

    try {
      const response = await axios.post(
        `${API_URL}/api/forums/${newPost.subforumId}/posts`,
        {
          title: newPost.title,
          content: newPost.content
        },
        { headers: { Authorization: `Bearer ${token}` } }
      );

      // Add new post to the beginning of the list
      setPosts([response.data, ...posts]);
      setNewPost({ title: '', content: '', subforumId: '' });
      setShowCreatePost(false);
    } catch (err) {
      console.error('Error creating post:', err);
    }
  };

  const getAvatarInitials = (firstName: string, lastName: string) => {
    return `${firstName[0] || ''}${lastName[0] || ''}`.toUpperCase();
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center" style={{ height: 'calc(100vh - 120px)' }}>
        <div className="text-center">
          <div className="spinner w-12 h-12 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading forums...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-gray-50" style={{ minHeight: 'calc(100vh - 60px)', paddingBottom: '80px' }}>
      {/* Header */}
      <div className="bg-white border-b border-gray-200">
        <div className="max-w-4xl mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <div className="avatar avatar-md">
                {user?.firstName[0]}{user?.lastName[0]}
              </div>
              <h1 className="text-xl font-bold text-gray-900">College Forums</h1>
            </div>
            <div className="flex items-center space-x-2">
              <button className="p-2 rounded-full hover:bg-gray-100">
                <svg className="w-5 h-5 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                </svg>
              </button>
              <div className="avatar avatar-sm">
                {user?.firstName[0]}{user?.lastName[0]}
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-4xl mx-auto px-4 py-4">
        {/* Create Post Button */}
        <div className="mb-6">
          <button
            onClick={() => setShowCreatePost(!showCreatePost)}
            className="w-full bg-white border border-gray-200 rounded-lg p-4 flex items-center space-x-3 hover:shadow-md transition-all"
          >
            <div className="bg-orange-500 p-2 rounded-lg">
              <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
              </svg>
            </div>
            <span className="text-lg font-medium text-gray-900">Create Post</span>
          </button>
        </div>

        {/* Create Post Form */}
        {showCreatePost && (
          <div className="card mb-6">
            <div className="card-header">
              <h3 className="font-semibold text-gray-900">Create New Post</h3>
            </div>
            <form onSubmit={handleCreatePost} className="card-body space-y-4">
              <div>
                <label className="form-label">Subforum</label>
                <select
                  value={newPost.subforumId}
                  onChange={(e) => setNewPost({ ...newPost, subforumId: e.target.value })}
                  className="form-input"
                  required
                >
                  <option value="">Select a subforum</option>
                  {subforums.map(subforum => (
                    <option key={subforum.id} value={subforum.id}>
                      {subforum.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="form-label">Title</label>
                <input
                  type="text"
                  value={newPost.title}
                  onChange={(e) => setNewPost({ ...newPost, title: e.target.value })}
                  className="form-input"
                  placeholder="Enter post title"
                  required
                />
              </div>
              <div>
                <label className="form-label">Content</label>
                <textarea
                  value={newPost.content}
                  onChange={(e) => setNewPost({ ...newPost, content: e.target.value })}
                  className="form-textarea"
                  placeholder="What's on your mind?"
                  rows={4}
                  required
                />
              </div>
              <div className="flex space-x-3">
                <button type="submit" className="btn btn-primary">
                  Post
                </button>
                <button
                  type="button"
                  onClick={() => setShowCreatePost(false)}
                  className="btn btn-secondary"
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        )}

        {/* Trending Communities Sidebar (Mobile: Hidden, Desktop: Visible) */}
        <div className="hidden-mobile mb-6">
          <div className="card">
            <div className="card-header">
              <h3 className="font-semibold text-gray-900">Trending Communities</h3>
            </div>
            <div className="card-body">
              <div className="space-y-3">
                {subforums.slice(0, 4).map(subforum => (
                  <div key={subforum.id} className="text-orange-600 font-medium cursor-pointer hover:text-orange-700">
                    {subforum.name}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Posts Feed */}
        <div className="space-y-4">
          {error && (
            <div className="bg-red-50 border border-red-200 rounded-lg p-4">
              <p className="text-red-700">{error}</p>
            </div>
          )}

          {posts.length === 0 && !error ? (
            <div className="bg-white rounded-lg p-8 text-center">
              <p className="text-gray-500 mb-2">No posts yet.</p>
              <p className="text-sm text-gray-400">Be the first to start a discussion!</p>
            </div>
          ) : (
            posts.map((post) => (
              <div key={post.id} className="post-card">
                <div className="p-4">
                  <div className="flex space-x-3">
                    {/* Vote Section */}
                    <div className="flex flex-col items-center space-y-1 mr-3">
                      <button
                        onClick={() => handleVote(post.id, post.userVote === 1 ? 0 : 1)}
                        className={`vote-btn text-lg ${post.userVote === 1 ? 'active' : ''}`}
                      >
                        +
                      </button>
                      <span className="text-sm font-semibold text-gray-900">
                        {post.score}
                      </span>
                      <button
                        onClick={() => handleVote(post.id, post.userVote === -1 ? 0 : -1)}
                        className={`vote-btn text-lg ${post.userVote === -1 ? 'active downvote' : ''}`}
                      >
                        −
                      </button>
                    </div>

                    {/* Content Section */}
                    <div className="flex-1">
                      {/* Post Meta */}
                      <div className="flex items-center space-x-2 mb-2">
                        <span className="badge badge-orange">{post.subforum.name.toUpperCase()}</span>
                        <span className="text-sm text-gray-500">Posted by {post.author.username}</span>
                      </div>

                      {/* Post Title */}
                      <h3 className="text-lg font-semibold text-gray-900 mb-2 line-clamp-2">
                        {post.title}
                      </h3>

                      {/* Post Content Preview */}
                      <p className="text-gray-700 line-clamp-3 mb-3">
                        {post.content}
                      </p>

                      {/* Post Footer */}
                      <div className="flex items-center space-x-4 text-sm text-gray-500">
                        <div className="flex items-center space-x-1">
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-3.582 8-8 8a8.959 8.959 0 01-4.906-1.451L3 21l2.451-5.094A8.959 8.959 0 013 12c0-4.418 3.582-8 8-8s8 3.582 8 8z" />
                          </svg>
                          <span>{post._count.comments} comments</span>
                        </div>
                        <span>{formatTimeAgo(post.createdAt)}</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Mobile Navigation */}
      <nav className="mobile-nav hidden-desktop">
        <a href="/" className="mobile-nav-item active">
          <svg className="w-5 h-5 mb-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2H5a2 2 0 00-2-2z" />
          </svg>
          <span>Forums</span>
        </a>
        <a href="/search" className="mobile-nav-item">
          <svg className="w-5 h-5 mb-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
          <span>Search</span>
        </a>
        <a href="/messages" className="mobile-nav-item">
          <svg className="w-5 h-5 mb-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-3.582 8-8 8a8.959 8.959 0 01-4.906-1.451L3 21l2.451-5.094A8.959 8.959 0 013 12c0-4.418 3.582-8 8-8s8 3.582 8 8z" />
          </svg>
          <span>Messages</span>
        </a>
        <a href="/profile" className="mobile-nav-item">
          <svg className="w-5 h-5 mb-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
          </svg>
          <span>Profile</span>
        </a>
      </nav>
    </div>
  );
};

export default Forums;