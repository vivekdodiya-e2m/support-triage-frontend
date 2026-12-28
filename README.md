# SupportFlow AI — Frontend

React + Vite dark-mode frontend for **SupportFlow AI (Project #22: Support Triage Team)**. Provides a strictly authenticated workspace with **Dashboard**, **Conversations**, **Handoffs**, **Tickets**, and a persistent **Customer Chat / Chatbot** interface connected to the FastAPI backend.

> **Live Frontend (Vercel):** https://support-triage-frontend.vercel.app  
> **Live Backend (Railway):** https://support-triage-backend-production-3cee757b.up.railway.app  
> **Backend Repository & Full Documentation:** https://github.com/vivekdodiya-e2m/support-triage-backend  
> **Engineering Decisions (`DECISIONS.md`):** located in `support-triage-backend/DECISIONS.md`

---

## Features

- **Strict Authentication Gate**: Workspace views and chat are hidden until signed in via **Log In** (`customer`, `agent`, `admin`) or **Sign Up** (new customer registration).
- **Dashboard**: KPI cards (`Total Conversations`, `Active Conversations`, `AI Resolved`, `Human Escalations`), 7-day activity chart, specialist agent status, and recent conversations.
- **Conversations**: Search bar, status filter (`Active`, `Escalated`, `AI Resolved`), and slide-over timeline drawer with highlighted `HANDOFF` badges (violet for specialist transfers, amber for `human` escalations).
- **Handoffs**: 2-column grid displaying cross-conversation routing reasons, context summaries, and quick links to the conversation timeline.
- **Tickets**: Concise summary previews, structured detail drawer, and inline persistent controls for **Priority** (`low`, `normal`, `high`, `urgent`), **Assigned Team** (`human_support`, `billing_team`, `tech_ops`, `sales_team` — admin only), and **Status** (`open`, `resolved`).
- **Persistent Chatbot & Sidebar Recent Chats**: Scoped `localStorage` persistence per user, sidebar recent chats switcher, `+ New Chat`, auto-scroll, Markdown table/bold/code rendering (`src/components/FormattedText.jsx`), and automatic `429`/`503` retry with live countdown and spinning loader.

---

## Tech Stack

- React 19, Vite 8, JavaScript
- React Router DOM (`BrowserRouter` + `vercel.json` SPA rewrites)
- Axios (Bearer JWT request interceptor)
- Lucide React icons

---

## Project Structure

```text
support-triage-frontend/
├── .github/workflows/ci.yml       # Runs npm ci && npm run build
├── src/
│   ├── components/
│   │   └── FormattedText.jsx      # Renders markdown tables, bold, and inline code
│   ├── pages/
│   │   ├── AgentConsole.jsx       # Auth gate, sidebar, Dashboard/Conversations/Handoffs/Tickets
│   │   └── CustomerChat.jsx       # Standalone & embedded chat with retry UX and persistence
│   ├── services/
│   │   └── api.js                 # Axios client, auth helpers, API functions
│   ├── App.jsx                    # Routes (/console, /chat, fallback redirect)
│   ├── index.css                  # Dark-mode SupportFlow AI design system
│   └── main.jsx
├── Dockerfile                     # Multi-stage Node build + Nginx
├── vercel.json                    # SPA rewrite for /console and /chat
└── package.json
```

---

## Environment Variables

Create `.env` in `support-triage-frontend/` (never commit `.env` or put secret keys in `VITE_*` variables):

```env
VITE_API_BASE_URL=http://127.0.0.1:8000
```

Restart Vite after editing `.env`.

---

## Local Development

```powershell
cd support-triage-frontend
npm.cmd install
npm.cmd run dev
```

*(Use `npm.cmd` on Windows PowerShell if `npm.ps1` is blocked by execution policy.)*

### Build & Lint

```powershell
npm.cmd run build
npm.cmd run lint
```

---

## Deployment (Vercel)

1. Import `support-triage-frontend` into Vercel (**Framework Preset:** Vite).
2. Add environment variable `VITE_API_BASE_URL` = `https://support-triage-backend-production-3cee757b.up.railway.app` (**Production and Preview**).
3. Deploy — `vercel.json` automatically rewrites `/console` and `/chat` to `index.html`.
