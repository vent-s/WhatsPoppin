import React, { useState, useEffect, useCallback } from 'react';
import { useParams } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import axios from 'axios';
import {
  UserIcon,
  CalendarIcon,
  TrophyIcon,
  DocumentTextIcon,
  HeartIcon,
  ChatBubbleLeftIcon,
  PencilIcon
} from '@heroicons/react/24/outline';

interface UserProfile {
  id: string;
  username: string;
  firstName: string;
  lastName: string;
  email: string;
  avatarUrl?: string;
  bio?: string;
  location?: string;
  website?: string;
  isVerified: boolean;
  reputation: number;
  universityId: string;
  createdAt: string;
  _count: {
    posts: number;
    comments: number;
    followers: number;
    following: number;
  };
}

interface Post {
  id: string;
  title: string;
  content: string;
  score: number;
  _count: {
    comments: number;
  };
  createdAt: string;
  subforum: {
    name: string;
  };
}

const API_URL = process.env.REACT_APP_API_URL || 'http://localhost:4000';

const Profile: React.FC = () => {
  const { userId } = useParams<{ userId?: string }>();
  const { user: currentUser } = useAuth();
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [posts, setPosts] = useState<Post[]>([]);
  const [loading, setLoading] = useState(true);
  const [isEditing, setIsEditing] = useState(false);
  const [editData, setEditData] = useState({
    bio: '',
    location: '',
    website: ''
  });

  const isOwnProfile = !userId || userId === currentUser?.id;
  const profileUserId = userId || currentUser?.id;

  const fetchProfile = useCallback(async () => {
    if (!profileUserId) {
      return;
    }
    try {
      const response = await axios.get(`${API_URL}/api/users/${profileUserId}`);
      setProfile(response.data.user);
      if (isOwnProfile) {
        setEditData({
          bio: response.data.user.bio || '',
          location: response.data.user.location || '',
          website: response.data.user.website || ''
        });
      }
    } catch (error) {
      console.error('Error fetching profile:', error);
    }
  }, [profileUserId, isOwnProfile]);

  const fetchUserPosts = useCallback(async () => {
    if (!profileUserId) {
      return;
    }
    setLoading(true);
    try {
      const response = await axios.get(`${API_URL}/api/forums/users/${profileUserId}/posts`);
      setPosts(response.data.posts);
    } catch (error) {
      console.error('Error fetching user posts:', error);
    } finally {
      setLoading(false);
    }
  }, [profileUserId]);

  useEffect(() => {
    if (profileUserId) {
      fetchProfile();
      fetchUserPosts();
    }
  }, [profileUserId, fetchProfile, fetchUserPosts]);

  const handleSaveProfile = async () => {
    try {
      await axios.put(`${API_URL}/api/users/profile`, editData);
      setProfile(prev => prev ? { ...prev, ...editData } : null);
      setIsEditing(false);
    } catch (error) {
      console.error('Error updating profile:', error);
    }
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long'
    });
  };

  const formatPostDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600 mx-auto"></div>
          <p className="mt-4 text-gray-600">Loading profile...</p>
        </div>
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="text-center">
          <UserIcon className="h-12 w-12 text-gray-400 mx-auto mb-4" />
          <h3 className="text-lg font-medium text-gray-900 mb-2">Profile not found</h3>
          <p className="text-gray-500">The user profile could not be loaded</p>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto py-6 px-4 sm:px-6 lg:px-8">
      {/* Profile Header */}
      <div className="bg-white shadow rounded-lg mb-8">
        <div className="px-6 py-8">
          <div className="flex items-start space-x-6">
            {/* Avatar */}
            <div className="flex-shrink-0">
              {profile.avatarUrl ? (
                <img
                  className="h-24 w-24 rounded-full"
                  src={profile.avatarUrl}
                  alt={profile.username}
                />
              ) : (
                <div className="h-24 w-24 rounded-full bg-primary-600 flex items-center justify-center">
                  <span className="text-white text-2xl font-medium">
                    {profile.firstName[0]}{profile.lastName[0]}
                  </span>
                </div>
              )}
            </div>

            {/* Profile Info */}
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h1 className="text-2xl font-bold text-gray-900">
                    {profile.firstName} {profile.lastName}
                    {profile.isVerified && (
                      <span className="ml-2 text-blue-500">✓</span>
                    )}
                  </h1>
                  <p className="text-lg text-gray-600">@{profile.username}</p>
                </div>

                {isOwnProfile && (
                  <button
                    onClick={() => setIsEditing(!isEditing)}
                    className="flex items-center px-3 py-2 border border-gray-300 rounded-md text-sm font-medium text-gray-700 hover:bg-gray-50"
                  >
                    <PencilIcon className="h-4 w-4 mr-2" />
                    {isEditing ? 'Cancel' : 'Edit Profile'}
                  </button>
                )}
              </div>

              {/* Bio */}
              {isEditing ? (
                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700">Bio</label>
                    <textarea
                      value={editData.bio}
                      onChange={(e) => setEditData({ ...editData, bio: e.target.value })}
                      rows={3}
                      className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-primary-500 focus:border-primary-500"
                      placeholder="Tell us about yourself..."
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700">Location</label>
                    <input
                      type="text"
                      value={editData.location}
                      onChange={(e) => setEditData({ ...editData, location: e.target.value })}
                      className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-primary-500 focus:border-primary-500"
                      placeholder="Your location"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700">Website</label>
                    <input
                      type="url"
                      value={editData.website}
                      onChange={(e) => setEditData({ ...editData, website: e.target.value })}
                      className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-primary-500 focus:border-primary-500"
                      placeholder="https://yourwebsite.com"
                    />
                  </div>
                  <button
                    onClick={handleSaveProfile}
                    className="px-4 py-2 bg-primary-600 text-white rounded-md hover:bg-primary-700 focus:outline-none focus:ring-2 focus:ring-primary-500"
                  >
                    Save Changes
                  </button>
                </div>
              ) : (
                <div className="space-y-2">
                  {profile.bio && (
                    <p className="text-gray-700">{profile.bio}</p>
                  )}
                  {profile.location && (
                    <p className="text-gray-600">{profile.location}</p>
                  )}
                  {profile.website && (
                    <a
                      href={profile.website}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-primary-600 hover:text-primary-700"
                    >
                      {profile.website}
                    </a>
                  )}
                </div>
              )}

              {/* Profile Stats */}
              <div className="mt-6 grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="text-center">
                  <div className="flex items-center justify-center">
                    <DocumentTextIcon className="h-5 w-5 text-gray-400 mr-1" />
                    <span className="text-lg font-semibold text-gray-900">{profile._count.posts}</span>
                  </div>
                  <p className="text-sm text-gray-600">Posts</p>
                </div>
                <div className="text-center">
                  <div className="flex items-center justify-center">
                    <ChatBubbleLeftIcon className="h-5 w-5 text-gray-400 mr-1" />
                    <span className="text-lg font-semibold text-gray-900">{profile._count.comments}</span>
                  </div>
                  <p className="text-sm text-gray-600">Comments</p>
                </div>
                <div className="text-center">
                  <div className="flex items-center justify-center">
                    <TrophyIcon className="h-5 w-5 text-gray-400 mr-1" />
                    <span className="text-lg font-semibold text-gray-900">{profile.reputation}</span>
                  </div>
                  <p className="text-sm text-gray-600">Reputation</p>
                </div>
                <div className="text-center">
                  <div className="flex items-center justify-center">
                    <CalendarIcon className="h-5 w-5 text-gray-400 mr-1" />
                    <span className="text-lg font-semibold text-gray-900">{formatDate(profile.createdAt)}</span>
                  </div>
                  <p className="text-sm text-gray-600">Joined</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Recent Posts */}
      <div className="bg-white shadow rounded-lg">
        <div className="px-6 py-4 border-b border-gray-200">
          <h3 className="text-lg font-medium text-gray-900">Recent Posts</h3>
        </div>
        <div className="divide-y divide-gray-200">
          {posts.length === 0 ? (
            <div className="p-6 text-center text-gray-500">
              No posts yet
            </div>
          ) : (
            posts.map((post) => (
              <div key={post.id} className="p-6 hover:bg-gray-50">
                <div className="flex items-start justify-between">
                  <div className="flex-1 min-w-0">
                    <h4 className="text-lg font-medium text-gray-900 mb-2">
                      {post.title}
                    </h4>
                    <p className="text-gray-700 mb-3 line-clamp-2">
                      {post.content.substring(0, 150)}
                      {post.content.length > 150 && '...'}
                    </p>
                    <div className="flex items-center space-x-4 text-sm text-gray-500">
                      <span>in {post.subforum.name}</span>
                      <span>•</span>
                      <span>{formatPostDate(post.createdAt)}</span>
                      <span>•</span>
                      <div className="flex items-center">
                        <HeartIcon className="h-4 w-4 mr-1" />
                        {post.score}
                      </div>
                      <div className="flex items-center">
                        <ChatBubbleLeftIcon className="h-4 w-4 mr-1" />
                        {post._count.comments}
                      </div>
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

export default Profile;
