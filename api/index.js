import { createApp } from '../server.js';

let appPromise = null;

export default async function handler(req, res) {
  if (!appPromise) {
    appPromise = createApp({ isServerless: true, enablePolling: false });
  }
  const app = await appPromise;
  return app(req, res);
}
