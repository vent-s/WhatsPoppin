import React, { useState, useEffect, useCallback } from 'react';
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

  const fetchData = useCallback(async () => {
    if (!token) {
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const [postsResponse, subforumsResponse] = await Promise.all([
        axios.get(`${API_URL}/api/forums/posts`, {
          headers: { Authorization: `Bearer ${token}` }
        }),
        axios.get(`${API_URL}/api/forums`, {
          headers: { Authorization: `Bearer ${token}` }
        })
      ]);

      const postsPayload = postsResponse.data;
      const postsData = Array.isArray(postsPayload) ? postsPayload : (postsPayload.items || []);
      setPosts(postsData);
      const subforumPayload = subforumsResponse.data;
      setSubforums(Array.isArray(subforumPayload) ? subforumPayload : (subforumPayload.items || []));
      setError('');
    } catch (err: any) {
      setError('Failed to load forum data');
      console.error('Error fetching forum data:', err);
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const formatTimeAgo = (dateString: string) => {
    const date = new Date(dateString);
    const now = new Date();
    const diffInSeconds = Math.floor((now.getTime() - date.getTime()) / 1000);

    if (diffInSeconds < 60) return 'Just now';
    if (diffInSeconds < 3600) return `${Math.floor(diffInSeconds / 60)}m ago`;
    if (diffInSeconds < 86400) return `${Math.floor(diffInSeconds / 3600)}h ago`;
    return `${Math.floor(diffInSeconds / 86400)}d ago`;
  };

  const handleVote = async (postId: string, subforumId: string, value: number) => {
    try {
      await axios.post(`${API_URL}/api/forums/${subforumId}/posts/${postId}/vote`,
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
          content: newPost.content,
          subforumId: newPost.subforumId
        },
        { headers: { Authorization: `Bearer ${token}` } }
      );

      const createdPost = response.data;
      const resolvedSubforum = subforums.find((forum) => forum.id === createdPost.subforum?.id || forum.id === newPost.subforumId);

      // Ensure new posts have the same shape as feed items
      const normalizedPost = {
        ...createdPost,
        subforum: createdPost.subforum || (resolvedSubforum ? { id: resolvedSubforum.id, name: resolvedSubforum.name } : { id: newPost.subforumId, name: 'Forum' }),
        userVote: createdPost.userVote ?? 0,
        score: createdPost.score ?? 0
      } as Post;

      // Add new post to the beginning of the list
      setPosts(prev => [normalizedPost, ...prev]);
      setNewPost({ title: '', content: '', subforumId: '' });
      setShowCreatePost(false);
    } catch (err) {
      console.error('Error creating post:', err);
      setError('Unable to create the post. Please try again.');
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
    <div className="forums-page">
      <header className="forums-header">
        <div className="forums-header-content">
          <div className="forums-title-group">
            <div className="forums-logo">
              <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                <circle cx="12" cy="8" r="4" stroke="currentColor" strokeWidth="1.5" />
                <path d="M5 20c1.333-3.333 3.667-5 7-5s5.667 1.667 7 5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
              </svg>
            </div>
            <div>
              <p className="forums-eyebrow">Community Hub</p>
              <h1 className="forums-title">College Forums</h1>
            </div>
          </div>
          <div className="forums-header-actions">
            <button className="icon-button" aria-label="Search">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="11" cy="11" r="7" />
                <line x1="20" y1="20" x2="16.65" y2="16.65" />
              </svg>
            </button>
            <button className="icon-button" aria-label="Notifications">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M18 8a6 6 0 10-12 0c0 7-3 9-3 9h18s-3-2-3-9" />
                <path d="M13.73 21a2 2 0 01-3.46 0" />
              </svg>
            </button>
            <div className="header-avatar">
              {user ? getAvatarInitials(user.firstName, user.lastName) : '??'}
            </div>
          </div>
        </div>
      </header>

      <main className="forums-content">
        <div className="forums-main-column">
          <button
            onClick={() => setShowCreatePost(!showCreatePost)}
            className="create-post-card"
            type="button"
          >
            <div className="create-post-icon">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 20h9" />
                <path d="M16.5 3.5a2.121 2.121 0 113 3L8 18l-4 1 1-4 11.5-11.5z" />
              </svg>
            </div>
            <div className="create-post-copy">
              <span className="create-post-title">Create Post</span>
              <span className="create-post-caption">Share tips, stories, and campus updates</span>
            </div>
            <svg className="create-post-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M9 18l6-6-6-6" />
            </svg>
          </button>

          {showCreatePost && (
            <div className="card create-post-form">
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

          {error && (
            <div className="alert-error">
              <p>{error}</p>
            </div>
          )}

          {posts.length === 0 && !error ? (
            <div className="empty-state">
              <p className="empty-state-title">No posts yet.</p>
              <p className="empty-state-caption">Be the first to start a discussion!</p>
            </div>
          ) : (
            <div className="posts-stack">
              {posts.map((post) => (
                <article key={post.id} className="post-card">
                  <div className="post-card-inner">
                    <div className="vote-panel">
                      <button
                        onClick={() => handleVote(post.id, post.subforum.id, post.userVote === 1 ? 0 : 1)}
                        className={`vote-btn ${post.userVote === 1 ? 'active' : ''}`}
                        aria-label="Upvote"
                      >
                        +
                      </button>
                      <span className="vote-score">{post.score}</span>
                      <button
                        onClick={() => handleVote(post.id, post.subforum.id, post.userVote === -1 ? 0 : -1)}
                        className={`vote-btn ${post.userVote === -1 ? 'active downvote' : ''}`}
                        aria-label="Downvote"
                      >
                        −
                      </button>
                    </div>
                    <div className="post-content">
                      <div className="post-meta">
                        <span className="badge badge-orange">{post.subforum.name.toUpperCase()}</span>
                        <span className="post-meta-text">Posted by {post.author.username}</span>
                      </div>
                      <h3 className="post-title">{post.title}</h3>
                      <p className="post-preview">{post.content}</p>
                      <div className="post-footer">
                        <div className="post-footer-item">
                          <svg className="post-footer-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M21 11.5a8.38 8.38 0 01-.9 3.8 8.5 8.5 0 01-7.6 4.7 8.38 8.38 0 01-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 01-.9-3.8 8.5 8.5 0 014.7-7.6 8.38 8.38 0 013.8-.9h.5a8.48 8.48 0 018 8z" />
                          </svg>
                          <span>{post._count.comments} comments</span>
                        </div>
                        <span className="post-footer-item">{formatTimeAgo(post.createdAt)}</span>
                      </div>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>

        <aside className="forums-sidebar hidden-mobile">
          <div className="sidebar-card">
            <h3>Trending Communities</h3>
            <ul>
              {subforums.slice(0, 6).map((subforum) => (
                <li key={subforum.id}>{subforum.name}</li>
              ))}
            </ul>
          </div>
          <div className="sidebar-placeholder">
            <div className="sidebar-placeholder-card">
              <div className="placeholder-line short" />
              <div className="placeholder-line" />
              <div className="placeholder-line" />
            </div>
            <div className="sidebar-placeholder-card">
              <div className="placeholder-line short" />
              <div className="placeholder-line" />
              <div className="placeholder-line" />
            </div>
          </div>
        </aside>
      </main>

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
