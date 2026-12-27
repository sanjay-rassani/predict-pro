import { Router } from 'express';
import { requireAdmin } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/errorHandler.js';
import * as service from './service.js';

/** Private: everything here needs the admin token. */
export const adminScoreRoutes = Router();
adminScoreRoutes.use(requireAdmin);

adminScoreRoutes.get(
  '/fixtures',
  asyncHandler(async (req, res) => res.json(await service.listFixtures(req.query))),
);
adminScoreRoutes.get(
  '/stats',
  asyncHandler(async (req, res) => res.json({ data: await service.getStats(req.query) })),
);
adminScoreRoutes.get(
  '/predictions',
  asyncHandler(async (_req, res) => res.json({ data: await service.listPredictions() })),
);
adminScoreRoutes.put(
  '/predictions/:matchId',
  asyncHandler(async (req, res) =>
    res.json({ data: await service.savePrediction(req.params.matchId, req.body) }),
  ),
);
adminScoreRoutes.delete(
  '/predictions/:matchId',
  asyncHandler(async (req, res) => {
    await service.deletePrediction(req.params.matchId);
    res.status(204).send();
  }),
);
adminScoreRoutes.delete(
  '/predictions',
  asyncHandler(async (_req, res) => res.json({ data: await service.clearPredictions() })),
);

/** Public: used by the mobile app. Never returns unpublished matches. */
export const feedRoutes = Router();

feedRoutes.get(
  '/matches',
  asyncHandler(async (req, res) => res.json({ data: await service.listFeed(req.query) })),
);
feedRoutes.get(
  '/matches/:id',
  asyncHandler(async (req, res) => res.json({ data: await service.getFeedMatch(req.params.id) })),
);
feedRoutes.get(
  '/goals',
  asyncHandler(async (_req, res) => res.json({ data: await service.listGoals() })),
);
feedRoutes.get(
  '/accuracy',
  asyncHandler(async (_req, res) => res.json({ data: await service.getFeedAccuracy() })),
);
