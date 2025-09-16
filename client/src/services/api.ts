import axios, { AxiosInstance, AxiosError } from 'axios';

// API Configuration
const API_BASE_URL = process.env.REACT_APP_API_URL || 'http://localhost:4000';

class ApiService {
  private api: AxiosInstance;

  constructor() {
    this.api = axios.create({
      baseURL: API_BASE_URL,
      timeout: 10000,
      headers: {
        'Content-Type': 'application/json',
      },
    });

    // Add request interceptor to include auth token
    this.api.interceptors.request.use(
      (config) => {
        const token = localStorage.getItem('token');
        if (token) {
          config.headers.Authorization = `Bearer ${token}`;
        }
        return config;
      },
      (error) => {
        return Promise.reject(error);
      }
    );

    // Add response interceptor for error handling
    this.api.interceptors.response.use(
      (response) => response,
      (error: AxiosError) => {
        if (error.response?.status === 401) {
          // Token expired or invalid
          localStorage.removeItem('token');
          localStorage.removeItem('user');
          window.location.href = '/login';
        }
        return Promise.reject(error);
      }
    );
  }

  // Authentication
  async login(email: string, password: string) {
    const response = await this.api.post('/api/auth/login', { email, password });
    return response.data;
  }

  async register(userData: {
    email: string;
    username: string;
    password: string;
    firstName?: string;
    lastName?: string;
  }) {
    const response = await this.api.post('/api/auth/register', userData);
    return response.data;
  }

  // Forums
  async getSubforums() {
    const response = await this.api.get('/api/forums');
    return response.data;
  }

  async getForumPosts(subforumId?: string) {
    const url = subforumId
      ? `/api/forums/${subforumId}/posts`
      : '/api/forums/posts';
    const response = await this.api.get(url);
    return response.data;
  }

  async createPost(subforumId: string, postData: { title: string; content: string }) {
    const response = await this.api.post(`/api/forums/${subforumId}/posts`, postData);
    return response.data;
  }

  async votePost(postId: string, value: number) {
    const response = await this.api.post(`/api/forums/posts/${postId}/vote`, { value });
    return response.data;
  }

  async getPost(postId: string) {
    const response = await this.api.get(`/api/forums/posts/${postId}`);
    return response.data;
  }

  // Comments
  async getComments(postId: string) {
    const response = await this.api.get(`/api/forums/posts/${postId}/comments`);
    return response.data;
  }

  async createComment(postId: string, content: string, parentId?: string) {
    const response = await this.api.post(`/api/forums/posts/${postId}/comments`, {
      content,
      parentId,
    });
    return response.data;
  }

  async voteComment(commentId: string, value: number) {
    const response = await this.api.post(`/api/forums/comments/${commentId}/vote`, { value });
    return response.data;
  }

  // Users
  async getUserProfile(userId?: string) {
    const url = userId ? `/api/users/${userId}` : '/api/users/profile';
    const response = await this.api.get(url);
    return response.data;
  }

  async updateProfile(profileData: any) {
    const response = await this.api.put('/api/users/profile', profileData);
    return response.data;
  }

  // Messages
  async getMessages() {
    const response = await this.api.get('/api/messages');
    return response.data;
  }

  async sendMessage(receiverId: string, content: string) {
    const response = await this.api.post('/api/messages', { receiverId, content });
    return response.data;
  }

  async markMessageAsRead(messageId: string) {
    const response = await this.api.put(`/api/messages/${messageId}/read`);
    return response.data;
  }

  // Search
  async search(query: string, filters?: any) {
    const response = await this.api.get('/api/search', {
      params: { q: query, ...filters }
    });
    return response.data;
  }

  async advancedSearch(searchParams: any) {
    const response = await this.api.post('/api/advanced-search', searchParams);
    return response.data;
  }

  // Activity Feed
  async getActivityFeed() {
    const response = await this.api.get('/api/activity/feed');
    return response.data;
  }

  // Notifications
  async getNotifications() {
    const response = await this.api.get('/api/notifications');
    return response.data;
  }

  async markNotificationAsRead(notificationId: string) {
    const response = await this.api.put(`/api/notifications/${notificationId}/read`);
    return response.data;
  }

  // Friends
  async getFriends() {
    const response = await this.api.get('/api/friends');
    return response.data;
  }

  async sendFriendRequest(userId: string) {
    const response = await this.api.post('/api/friends/request', { userId });
    return response.data;
  }

  async respondToFriendRequest(requestId: string, action: 'accept' | 'reject') {
    const response = await this.api.put(`/api/friends/request/${requestId}`, { action });
    return response.data;
  }

  // Analytics (for admin users)
  async getAnalytics() {
    const response = await this.api.get('/api/analytics');
    return response.data;
  }

  // Drafts
  async getDrafts() {
    const response = await this.api.get('/api/drafts');
    return response.data;
  }

  async saveDraft(draftData: any) {
    const response = await this.api.post('/api/drafts', draftData);
    return response.data;
  }

  async deleteDraft(draftId: string) {
    const response = await this.api.delete(`/api/drafts/${draftId}`);
    return response.data;
  }

  // Moderation
  async hidePost(postId: string, reason: string) {
    const response = await this.api.put(`/api/moderation/posts/${postId}/hide`, { reason });
    return response.data;
  }

  async hideComment(commentId: string, reason: string) {
    const response = await this.api.put(`/api/moderation/comments/${commentId}/hide`, { reason });
    return response.data;
  }

  // File uploads
  async uploadFile(file: File, type: 'image' | 'document') {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('type', type);

    const response = await this.api.post('/api/attachments/upload', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
    return response.data;
  }

  // Health check
  async healthCheck() {
    const response = await this.api.get('/health');
    return response.data;
  }
}

// Create and export a singleton instance
export const apiService = new ApiService();
export default apiService;