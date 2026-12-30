# NexaDev

**NexaDev** is a local-first, iPhone-optimized Progressive Web App (PWA) development workspace designed for **iOS Safari** and standalone Home Screen mode.

This Milestone 1 build establishes a fast, offline-capable foundation using **React**, **TypeScript**, **Tailwind CSS**, **Dexie.js (IndexedDB)**, **CodeMirror 6**, and **JSZip**, alongside honest, modular shells for future Terminal, AI Agent, GitHub, Skills/MCP, and Video Studio integrations.

---

## What Works Today (Milestone 1)

- **Responsive iPhone-First Shell**: Safe-area padding (`viewport-fit=cover`), compact header, **4 primary bottom tabs** (`Dashboard`, `Projects`, `Editor`, `More`), slide-up `More` sheet on mobile, and a collapsible sidebar on desktop/tablet.
- **Dashboard**: Live IndexedDB project/file counts, workspace byte usage, browser connectivity state, recent edited files that jump straight into the editor, and an in-app install prompt / iOS Safari Add-to-Home-Screen guide.
- **Project Manager**: Create projects (`Web starter`, `TypeScript`, `Blank`), search and sort, rename, edit descriptions, duplicate, export full folder trees as `.zip`, import `.zip` archives safely, and delete with confirmation dialogs.
- **Local File Manager**: Recursive folders inside IndexedDB with create, rename, move across folders (with cascading path updates), delete, multi-file upload from the iOS Files app, and single-file download.
- **CodeMirror 6 Editor**: Custom Obsidian Carbon + Electric Cyan theme, syntax highlighting (`TypeScript/JS/JSX/TSX`, `HTML`, `CSS`, `JSON`, `Markdown`, `Python`), multiple open tabs, line numbers, code folding, auto-indentation, built-in Search & Replace panel, client-side formatting (strict JSON pretty-print and whitespace/brace normalization), `Cmd/Ctrl+S` shortcut, and debounced auto-save to IndexedDB.
- **Offline Persistence & Settings**: Automatic restoration of open tabs, active project, expanded folders, and editor preferences (`fontSize`, `tabSize`, `wordWrap`, `lineNumbers`, `autoSaveMs`, deletion confirmations) after page refreshes. Includes full JSON workspace backup export, storage quota readout (`navigator.storage.estimate()`), starter project re-seed, and full workspace reset.
- **Tool Permission Policies**: Working local `Ask / Allow / Deny` permission toggles stored in IndexedDB under **Tools → Skills & MCP** to govern future agents and external plugins.
- **PWA & Offline Shell**: Web App Manifest (`standalone`), PNG icons (`192x192`, `512x512`, maskable `512x512`, `180x180` iOS `apple-touch-icon.png`), Workbox service worker precaching via `vite-plugin-pwa`, offline banner, and guided iOS installation modal.

---

## Modular Shells (Not Yet Connected)

These modules intentionally present honest architectural specs rather than fake shells or simulated outputs:

| Module | Status | What Is Required Next |
| --- | --- | --- |
| **Terminal** | Shell only | Planned local virtual FS commands plus `xterm.js` connected via authenticated WebSocket to an external Linux container/VPS. Browser apps cannot run native bash/node/python/git. |
| **AI Agents** | Shell only | Server-side proxy routes (`/api/ai/*`) and backend environment secrets for Google Gemini (`GEMINI_API_KEY`), OpenCode, Claude, OpenAI Codex, or compatible APIs. |
| **GitHub** | Shell only | Secure OAuth flow with tokens managed exclusively on the backend (never in frontend code). |
| **Skills & MCP** | Policies active / plugins planned | Server-backed MCP transport client with explicit user confirmation per tool scope. |
| **Video Studio** | Shell only | Paid external video generation API credentials, backend job polling, and media hosting. |

---

## Local Storage Schema (Dexie.js / IndexedDB)

Database name: `nexadev_workspace_v1`

- **`projects`**: `id`, `name`, `description`, `template`, `createdAt`, `updatedAt`
- **`nodes`**: `id`, `projectId`, `parentId`, `name`, `path`, `kind` (`file` | `folder`), `content`, `language`, `sizeBytes`, `createdAt`, `updatedAt`
- **`settings`**: Editor font size, tab width, word wrap, line numbers, auto-save delay, sidebar collapse, confirm-before-delete, starter seed flag
- **`editorSession`**: Active project ID, active file ID, open tab IDs, expanded folder IDs
- **`toolPolicies`**: Capability permission rules (`ask` | `allow` | `deny`)

> **iOS Safari Note**: A browser app cannot freely browse arbitrary folders on iOS. Use **Import files**, **Import ZIP**, and **Export ZIP** to move code between NexaDev and the iOS Files app. iOS Safari also isolates storage between regular Safari tabs and Home Screen standalone PWAs.

---

## Security Design

- Zero API keys, OAuth tokens, or remote credentials are accepted into or stored in browser storage (`localStorage`, `sessionStorage`, or IndexedDB).
- Strict filename, folder-name, and ZIP entry validation blocks path traversal (`..`), absolute paths, control bytes, oversized files (>2 MB per text file, >15 MB extracted archive), and binary uploads.
- Destructive actions use in-app confirmation modals rather than native `window.alert` / `window.confirm`.
- Future AI agent file writes, terminal execution, GitHub pushes, and network requests default to `Ask` or `Deny`.

---

## Scripts

```bash
npm run dev     # Start Vite dev server
npm run lint    # Type-check with TypeScript (tsc --noEmit)
npm run build   # Production build + PWA service worker generation
npm run preview # Preview production build locally
```
