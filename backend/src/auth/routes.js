import { Router } from 'express';
import { asyncHandler } from '../middleware/errorHandler.js';
import { badRequest } from '../utils/errors.js';
import config from '../config/index.js';
import { loginLimiter } from '../middleware/loginLimiter.js';
import * as authService from './service.js';

const router = Router();

router.post(
  '/admin/login',
  loginLimiter,
  asyncHandler(async (req, res) => {
    const { email, password } = req.body ?? {};
    if (!email || !password) {
      throw badRequest('email and password are required');
    }

    const result = await authService.loginAdmin(email, password);
    res.json(result);
  }),
);

if (config.legacyFeatures)
  router.post(
    '/app/login',
    asyncHandler(async (req, res) => {
      const { email, password } = req.body ?? {};
      if (!email || !password) {
        throw badRequest('email and password are required');
      }
      const result = await authService.loginAppUser(email, password);
      res.json(result);
    }),
  );

export default router;
