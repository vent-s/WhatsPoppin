import React, { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import {
  DocumentTextIcon,
  ClockIcon,
  PencilIcon,
  TrashIcon,
  CheckIcon,
  CalendarIcon
} from '@heroicons/react/24/outline';

interface Draft {
  id: string;
  title: string;
  content: string;
  subforum: {
    id: string;
    name: string;
  };
  scheduledFor?: string;
  status: 'DRAFT' | 'SCHEDULED' | 'PUBLISHED';
  createdAt: string;
  updatedAt: string;
}

interface CreateDraftData {
  title: string;
  content: string;
  subforumId: string;
  scheduledFor?: string;
}

const API_URL = process.env.REACT_APP_API_URL || 'http://localhost:4000';

const Drafts: React.FC = () => {
  const [drafts, setDrafts] = useState<Draft[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [editingDraft, setEditingDraft] = useState<Draft | null>(null);
  const [formData, setFormData] = useState<CreateDraftData>({
    title: '',
    content: '',
    subforumId: '',
    scheduledFor: ''
  });
  const [subforums, setSubforums] = useState<Array<{ id: string; name: string }>>([]);

  const fetchDrafts = useCallback(async () => {
    setLoading(true);
    try {
      const response = await axios.get(`${API_URL}/api/drafts`);
      setDrafts(response.data.drafts);
    } catch (error) {
      console.error('Error fetching drafts:', error);
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchSubforums = useCallback(async () => {
    try {
      const response = await axios.get(`${API_URL}/api/forums/subforums`);
      setSubforums(response.data.subforums);
    } catch (error) {
      console.error('Error fetching subforums:', error);
    }
  }, []);

  useEffect(() => {
    fetchDrafts();
    fetchSubforums();
  }, [fetchDrafts, fetchSubforums]);

  const handleCreateDraft = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const draftData = {
        ...formData,
        scheduledFor: formData.scheduledFor || undefined
      };

      await axios.post(`${API_URL}/api/drafts`, draftData);
      fetchDrafts();
      setShowCreateForm(false);
      setFormData({ title: '', content: '', subforumId: '', scheduledFor: '' });
    } catch (error) {
      console.error('Error creating draft:', error);
    }
  };

  const handleUpdateDraft = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingDraft) return;

    try {
      await axios.put(`${API_URL}/api/drafts/${editingDraft.id}`, formData);
      fetchDrafts();
      setEditingDraft(null);
      setFormData({ title: '', content: '', subforumId: '', scheduledFor: '' });
    } catch (error) {
      console.error('Error updating draft:', error);
    }
  };

  const handlePublishDraft = async (draftId: string) => {
    try {
      await axios.post(`${API_URL}/api/drafts/${draftId}/publish`);
      fetchDrafts();
    } catch (error) {
      console.error('Error publishing draft:', error);
    }
  };

  const handleDeleteDraft = async (draftId: string) => {
    if (!window.confirm('Are you sure you want to delete this draft?')) return;

    try {
      await axios.delete(`${API_URL}/api/drafts/${draftId}`);
      fetchDrafts();
    } catch (error) {
      console.error('Error deleting draft:', error);
    }
  };

  const startEditing = (draft: Draft) => {
    setEditingDraft(draft);
    setFormData({
      title: draft.title,
      content: draft.content,
      subforumId: draft.subforum.id,
      scheduledFor: draft.scheduledFor ? new Date(draft.scheduledFor).toISOString().slice(0, 16) : ''
    });
    setShowCreateForm(true);
  };

  const cancelEditing = () => {
    setEditingDraft(null);
    setShowCreateForm(false);
    setFormData({ title: '', content: '', subforumId: '', scheduledFor: '' });
  };

  const formatDateTime = (dateString: string) => {
    return new Date(dateString).toLocaleString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
      hour12: true
    });
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'DRAFT':
        return 'bg-gray-100 text-gray-800';
      case 'SCHEDULED':
        return 'bg-blue-100 text-blue-800';
      case 'PUBLISHED':
        return 'bg-green-100 text-green-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600 mx-auto"></div>
          <p className="mt-4 text-gray-600">Loading drafts...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto py-6 px-4 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="mb-8 flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Drafts & Scheduled Posts</h1>
          <p className="text-gray-600">Manage your draft posts and schedule content</p>
        </div>
        <button
          onClick={() => setShowCreateForm(true)}
          className="px-4 py-2 bg-primary-600 text-white rounded-md hover:bg-primary-700 focus:outline-none focus:ring-2 focus:ring-primary-500"
        >
          New Draft
        </button>
      </div>

      {/* Create/Edit Form */}
      {showCreateForm && (
        <div className="bg-white shadow rounded-lg p-6 mb-8">
          <h3 className="text-lg font-medium text-gray-900 mb-4">
            {editingDraft ? 'Edit Draft' : 'Create New Draft'}
          </h3>
          <form onSubmit={editingDraft ? handleUpdateDraft : handleCreateDraft} className="space-y-4">
            <div>
              <label htmlFor="title" className="block text-sm font-medium text-gray-700">
                Title
              </label>
              <input
                type="text"
                id="title"
                value={formData.title}
                onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-primary-500 focus:border-primary-500"
                required
              />
            </div>

            <div>
              <label htmlFor="subforum" className="block text-sm font-medium text-gray-700">
                Subforum
              </label>
              <select
                id="subforum"
                value={formData.subforumId}
                onChange={(e) => setFormData({ ...formData, subforumId: e.target.value })}
                className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-primary-500 focus:border-primary-500"
                required
              >
                <option value="">Select a subforum</option>
                {subforums.map((subforum) => (
                  <option key={subforum.id} value={subforum.id}>
                    {subforum.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="content" className="block text-sm font-medium text-gray-700">
                Content
              </label>
              <textarea
                id="content"
                rows={6}
                value={formData.content}
                onChange={(e) => setFormData({ ...formData, content: e.target.value })}
                className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-primary-500 focus:border-primary-500"
                required
              />
            </div>

            <div>
              <label htmlFor="scheduledFor" className="block text-sm font-medium text-gray-700">
                Schedule for (optional)
              </label>
              <input
                type="datetime-local"
                id="scheduledFor"
                value={formData.scheduledFor}
                onChange={(e) => setFormData({ ...formData, scheduledFor: e.target.value })}
                min={new Date().toISOString().slice(0, 16)}
                className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-primary-500 focus:border-primary-500"
              />
            </div>

            <div className="flex space-x-3">
              <button
                type="submit"
                className="px-4 py-2 bg-primary-600 text-white rounded-md hover:bg-primary-700 focus:outline-none focus:ring-2 focus:ring-primary-500"
              >
                {editingDraft ? 'Update Draft' : 'Save Draft'}
              </button>
              <button
                type="button"
                onClick={cancelEditing}
                className="px-4 py-2 bg-gray-300 text-gray-700 rounded-md hover:bg-gray-400 focus:outline-none focus:ring-2 focus:ring-gray-500"
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Drafts List */}
      <div className="space-y-4">
        {drafts.length === 0 ? (
          <div className="text-center py-8">
            <DocumentTextIcon className="h-12 w-12 text-gray-400 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-gray-900 mb-2">No drafts yet</h3>
            <p className="text-gray-500">Create your first draft to get started</p>
          </div>
        ) : (
          drafts.map((draft) => (
            <div key={draft.id} className="bg-white shadow rounded-lg p-6">
              <div className="flex items-start justify-between">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center space-x-3 mb-2">
                    <h3 className="text-lg font-medium text-gray-900 truncate">
                      {draft.title}
                    </h3>
                    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${getStatusColor(draft.status)}`}>
                      {draft.status}
                    </span>
                  </div>

                  <p className="text-sm text-gray-600 mb-2">
                    in {draft.subforum.name}
                  </p>

                  <p className="text-gray-700 mb-4 line-clamp-3">
                    {draft.content.substring(0, 200)}
                    {draft.content.length > 200 && '...'}
                  </p>

                  <div className="flex items-center space-x-4 text-sm text-gray-500">
                    <div className="flex items-center">
                      <ClockIcon className="h-4 w-4 mr-1" />
                      Updated {formatDateTime(draft.updatedAt)}
                    </div>
                    {draft.scheduledFor && (
                      <div className="flex items-center">
                        <CalendarIcon className="h-4 w-4 mr-1" />
                        Scheduled for {formatDateTime(draft.scheduledFor)}
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex space-x-2 ml-4">
                  {draft.status !== 'PUBLISHED' && (
                    <>
                      <button
                        onClick={() => startEditing(draft)}
                        className="p-2 text-gray-400 hover:text-gray-600"
                        title="Edit"
                      >
                        <PencilIcon className="h-5 w-5" />
                      </button>
                      <button
                        onClick={() => handlePublishDraft(draft.id)}
                        className="p-2 text-green-400 hover:text-green-600"
                        title="Publish now"
                      >
                        <CheckIcon className="h-5 w-5" />
                      </button>
                    </>
                  )}
                  <button
                    onClick={() => handleDeleteDraft(draft.id)}
                    className="p-2 text-red-400 hover:text-red-600"
                    title="Delete"
                  >
                    <TrashIcon className="h-5 w-5" />
                  </button>
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};

export default Drafts;
