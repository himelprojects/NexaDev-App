# NexaDev — GitHub Pages Deployment Guide

Target repository: **https://github.com/himelprojects/NexaDev-App**  
Expected live URL: **https://himelprojects.github.io/NexaDev-App/**  
Default branch: **`main`**  
Hosting: **GitHub Pages** (free, HTTPS included)  
Package manager / lockfile: **Bun (`bun.lock`)**

> **Security note:** Never upload `.env` files, API keys, passwords, or private tokens to GitHub. Only `.env.example` (which has placeholder values) belongs in the repository.

---

## 1. Enable GitHub Pages (One-Time Setup)

Do this right after uploading your files (or before your first workflow run):

1. Open **https://github.com/himelprojects/NexaDev-App** in Safari on your iPhone.
2. Tap **Settings** (if hidden, tap the **…** menu in the repo tab bar).
3. Scroll to **Code and automation → Pages**.
4. Under **Build and deployment → Source**, choose **GitHub Actions**.
5. Save if prompted.

---

## 2. Upload NexaDev to GitHub From Your iPhone

> **Important Safari limitation:** The GitHub website's **Upload files** screen often skips hidden folders and files (like `.github/workflows/deploy.yml`, `.gitignore`, and `public/.nojekyll`). Make sure `.github/workflows/deploy.yml` exists in your repo after uploading.

### Option A — Easiest on iPhone (GitHub Web + Create Workflow File)

1. Export/download your NexaDev project files (exclude `node_modules/`, `dist/`, `dev-dist/`, and any `.env` files).
2. Open **https://github.com/himelprojects/NexaDev-App** in Safari.
3. Tap **Add file → Upload files** and upload the project files and folders (`src/`, `public/`, `index.html`, `package.json`, `bun.lock`, `tsconfig.json`, `vite.config.ts`, `.env.example`, `README.md`, `DEPLOYMENT_GUIDE.md`, `IPHONE_TESTING_GUIDE.md`).
4. Commit directly to **`main`**.
5. **Verify `.github/workflows/deploy.yml` exists.** If Safari skipped `.github/`, add it directly on GitHub:
   - Tap **Add file → Create new file**.
   - In the filename box, type exactly:
     `.github/workflows/deploy.yml`
   - Paste the exact contents of `.github/workflows/deploy.yml` from this project.
   - Tap **Commit changes…** to **`main`**.
6. Likewise, if `public/.nojekyll` was skipped, tap into `public/`, choose **Add file → Create new file**, name it `.nojekyll`, leave it empty, and commit to **`main`**.

### Option B — Full Git Sync on iPhone (Recommended Long-Term)

Using a native iOS Git app (such as **Working Copy**):
1. Clone `https://github.com/himelprojects/NexaDev-App.git` (`main` branch).
2. Copy the NexaDev project files into the repository folder (excluding `node_modules/`, `dist/`, `dev-dist/`, and any `.env` files — hidden files like `.github/`, `.gitignore`, and `public/.nojekyll` will copy properly).
3. Stage, commit, and push to `main`.

### Option C — Computer Terminal

```bash
git clone https://github.com/himelprojects/NexaDev-App.git
cd NexaDev-App
# Copy all NexaDev files into this folder (do NOT copy node_modules, dist, dev-dist, or .env)
git add .
git commit -m "Prepare NexaDev for GitHub Pages deployment"
git push -u origin main
```

---

## 3. Deploy and Verify the Workflow

Once your files (including `.github/workflows/deploy.yml`) are pushed to `main`, deployment runs automatically.

To monitor or manually run it from your iPhone:
1. Open **https://github.com/himelprojects/NexaDev-App/actions**.
2. Tap **Deploy NexaDev to GitHub Pages**.
3. Wait for both **build** and **deploy** jobs to turn green.
   - To trigger manually anytime, tap **Run workflow → Run workflow** (`main` branch).
4. Once green, open **https://himelprojects.github.io/NexaDev-App/** in **Safari**.

### What the workflow runs
1. Checks out `main`.
2. Sets up Node.js 22 and Bun.
3. Runs `bun install --frozen-lockfile` (uses the existing `bun.lock`).
4. Runs `bunx tsc --noEmit` (TypeScript check).
5. Runs `bun run build` (builds `dist/` with `base: '/NexaDev-App/'`).
6. Uploads `dist/` and deploys via the official GitHub Pages Actions (`configure-pages@v5`, `upload-pages-artifact@v3`, `deploy-pages@v4`).

---

## 4. Install NexaDev on Your iPhone 12 mini

1. Open **https://himelprojects.github.io/NexaDev-App/** in **Safari** (not Chrome or an in-app browser).
2. Wait a few seconds while online so the production service worker caches the app shell.
3. Tap the **Share** button in Safari's bottom toolbar.
4. Scroll down and tap **Add to Home Screen**.
5. Confirm the name is **NexaDev** and tap **Add**.
6. Close Safari and launch **NexaDev** from your Home Screen icon.
7. Run the full offline & persistence checklist in **`IPHONE_TESTING_GUIDE.md`**.

> **Storage note:** iOS Safari isolates IndexedDB storage between regular Safari tabs and Home Screen standalone PWAs. Create or import your working projects after launching from the Home Screen icon.

---

## 5. Known GitHub Pages Limitations

- **Static hosting only:** No Node.js/Express backend runs on GitHub Pages, so future server-side AI proxy routes (`/api/*`), GitHub OAuth, remote Linux terminals, and server-side video APIs require a separate backend host.
- **Custom HTTP headers ignored:** GitHub Pages does not read `public/_headers` or `vercel.json` (those files remain for optional Cloudflare Pages, Netlify, or Vercel hosting). GitHub Pages manages HTTPS, caching, and MIME types automatically.
- **Subpath requirement:** All assets, the PWA manifest (`id`, `start_url`, `scope`, icons), and the service worker navigation fallback are configured for `/NexaDev-App/`. If you ever rename the repository or move to a custom root domain (`/`), update `base` and the `/NexaDev-App/` paths in `vite.config.ts` and `public/404.html`.
- **Single-repo offline cache:** After updating the app via GitHub Actions, reopen NexaDev while online once so the service worker updates cleanly in the background.
