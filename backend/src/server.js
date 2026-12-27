import http from 'http';
import { createApp } from './app.js';
import { initSocket } from './socket/index.js';
import config from './config/index.js';
import { startScorePoller, stopScorePoller } from './scores/poller.js';
import { startLivePoller, stopLivePoller } from './live/poller.js';

export function createServer() {
  const app = createApp();
  const httpServer = http.createServer(app);
  initSocket(httpServer);
  return httpServer;
}

export function startLiveServices() {
  startScorePoller();
  if (config.legacyFeatures) startLivePoller();
}

export function stopLiveServices() {
  stopScorePoller();
  stopLivePoller();
}
