# NEXUS EXIT — Introduction Page

Interactive introduction page built from `NEXUS_EXIT_Autonomous_Product_Retirement_PRD.docx` and `NEXUS_EXIT_AI_Engineering_Design_Pack.docx` (v1.0). Plan/design: `NEXUS_EXIT_Introduction_Page_Plan_and_Design.md`.

## Quick Start (Local)

```bash
npm install
npm run dev:all    # starts both frontend (5173) + API (8787)
# or separately:
# npm run dev      # frontend → http://localhost:5173
# npm run server   # API → http://localhost:8787
```

Then open http://localhost:5173 → click **"Open workspace →"** for the 9-screen workspace.

## What's on the page

Hero (safety boundary) · Problem table · **Traditional vs Agentic comparison** · 9-stage workflow stepper · 11-agent explorer · ROS/RRS scoring simulator with hard blockers · dependency-graph example · governance tiers 0–4 · personas & asset classes · failure modes · labelled mock dashboard + redrawn architecture · closure-certificate example (RETC-2026-00421) · roadmap & Final Gate.

Click **“Open workspace →”** for page 2: the 8 product screens (Portfolio Dashboard, Asset Dossier, Dependency Galaxy, Case Builder, Transition Cockpit, Execution Control Room, Data Archive & Records, Closure & Audit Center) plus a **Connectors** screen (sync/preview mock CMDB/cloud/ITSM/APM adapters into your tenant catalog, with provenance in the dossier) in `src/Workspace.jsx`. All workspace data is illustrative mock and execution is simulated in-browser only — no real systems are touched.

Stack: React + Vite, vanilla CSS, hand-drawn SVG diagrams, no other dependencies. Dashboard figures are the design pack's mock/illustrative values, labelled as such on the page.

## API Server (`server/server.mjs`)

Full REST API implementing the Design Pack `/api/v1` surface:
- Assets, cases, plans, rehearsals, approvals, evidence, certificates
- Connectors (CMDB/cloud/ITSM/APM mock adapters with sync/merge)
- Scheduled sync, freshness alerts, alert history
- Per-tenant SHA-256 audit chain, JWT/API-key auth
- SQLite persistence (`server/data.db`), incremental writes, boot-time migration

```bash
npm run server   # http://localhost:8787 — dependency-free node:http + SQLite
curl localhost:8787/api/v1/health
curl -H "Authorization: Bearer demo-dev-key" "localhost:8787/api/v1/assets?lifecycle=Candidate"
```

## Vercel Deployment (Frontend Only)

The frontend deploys to Vercel; the API needs separate hosting (SQLite needs persistent storage).

### 1. Push to GitHub
```bash
git add .
git commit -m "Deploy to Vercel"
git push origin main
```

### 2. Import in Vercel
1. Go to [vercel.com/new](https://vercel.com/new)
2. Import your GitHub repo
3. Vercel auto-detects Vite → Framework: **Vite**, Build: `npm run build`, Output: `dist`
4. Add Environment Variables:
   - `VITE_API_BASE` = `https://your-api-domain.com/api/v1` (your API host)
   - `VITE_API_KEY` = `your-production-api-key`
6. Deploy

### 3. API Hosting (Required)
The frontend needs a real API backend. The SQLite-based `server/server.mjs` needs a persistent host:

| Platform | Best For | Notes |
|----------|----------|-------|
| **Railway** | Easiest SQLite hosting | `railway up` → auto-detects Node, persists `data.db` |
| **Fly.io** | Global, Docker-based | `fly launch` → `fly volumes create data --size 1` |
| **Render** | Simple web services | Persistent disk add-on for `data.db` |
| **Hetzner/Contabo VPS** | Cheapest full control | systemd service, nginx reverse proxy |

**Serverless Alternative:** Replace SQLite with Turso (libSQL), Neon, or PlanetScale for Vercel-native deployment.

The `api/index.js` is a serverless placeholder — deploy the full `server/server.mjs` to one of the above.

## Available Scripts

```bash
npm install              # Install dependencies
npm run dev              # Frontend dev server (Vite)
npm run server           # API server (SQLite)
npm run dev:all          # Both servers concurrently
npm run build            # Production build (dist/)
npm run preview          # Preview production build
npm run test             # Unit tests (Vitest)
npm run test:watch       # Unit tests watch mode
npm run test:coverage    # Coverage report
npm run e2e              # E2E tests (Playwright)
npm run e2e:ui           # Playwright UI mode
npm run lint             # ESLint
npm run format           # Prettier
```

## Project Structure

```
├── src/                 # Frontend (React + Vite)
│   ├── App.jsx          # Introduction page
│   ├── Workspace.jsx    # 9-screen workspace
│   ├── main.jsx         # Entry point
│   └── *.css            # Styles
├── server/
│   └── server.mjs       # Full API server (SQLite, JWT, connectors, audit)
├── api/
│   └── index.js         # Vercel serverless placeholder
├── e2e/                 # Playwright E2E tests
├── test/                # Vitest unit tests
├── .github/workflows/   # CI/CD pipeline
├── vercel.json          # Vercel config
└── vite.config.js       # Vite config (env, proxy, build)
```

## Architecture Decisions

See `DESIGN_DECISIONS.md` for 56 documented decisions (D1–D56) covering:
- Stack choices (React/Vite, SQLite, zero-dep server)
- Security (per-tenant audit chain, JWT/API-key, role-gated approvals)
- Persistence (incremental writes, boot-time migration, full-sync escape hatch)
- Read/write model retirement (phases 1 & 2 verified by external deletion + restart tests)

## CI/CD Pipeline

`.github/workflows/ci.yml` runs on every PR:
1. **lint-and-test** → ESLint + Vitest (unit) + coverage
2. **e2e** → Playwright (Chromium/Firefox/WebKit)
3. **build** → Production build + artifact upload
4. **api-smoke** → Health, assets, audit chain against running API

## License

MIT — see LICENSE file.