import { Router } from 'express';
import { requireAuth } from '../middleware/auth';
import { notificationService } from '../services/notifications';

const router = Router();

// Get user's notifications
router.get('/', requireAuth, async (req, res) => {
  const { page = '1', limit = '20' } = req.query;
  const userId = req.user!.sub;

  try {
    const result = await notificationService.getUserNotifications(
      userId,
      parseInt(page as string),
      parseInt(limit as string)
    );

    return res.json(result);
  } catch (error) {
    console.error('Failed to get notifications:', error);
    return res.status(500).json({ error: 'Failed to get notifications' });
  }
});

// Mark specific notifications as read
router.patch('/read', requireAuth, async (req, res) => {
  const { notificationIds } = req.body;
  const userId = req.user!.sub;

  if (!Array.isArray(notificationIds)) {
    return res.status(400).json({ error: 'notificationIds must be an array' });
  }

  try {
    await notificationService.markAsRead(userId, notificationIds);
    return res.json({ success: true, message: 'Notifications marked as read' });
  } catch (error) {
    console.error('Failed to mark notifications as read:', error);
    return res.status(500).json({ error: 'Failed to mark notifications as read' });
  }
});

// Mark all notifications as read
router.patch('/read-all', requireAuth, async (req, res) => {
  const userId = req.user!.sub;

  try {
    await notificationService.markAllAsRead(userId);
    return res.json({ success: true, message: 'All notifications marked as read' });
  } catch (error) {
    console.error('Failed to mark all notifications as read:', error);
    return res.status(500).json({ error: 'Failed to mark notifications as read' });
  }
});

export default router;