# ChemFlow Lite

ChemFlow Lite is a full-stack-ready manufacturing operations app for production, inventory, BOM, COA, dispatch, and purchase workflows.

## GitHub Pages deployment

This repository is configured for static export on GitHub Pages.

### 1) Set repository Pages source
- Go to **Settings → Pages**.
- Under **Build and deployment**, choose **GitHub Actions**.

### 2) Push to `main`
- The workflow `.github/workflows/deploy-gh-pages.yml` will run automatically.
- It builds with `next build` (`output: export`) and publishes the `out/` folder.

### 3) Configure optional automation webhook
- In **Settings → Secrets and variables → Actions → Variables**, add:
  - `NEXT_PUBLIC_N8N_WEBHOOK_URL` (optional)
- Dispatch events will POST directly from the browser to this URL.

## Local development

```bash
npm install
npm run dev
```

## Notes about Pages mode

- GitHub Pages hosts static assets only.
- The app uses browser `localStorage` as its runtime data store in Pages mode, seeded from `data/db.json`.
- The existing Next.js API routes remain in the codebase for future non-static hosting/SaaS deployment (e.g., Vercel + DB).
