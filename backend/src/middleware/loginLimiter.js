import { AppError } from '../utils/errors.js';

const WINDOW_MS = 15 * 60_000;
const MAX_FAILURES = 10;
const failures = new Map();

/** Blocks an address for a while after repeated failed logins. */
export function loginLimiter(req, res, next) {
  const now = Date.now();
  for (const [ip, entry] of failures) if (entry.resetAt <= now) failures.delete(ip);

  const entry = failures.get(req.ip);
  if (entry && entry.count >= MAX_FAILURES) {
    return next(new AppError(429, 'Too many failed logins. Try again in 15 minutes.'));
  }
  res.on('finish', () => {
    if (res.statusCode === 401) {
      const current = failures.get(req.ip) ?? { count: 0, resetAt: now + WINDOW_MS };
      current.count += 1;
      failures.set(req.ip, current);
    } else if (res.statusCode < 400) {
      failures.delete(req.ip);
    }
  });
  return next();
}
