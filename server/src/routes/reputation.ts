import { Router } from 'express';
import { requireAuth } from '../middleware/auth';
import { reputationService } from '../services/reputation';

const router = Router();

// Get user's reputation rank
router.get('/users/:userId/rank', requireAuth, async (req, res) => {
  const { userId } = req.params;

  try {
    const reputationData = await reputationService.getUserReputationRank(userId);
    return res.json(reputationData);
  } catch (error: any) {
    return res.status(404).json({ error: error.message });
  }
});

// Get top users by reputation in current university
router.get('/leaderboard', requireAuth, async (req, res) => {
  const { limit = '10' } = req.query;
  const universityId = req.user!.universityId;

  try {
    const topUsers = await reputationService.getTopUsers(
      universityId,
      parseInt(limit as string)
    );
    return res.json({ users: topUsers });
  } catch (error) {
    console.error('Failed to get reputation leaderboard:', error);
    return res.status(500).json({ error: 'Failed to get leaderboard' });
  }
});

// Recalculate user reputation (admin/development endpoint)
router.post('/users/:userId/recalculate', requireAuth, async (req, res) => {
  const { userId } = req.params;

  try {
    await reputationService.recalculateUserReputation(userId);
    return res.json({ success: true, message: 'Reputation recalculated' });
  } catch (error) {
    console.error('Failed to recalculate reputation:', error);
    return res.status(500).json({ error: 'Failed to recalculate reputation' });
  }
});

export default router;