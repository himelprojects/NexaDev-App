# NexaDev M1 — iPhone 12 mini Deployment & Manual Testing Guide

This guide covers deploying the NexaDev Milestone 1 production build over HTTPS, installing it on an **iPhone 12 mini** via iOS Safari, and running a real-world verification pass.

---

## 1. HTTPS Hosting Requirements

- **HTTPS is mandatory**: iOS Safari only registers Service Workers and enables Home Screen standalone PWA behavior on secure `https://` origins (never plain `http://`).
- **Build command**: `npm run build`
- **Output directory**: `dist/`
- **SPA fallback**: All navigation routes should fall back to `/index.html`.
- **Service worker headers**: Serve `/sw.js` with `Cache-Control: no-cache, no-store, must-revalidate` and `/manifest.webmanifest` with `Content-Type: application/manifest+json; charset=utf-8`.
- **Included configs**:
  - `public/_headers` (copied into `dist/_headers` for Cloudflare Pages / Netlify)
  - `vercel.json` (rewrites + headers for Vercel)
  - Or publish directly from Google AI Studio to get an HTTPS production URL immediately.

> Note: Service worker registration is intentionally enabled only in production builds (`import.meta.env.PROD`), not in Vite dev preview.

---

## 2. Installing NexaDev on iPhone 12 mini (iOS Safari)

1. Deploy `dist/` to your HTTPS URL (or use your published HTTPS app URL).
2. Open the HTTPS URL in **Safari** on your iPhone 12 mini (do not use an in-app browser).
3. Wait 2–3 seconds on first load while the service worker caches the app shell.
4. Tap the **Share** icon (square with upward arrow) in Safari's bottom toolbar.
5. Scroll down the Share sheet and tap **Add to Home Screen**.
6. Confirm the name reads **NexaDev** and the icon shows the obsidian/cyan monogram.
7. Tap **Add** in the top-right corner.
8. Close the Safari tab and launch **NexaDev** from your Home Screen icon.

> **Important iOS Storage Note**: iOS Safari isolates IndexedDB storage between regular Safari tabs and Home Screen standalone PWAs. Create or import your working projects **after** launching from the Home Screen icon.

---

## 3. Manual Verification Checklist (iPhone 12 mini — 375×812)

Check off each item on the physical device:

### A. Layout & Safe Areas
- [ ] Top header clears the notch (`env(safe-area-inset-top)`) with no clipped title.
- [ ] Bottom 4-tab bar (`Dashboard`, `Projects`, `Editor`, `More`) clears the Home Indicator (`env(safe-area-inset-bottom)`).
- [ ] **More** sheet slides up cleanly with `Terminal`, `AI Agents`, `Tools`, `Settings`, and grab handle visible.
- [ ] No unintended horizontal page scrolling on any view.
- [ ] All buttons and file-tree `···` triggers tap comfortably without mis-taps.

### B. Forms & iOS Keyboard
- [ ] Tapping **Projects → Filter**, **New project**, **New file/folder**, **Rename**, **Move**, or **Settings → Auto-save delay** does **not** trigger Safari auto-zoom.
- [ ] Soft keyboard opens over CodeMirror without permanently trapping scroll or hiding the tab bar after closing.

### C. Local Storage & Persistence
- [ ] `nexadev-starter` loads automatically on first launch.
- [ ] Create a new project (`Web starter` or `TypeScript`), add a nested folder and file, and edit the file.
- [ ] Confirm the save indicator transitions from `Unsaved` / spinner to `Saved` checkmark.
- [ ] Immediately swipe-kill / reload NexaDev inside the Editor — confirm the app reopens in **Editor** with the same project, open tabs, and latest edits intact.
- [ ] Switch between two projects via the Editor dropdown and via **Projects** — confirm edits are preserved and each project remembers its open tabs.

### D. CodeMirror 6 Editing
- [ ] Open 2+ tabs, edit both, and confirm Undo/Redo affects only the active tab.
- [ ] Switch tabs and verify cursor position stays independent per tab.
- [ ] Test **Find & Replace** toolbar icon (`Search`).
- [ ] Test **Format** icon on a `.json` file (valid & invalid) and a `.ts` / `.js` file with an `else` block.

### E. Rename, Move, Delete & Tool Permissions
- [ ] Rename a file and verify its tab title and syntax highlighting update (e.g. `.txt` → `.ts`).
- [ ] Move a file into a nested folder and confirm its path updates.
- [ ] Delete an active file and confirm no false save-error toast appears.
- [ ] Toggle permissions under **Tools → Skills & MCP** (`Ask / Allow / Deny`) and confirm changes survive reload.

### F. ZIP Export & Import via iOS Files
- [ ] Export `nexadev-starter` as `.zip` and confirm it saves into the **Files** app.
- [ ] Import that `.zip` back into NexaDev and verify nested folders (`src/`, `src/utils/`, `docs/`) and file contents match exactly.
- [ ] Confirm importing a non-ZIP / corrupted `.zip` file shows a clear error toast.

### G. Offline Launch (Airplane Mode)
- [ ] Load NexaDev online once from the Home Screen icon so the service worker finishes activating.
- [ ] Enable **Airplane Mode** (Wi-Fi & cellular off).
- [ ] Force-close NexaDev and reopen it from the Home Screen icon.
- [ ] Confirm the app shell loads, the amber **Offline mode** banner displays, and existing IndexedDB projects remain readable and editable.
- [ ] Confirm edits made offline persist after force-closing and reopening while still offline.

---

## 4. Known M1 Scope Boundaries
- No unrestricted access to the iOS filesystem — move files using ZIP or single-file import/export.
- **Terminal**, **AI Agents**, **GitHub**, **MCP plugins**, and **Video Studio** are honest architectural shells awaiting future backend proxy routes, OAuth, or external infrastructure.
