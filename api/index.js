// Vercel Serverless Function entry point for NEXUS EXIT API
// This is a minimal adapter - full API logic lives in server/server.mjs
// For production, use a dedicated API host (Railway, Fly.io, Render) with the full server/server.mjs
// or migrate to Turso (libSQL) / Neon / PlanetScale for serverless SQLite.

import { createServer } from 'http';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// This is a placeholder - Vercel serverless functions have different constraints:
// - No persistent connections
// - No background jobs/schedulers
// - 10s/60s timeout limits
// - Stateless (no in-memory state)

// For local development, use: npm run server (full server/server.mjs)
// For Vercel deployment, use a dedicated API host with server/server.mjs
// or migrate to a serverless-compatible database (Turso, Neon, PlanetScale)

export default function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Tenant-Id, Idempotency-Key');
  
  if (req.method === 'OPTIONS') {
    return res.status(204).end();
  }

  // Health check endpoint
  if (req.url === '/api/v1/health' && req.method === 'GET') {
    return res.status(200).json({
      status: 'ok',
      message: 'NEXUS EXIT API - Serverless placeholder',
      note: 'Full API requires dedicated host with persistent SQLite. See server/server.mjs for local development.',
      deployment: 'serverless-placeholder',
      timestamp: new Date().toISOString()
    });
  }

  // Return 501 for unimplemented endpoints in serverless mode
  return res.status(501).json({
    error: 'Not implemented in serverless mode',
    message: 'This is a placeholder. Deploy the full API (server/server.mjs) to Railway, Fly.io, Render, or similar.',
    docs: 'https://github.com/your-org/nexus-exit-api'
  });
}