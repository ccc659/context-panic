# Context Panic! — Multi-Platform Deployment Guide

## 1. Custom Domain Setup (`VITE_SITE_URL`)
Default canonical / OG / sitemap URL is `https://contextpanic.com`.
If you deploy to another domain (e.g. `https://contextpanic.gg`), set `VITE_SITE_URL` at build time and update the 3 static URLs in `public/robots.txt`, `public/sitemap.xml`, and `public/llms.txt`.

## 2. Cloudflare Pages (Recommended Primary Web Host)
- **Build command**: `npm run build`
- **Build output directory**: `dist`
- **Environment variables**:
  - `VITE_BUILD_TARGET=web`
  - `VITE_SITE_URL=https://contextpanic.com`
- `public/_headers` is copied automatically to `dist/_headers` for immutable asset caching & security headers.
- Or deploy directly via Cloudflare CLI (`cf` / `wrangler pages deploy dist`).

## 3. itch.io (HTML5 Browser Game Distribution)
1. Run `npm run pack:itch` -> builds `dist-itch/` with relative paths (`base: './'`, pure fullscreen portal mode hiding the webpage footer guide) and packs `context-panic-itch.zip`.
2. In your itch.io project dashboard:
   - **Kind of project**: HTML
   - Upload `context-panic-itch.zip` and check **"This file will be played in the browser"**.
   - **Viewport dimensions**: `1280 × 720` (enable **Mobile friendly** + **Fullscreen button**).
   - **Cover image**: upload `public/og-image.png`.
3. **Automated updates via `butler`** (installed at `D:\Tools\butler\butler.exe`):
   ```powershell
   butler login
   $env:ITCH_TARGET="<your-itch-username>/context-panic:html5"
   npm run deploy:itch
   ```

## 4. Google Cloud Run (Optional Container Host)
```bash
gcloud run deploy context-panic \
  --source . \
  --region us-central1 \
  --allow-unauthenticated
```
Or build locally with a custom domain:
```bash
docker build --build-arg VITE_SITE_URL=https://contextpanic.com -t context-panic .
docker run -p 8080:8080 context-panic
```
Health check endpoint: `GET /healthz` -> `200 ok`.
