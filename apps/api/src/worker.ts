/** Cloudflare Worker entry: /api/* goes to Hono; everything else is the web build (wrangler.jsonc assets). */
import { createApp } from './app.ts';

export default createApp();
