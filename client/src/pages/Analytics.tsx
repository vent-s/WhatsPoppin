import React, { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import axios from 'axios';
import {
  ChartBarIcon,
  EyeIcon,
  HeartIcon,
  ChatBubbleLeftIcon,
  TrophyIcon,
  CalendarIcon
} from '@heroicons/react/24/outline';

interface AnalyticsOverview {
  totalPosts: number;
  totalViews: number;
  totalUpvotes: number;
  totalComments: number;
  currentReputation: number;
  reputationChange: number;
  averageScore: number;
  engagementRate: number;
}

interface PostAnalytics {
  id: string;
  title: string;
  views: number;
  upvotes: number;
  downvotes: number;
  comments: number;
  score: number;
  engagementRate: number;
  createdAt: string;
}

interface ReputationHistory {
  date: string;
  reputation: number;
  change: number;
}

const API_URL = process.env.REACT_APP_API_URL || 'http://localhost:4000';

const Analytics: React.FC = () => {
  const { user } = useAuth();
  const [overview, setOverview] = useState<AnalyticsOverview | null>(null);
  const [topPosts, setTopPosts] = useState<PostAnalytics[]>([]);
  const [reputationHistory, setReputationHistory] = useState<ReputationHistory[]>([]);
  const [loading, setLoading] = useState(true);
  const [timeRange, setTimeRange] = useState<'week' | 'month' | 'year'>('month');

  useEffect(() => {
    fetchAnalytics();
  }, [timeRange]);

  const fetchAnalytics = async () => {
    setLoading(true);
    try {
      const [overviewRes, reputationRes] = await Promise.all([
        axios.get(`${API_URL}/api/analytics/overview?timeRange=${timeRange}`),
        axios.get(`${API_URL}/api/analytics/reputation?timeRange=${timeRange}`)
      ]);

      setOverview(overviewRes.data);
      setReputationHistory(reputationRes.data.history);
      setTopPosts(overviewRes.data.topPosts || []);
    } catch (error) {
      console.error('Error fetching analytics:', error);
    } finally {
      setLoading(false);
    }
  };

  const formatNumber = (num: number) => {
    if (num >= 1000000) {
      return (num / 1000000).toFixed(1) + 'M';
    }
    if (num >= 1000) {
      return (num / 1000).toFixed(1) + 'K';
    }
    return num.toString();
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric'
    });
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600 mx-auto"></div>
          <p className="mt-4 text-gray-600">Loading analytics...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto py-6 px-4 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="mb-8 flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Analytics Dashboard</h1>
          <p className="text-gray-600">Track your performance and engagement</p>
        </div>

        <div>
          <select
            value={timeRange}
            onChange={(e) => setTimeRange(e.target.value as any)}
            className="block w-full px-3 py-2 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-primary-500 focus:border-primary-500"
          >
            <option value="week">Past Week</option>
            <option value="month">Past Month</option>
            <option value="year">Past Year</option>
          </select>
        </div>
      </div>

      {/* Overview Stats */}
      {overview && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          <div className="bg-white overflow-hidden shadow rounded-lg">
            <div className="p-5">
              <div className="flex items-center">
                <div className="flex-shrink-0">
                  <ChartBarIcon className="h-6 w-6 text-gray-400" />
                </div>
                <div className="ml-5 w-0 flex-1">
                  <dl>
                    <dt className="text-sm font-medium text-gray-500 truncate">Total Posts</dt>
                    <dd className="text-lg font-medium text-gray-900">{overview.totalPosts}</dd>
                  </dl>
                </div>
              </div>
            </div>
          </div>

          <div className="bg-white overflow-hidden shadow rounded-lg">
            <div className="p-5">
              <div className="flex items-center">
                <div className="flex-shrink-0">
                  <EyeIcon className="h-6 w-6 text-blue-400" />
                </div>
                <div className="ml-5 w-0 flex-1">
                  <dl>
                    <dt className="text-sm font-medium text-gray-500 truncate">Total Views</dt>
                    <dd className="text-lg font-medium text-gray-900">{formatNumber(overview.totalViews)}</dd>
                  </dl>
                </div>
              </div>
            </div>
          </div>

          <div className="bg-white overflow-hidden shadow rounded-lg">
            <div className="p-5">
              <div className="flex items-center">
                <div className="flex-shrink-0">
                  <HeartIcon className="h-6 w-6 text-red-400" />
                </div>
                <div className="ml-5 w-0 flex-1">
                  <dl>
                    <dt className="text-sm font-medium text-gray-500 truncate">Total Upvotes</dt>
                    <dd className="text-lg font-medium text-gray-900">{overview.totalUpvotes}</dd>
                  </dl>
                </div>
              </div>
            </div>
          </div>

          <div className="bg-white overflow-hidden shadow rounded-lg">
            <div className="p-5">
              <div className="flex items-center">
                <div className="flex-shrink-0">
                  <TrophyIcon className="h-6 w-6 text-yellow-400" />
                </div>
                <div className="ml-5 w-0 flex-1">
                  <dl>
                    <dt className="text-sm font-medium text-gray-500 truncate">Reputation</dt>
                    <dd className="flex items-center">
                      <span className="text-lg font-medium text-gray-900">{overview.currentReputation}</span>
                      <span className={`ml-2 text-sm ${
                        overview.reputationChange >= 0 ? 'text-green-600' : 'text-red-600'
                      }`}>
                        {overview.reputationChange >= 0 ? '+' : ''}{overview.reputationChange}
                      </span>
                    </dd>
                  </dl>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Top Posts */}
        <div className="bg-white shadow rounded-lg">
          <div className="px-6 py-4 border-b border-gray-200">
            <h3 className="text-lg font-medium text-gray-900">Top Performing Posts</h3>
          </div>
          <div className="divide-y divide-gray-200">
            {topPosts.length === 0 ? (
              <div className="p-6 text-center text-gray-500">
                No posts to display
              </div>
            ) : (
              topPosts.map((post) => (
                <div key={post.id} className="p-6">
                  <div className="flex items-start justify-between">
                    <div className="flex-1 min-w-0">
                      <h4 className="text-sm font-medium text-gray-900 truncate">
                        {post.title}
                      </h4>
                      <p className="text-sm text-gray-500">
                        {formatDate(post.createdAt)}
                      </p>
                    </div>
                    <div className="ml-4 flex-shrink-0">
                      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800">
                        Score: {post.score}
                      </span>
                    </div>
                  </div>
                  <div className="mt-3 grid grid-cols-3 gap-4 text-sm text-gray-500">
                    <div className="flex items-center">
                      <EyeIcon className="h-4 w-4 mr-1" />
                      {formatNumber(post.views)}
                    </div>
                    <div className="flex items-center">
                      <HeartIcon className="h-4 w-4 mr-1" />
                      {post.upvotes}
                    </div>
                    <div className="flex items-center">
                      <ChatBubbleLeftIcon className="h-4 w-4 mr-1" />
                      {post.comments}
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Reputation Trend */}
        <div className="bg-white shadow rounded-lg">
          <div className="px-6 py-4 border-b border-gray-200">
            <h3 className="text-lg font-medium text-gray-900">Reputation Trend</h3>
          </div>
          <div className="p-6">
            {reputationHistory.length === 0 ? (
              <div className="text-center text-gray-500">
                No reputation data available
              </div>
            ) : (
              <div className="space-y-4">
                {reputationHistory.slice(-10).map((entry, index) => (
                  <div key={index} className="flex items-center justify-between">
                    <div className="flex items-center">
                      <CalendarIcon className="h-4 w-4 text-gray-400 mr-2" />
                      <span className="text-sm text-gray-600">
                        {formatDate(entry.date)}
                      </span>
                    </div>
                    <div className="flex items-center space-x-3">
                      <span className="text-sm font-medium text-gray-900">
                        {entry.reputation}
                      </span>
                      <span className={`text-sm ${
                        entry.change >= 0 ? 'text-green-600' : 'text-red-600'
                      }`}>
                        {entry.change >= 0 ? '+' : ''}{entry.change}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Additional Metrics */}
      {overview && (
        <div className="mt-8 grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="bg-white overflow-hidden shadow rounded-lg">
            <div className="p-5">
              <h3 className="text-lg font-medium text-gray-900 mb-4">Engagement Metrics</h3>
              <dl className="space-y-3">
                <div className="flex justify-between">
                  <dt className="text-sm text-gray-500">Average Score</dt>
                  <dd className="text-sm font-medium text-gray-900">
                    {overview.averageScore.toFixed(1)}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-sm text-gray-500">Engagement Rate</dt>
                  <dd className="text-sm font-medium text-gray-900">
                    {(overview.engagementRate * 100).toFixed(1)}%
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-sm text-gray-500">Total Comments</dt>
                  <dd className="text-sm font-medium text-gray-900">
                    {overview.totalComments}
                  </dd>
                </div>
              </dl>
            </div>
          </div>

          <div className="bg-white overflow-hidden shadow rounded-lg">
            <div className="p-5">
              <h3 className="text-lg font-medium text-gray-900 mb-4">Performance Summary</h3>
              <div className="text-sm text-gray-600 space-y-2">
                <p>
                  You've created <strong>{overview.totalPosts}</strong> posts in the {timeRange === 'week' ? 'past week' : timeRange === 'month' ? 'past month' : 'past year'}.
                </p>
                <p>
                  Your posts have received <strong>{formatNumber(overview.totalViews)}</strong> total views
                  and <strong>{overview.totalUpvotes}</strong> upvotes.
                </p>
                <p>
                  Your current reputation is <strong>{overview.currentReputation}</strong>
                  {overview.reputationChange !== 0 && (
                    <span className={overview.reputationChange >= 0 ? 'text-green-600' : 'text-red-600'}>
                      {' '}({overview.reputationChange >= 0 ? '+' : ''}{overview.reputationChange} this {timeRange})
                    </span>
                  )}.
                </p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Analytics;