import React, { useState, useEffect, useCallback } from 'react';
import { MagnifyingGlassIcon, UserIcon, DocumentTextIcon, ChatBubbleLeftIcon } from '@heroicons/react/24/outline';
import axios from 'axios';

interface SearchResult {
  type: 'post' | 'user' | 'comment';
  id: string;
  title?: string;
  content?: string;
  username?: string;
  firstName?: string;
  lastName?: string;
  avatarUrl?: string;
  subforum?: {
    name: string;
  };
  author?: {
    username: string;
    firstName: string;
    lastName: string;
    avatarUrl?: string;
  };
  post?: {
    title: string;
  };
  score?: number;
  createdAt: string;
}

interface SearchFilters {
  type: 'all' | 'posts' | 'users' | 'comments';
  sortBy: 'relevance' | 'date' | 'score';
  dateRange: 'all' | 'day' | 'week' | 'month' | 'year';
  subforum?: string;
}

const API_URL = process.env.REACT_APP_API_URL || 'http://localhost:4000';

const Search: React.FC = () => {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [filters, setFilters] = useState<SearchFilters>({
    type: 'all',
    sortBy: 'relevance',
    dateRange: 'all'
  });
  const [totalResults, setTotalResults] = useState(0);
  const [page, setPage] = useState(1);

  const performSearch = useCallback(async () => {
    if (!query.trim()) return;

    setLoading(true);
    try {
      const response = await axios.post(`${API_URL}/api/advanced-search`, {
        query: query.trim(),
        type: filters.type === 'all' ? undefined : filters.type,
        sortBy: filters.sortBy,
        dateRange: filters.dateRange === 'all' ? undefined : filters.dateRange,
        subforum: filters.subforum,
        page,
        limit: 20
      });

      if (page === 1) {
        setResults(response.data.results);
      } else {
        setResults(prev => [...prev, ...response.data.results]);
      }
      setTotalResults(response.data.total);
    } catch (error) {
      console.error('Search error:', error);
    } finally {
      setLoading(false);
    }
  }, [filters, page, query]);

  useEffect(() => {
    if (query.trim()) {
      performSearch();
    } else {
      setResults([]);
      setTotalResults(0);
    }
  }, [query, filters, page, performSearch]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    performSearch();
  };

  const handleFilterChange = (newFilters: Partial<SearchFilters>) => {
    setFilters(prev => ({ ...prev, ...newFilters }));
    setPage(1);
  };

  const loadMore = () => {
    setPage(prev => prev + 1);
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  };

  const getResultIcon = (type: string) => {
    switch (type) {
      case 'post':
        return <DocumentTextIcon className="h-5 w-5 text-blue-500" />;
      case 'user':
        return <UserIcon className="h-5 w-5 text-green-500" />;
      case 'comment':
        return <ChatBubbleLeftIcon className="h-5 w-5 text-orange-500" />;
      default:
        return <DocumentTextIcon className="h-5 w-5 text-gray-500" />;
    }
  };

  return (
    <div className="max-w-4xl mx-auto py-6 px-4 sm:px-6 lg:px-8">
      {/* Search Header */}
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-gray-900 mb-4">Search</h1>

        <form onSubmit={handleSearch} className="mb-6">
          <div className="relative">
            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
              <MagnifyingGlassIcon className="h-5 w-5 text-gray-400" />
            </div>
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search posts, users, comments..."
              className="block w-full pl-10 pr-3 py-2 border border-gray-300 rounded-md leading-5 bg-white placeholder-gray-500 focus:outline-none focus:placeholder-gray-400 focus:ring-1 focus:ring-primary-500 focus:border-primary-500"
            />
          </div>
        </form>

        {/* Filters */}
        <div className="flex flex-wrap gap-4 bg-white p-4 rounded-lg shadow-sm border border-gray-200">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Type</label>
            <select
              value={filters.type}
              onChange={(e) => handleFilterChange({ type: e.target.value as any })}
              className="block w-full px-3 py-2 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-primary-500 focus:border-primary-500"
            >
              <option value="all">All</option>
              <option value="posts">Posts</option>
              <option value="users">Users</option>
              <option value="comments">Comments</option>
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Sort by</label>
            <select
              value={filters.sortBy}
              onChange={(e) => handleFilterChange({ sortBy: e.target.value as any })}
              className="block w-full px-3 py-2 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-primary-500 focus:border-primary-500"
            >
              <option value="relevance">Relevance</option>
              <option value="date">Date</option>
              <option value="score">Score</option>
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Date range</label>
            <select
              value={filters.dateRange}
              onChange={(e) => handleFilterChange({ dateRange: e.target.value as any })}
              className="block w-full px-3 py-2 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-primary-500 focus:border-primary-500"
            >
              <option value="all">All time</option>
              <option value="day">Past day</option>
              <option value="week">Past week</option>
              <option value="month">Past month</option>
              <option value="year">Past year</option>
            </select>
          </div>
        </div>
      </div>

      {/* Results */}
      <div className="space-y-4">
        {query && (
          <div className="text-sm text-gray-600">
            {totalResults > 0 && `${totalResults} results for "${query}"`}
            {totalResults === 0 && !loading && `No results found for "${query}"`}
          </div>
        )}

        {results.map((result) => (
          <div key={`${result.type}-${result.id}`} className="bg-white rounded-lg shadow-sm border border-gray-200 p-6 hover:shadow-md transition-shadow">
            <div className="flex items-start space-x-3">
              <div className="flex-shrink-0">
                {getResultIcon(result.type)}
              </div>

              <div className="flex-1 min-w-0">
                <div className="flex items-center space-x-2 mb-2">
                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-800 capitalize">
                    {result.type}
                  </span>
                  <span className="text-sm text-gray-500">
                    {formatDate(result.createdAt)}
                  </span>
                  {result.score !== undefined && (
                    <span className="text-sm text-gray-500">
                      Score: {result.score}
                    </span>
                  )}
                </div>

                {result.type === 'user' && (
                  <div className="flex items-center space-x-3">
                    {result.avatarUrl ? (
                      <img
                        className="h-10 w-10 rounded-full"
                        src={result.avatarUrl}
                        alt={result.username}
                      />
                    ) : (
                      <div className="h-10 w-10 rounded-full bg-primary-600 flex items-center justify-center">
                        <span className="text-white font-medium">
                          {result.firstName?.[0]}{result.lastName?.[0]}
                        </span>
                      </div>
                    )}
                    <div>
                      <h3 className="text-lg font-medium text-gray-900">
                        {result.firstName} {result.lastName}
                      </h3>
                      <p className="text-sm text-gray-500">@{result.username}</p>
                    </div>
                  </div>
                )}

                {result.type === 'post' && (
                  <div>
                    <h3 className="text-lg font-medium text-gray-900 mb-2">
                      {result.title}
                    </h3>
                    <p className="text-gray-700 mb-2 line-clamp-3">
                      {result.content}
                    </p>
                    <div className="flex items-center space-x-4 text-sm text-gray-500">
                      <span>by @{result.author?.username}</span>
                      {result.subforum && (
                        <span>in {result.subforum.name}</span>
                      )}
                    </div>
                  </div>
                )}

                {result.type === 'comment' && (
                  <div>
                    <p className="text-gray-700 mb-2">
                      {result.content}
                    </p>
                    <div className="flex items-center space-x-4 text-sm text-gray-500">
                      <span>by @{result.author?.username}</span>
                      {result.post && (
                        <span>on "{result.post.title}"</span>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        ))}

        {loading && (
          <div className="flex justify-center py-4">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-600"></div>
          </div>
        )}

        {results.length > 0 && results.length < totalResults && !loading && (
          <div className="flex justify-center">
            <button
              onClick={loadMore}
              className="px-4 py-2 bg-primary-600 text-white rounded-md hover:bg-primary-700 focus:outline-none focus:ring-2 focus:ring-primary-500"
            >
              Load More
            </button>
          </div>
        )}

        {query && results.length === 0 && !loading && (
          <div className="text-center py-8">
            <MagnifyingGlassIcon className="h-12 w-12 text-gray-400 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-gray-900 mb-2">No results found</h3>
            <p className="text-gray-500">Try adjusting your search terms or filters</p>
          </div>
        )}
      </div>
    </div>
  );
};

export default Search;
