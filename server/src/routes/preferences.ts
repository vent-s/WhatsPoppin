import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { requireAuth } from '../middleware/auth';

const router = Router();

const UpdatePreferencesSchema = z.object({
  emailNotifications: z.boolean().optional(),
  pushNotifications: z.boolean().optional(),
  allowDirectMessages: z.boolean().optional(),
  showOnlineStatus: z.boolean().optional(),
  privateProfile: z.boolean().optional(),
  theme: z.string().optional(),
  language: z.string().max(10).optional()
});

// Get user preferences
router.get('/', requireAuth, async (req, res) => {
  const userId = req.user!.sub;

  try {
    let preferences = await prisma.userPreferences.findUnique({
      where: { userId }
    });

    // Create default preferences if they don't exist
    if (!preferences) {
      preferences = await prisma.userPreferences.create({
        data: {
          userId,
          emailNotifications: true,
          pushNotifications: true,
          allowDirectMessages: true,
          showOnlineStatus: true,
          privateProfile: false,
          theme: 'light',
          language: 'en'
        }
      });
    }

    return res.json(preferences);
  } catch (error) {
    console.error('Failed to get preferences:', error);
    return res.status(500).json({ error: 'Failed to get preferences' });
  }
});

// Update user preferences
router.patch('/', requireAuth, async (req, res) => {
  const userId = req.user!.sub;

  const parsed = UpdatePreferencesSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid preferences data', details: parsed.error.issues });
  }

  try {
    // Ensure preferences exist first
    await prisma.userPreferences.upsert({
      where: { userId },
      update: {},
      create: {
        userId,
        emailNotifications: true,
        pushNotifications: true,
        allowDirectMessages: true,
        showOnlineStatus: true,
        privateProfile: false,
        theme: 'light',
        language: 'en'
      }
    });

    // Update with new values
    const updatedPreferences = await prisma.userPreferences.update({
      where: { userId },
      data: parsed.data
    });

    return res.json(updatedPreferences);
  } catch (error) {
    console.error('Failed to update preferences:', error);
    return res.status(500).json({ error: 'Failed to update preferences' });
  }
});

// Reset preferences to default
router.post('/reset', requireAuth, async (req, res) => {
  const userId = req.user!.sub;

  try {
    const defaultPreferences = await prisma.userPreferences.upsert({
      where: { userId },
      update: {
        emailNotifications: true,
        pushNotifications: true,
        allowDirectMessages: true,
        showOnlineStatus: true,
        privateProfile: false,
        theme: 'light',
        language: 'en'
      },
      create: {
        userId,
        emailNotifications: true,
        pushNotifications: true,
        allowDirectMessages: true,
        showOnlineStatus: true,
        privateProfile: false,
        theme: 'light',
        language: 'en'
      }
    });

    return res.json(defaultPreferences);
  } catch (error) {
    console.error('Failed to reset preferences:', error);
    return res.status(500).json({ error: 'Failed to reset preferences' });
  }
});

// Get privacy settings specifically
router.get('/privacy', requireAuth, async (req, res) => {
  const userId = req.user!.sub;

  try {
    const preferences = await prisma.userPreferences.findUnique({
      where: { userId },
      select: {
        allowDirectMessages: true,
        showOnlineStatus: true,
        privateProfile: true
      }
    });

    if (!preferences) {
      return res.json({
        allowDirectMessages: true,
        showOnlineStatus: true,
        privateProfile: false
      });
    }

    return res.json(preferences);
  } catch (error) {
    console.error('Failed to get privacy settings:', error);
    return res.status(500).json({ error: 'Failed to get privacy settings' });
  }
});

// Update privacy settings specifically
router.patch('/privacy', requireAuth, async (req, res) => {
  const userId = req.user!.sub;

  const PrivacySchema = z.object({
    allowDirectMessages: z.boolean().optional(),
    showOnlineStatus: z.boolean().optional(),
    privateProfile: z.boolean().optional()
  });

  const parsed = PrivacySchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid privacy settings', details: parsed.error.issues });
  }

  try {
    // Ensure preferences exist first
    await prisma.userPreferences.upsert({
      where: { userId },
      update: {},
      create: {
        userId,
        emailNotifications: true,
        pushNotifications: true,
        allowDirectMessages: true,
        showOnlineStatus: true,
        privateProfile: false,
        theme: 'light',
        language: 'en'
      }
    });

    const updatedPreferences = await prisma.userPreferences.update({
      where: { userId },
      data: parsed.data,
      select: {
        allowDirectMessages: true,
        showOnlineStatus: true,
        privateProfile: true
      }
    });

    return res.json(updatedPreferences);
  } catch (error) {
    console.error('Failed to update privacy settings:', error);
    return res.status(500).json({ error: 'Failed to update privacy settings' });
  }
});

// Get notification preferences specifically
router.get('/notifications', requireAuth, async (req, res) => {
  const userId = req.user!.sub;

  try {
    const preferences = await prisma.userPreferences.findUnique({
      where: { userId },
      select: {
        emailNotifications: true,
        pushNotifications: true,
      }
    });

    if (!preferences) {
      return res.json({
        emailNotifications: true,
        pushNotifications: true
      });
    }

    return res.json(preferences);
  } catch (error) {
    console.error('Failed to get notification preferences:', error);
    return res.status(500).json({ error: 'Failed to get notification preferences' });
  }
});

// Update notification preferences specifically
router.patch('/notifications', requireAuth, async (req, res) => {
  const userId = req.user!.sub;

  const NotificationSchema = z.object({
    emailNotifications: z.boolean().optional(),
    pushNotifications: z.boolean().optional()
  });

  const parsed = NotificationSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid notification settings', details: parsed.error.issues });
  }

  try {
    // Ensure preferences exist first
    await prisma.userPreferences.upsert({
      where: { userId },
      update: {},
      create: {
        userId,
        emailNotifications: true,
        pushNotifications: true,
        allowDirectMessages: true,
        showOnlineStatus: true,
        privateProfile: false,
        theme: 'light',
        language: 'en'
      }
    });

    const updatedPreferences = await prisma.userPreferences.update({
      where: { userId },
      data: parsed.data,
      select: {
        emailNotifications: true,
        pushNotifications: true,
      }
    });

    return res.json(updatedPreferences);
  } catch (error) {
    console.error('Failed to update notification preferences:', error);
    return res.status(500).json({ error: 'Failed to update notification preferences' });
  }
});

export default router;