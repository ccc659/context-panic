# Context Panic! — AI Agent Ops Arcade

[![Play Live](https://img.shields.io/badge/PLAY_LIVE-context--panic.pages.dev-FF5A1F?style=for-the-badge)](https://context-panic.pages.dev/)

![Context Panic! Cover](./public/og-image.png)

> **Play instantly in your browser (Free · Zero Login · No API Key):**  
> 👉 **[https://context-panic.pages.dev/](https://context-panic.pages.dev/)**

### Live Gameplay Preview (Light & Dark IDE Themes)

![Context Panic! Live Gameplay](./media/context-panic-demo.gif)

**Context Panic!** is a fast-paced Neo-Brutalist HTML5 browser arcade game about managing parallel AI coding agents during chaotic 45-second shifts. Hit your daily KPI bounty target before **Context Rot** crosses the **75% Redline** and melts production into **Slop**.

---

## Core Gameplay Loop

1. **Run Parallel Desks** — Manage fictional AI agents (**Route-5**, **Whale-R**) on live client tickets (`Rush Client`, `Scope Creep`, `Senior Dir`).
2. **Respect the 75% Redline** — Context Rot climbs passively and spikes `+20%` whenever you **`[1] YELL`** for a `1.8x` speed boost. Crossing **75%** halves speed, forces **100% SLOP**, and turns `/handoff` dirty.
3. **Govern Context Before It Melts**:
   - `/compact (-6 Quota)` — Keeps 100% progress and cuts Rot by 50% (floor 30%), with a 35% **Amnesia** risk. Running it twice on the same ticket explodes Rot to **100%**!
   - `/handoff (-14 Quota)` — Keeps 90% progress; clean (`<75%` → `15%` Rot) or dirty (`≥75%` → `60%` Rot + inherited bug).
   - `/clear (0 Quota)` — Resets Rot to `0%` for free, discarding the active ticket.
4. **Survive Production Faults**:
   - **SLACKING** → `[1] YELL` (fast, `+20%` Rot) or `[2] TIP` (`-8` Quota, `+0%` Rot).
   - **SERVER BUSY** → Smash `↻ RETRY` 3 times to wake Whale-R.
   - **99.9% OVER-OPT LOOP** → Hit `[3] STOP` to cut cleanly.
   - **CONFIDENT SLOP** → Hit `✕ TRASH (-40%)` on strict clients, or ship only to Rush Clients.
5. **Protect Shared 5H Quota** — Hit `0` quota and every desk auto-downgrades to the chaotic **4-bit Gremlin** (`0` burn, `70%` Slop). Earn 4 paid deliveries to unleash **`[SPACE] ALL HANDS!`** (3s zero-quota sprint).

---

## Technical Highlights

- **Zero External Requests** — 100% self-contained static bundle: system monospace typography, procedural Web Audio API retro SFX synth (`src/audio/SoundEngine.ts`), and local assets only.
- **Strictly Delta-Time Driven** — Zero `setTimeout` / `setInterval` timers in gameplay state (`src/core/`), decoupled cleanly from Phaser/DOM and unit-tested with Vitest.
- **Dual Theme & Dual Responsive Layout** — 1-click switch between High-Contrast Light & Dark IDE themes; adapts across desktop (`1280×720` down to `800×450`) and mobile portrait (`390×844` / `360×800`).
- **Multi-Platform Ready** — Builds cleanly for Web (Cloudflare Pages / Google Cloud Run) and relative-path Portal bundles (`itch.io`).

---

## Local Development & Build

```bash
npm install
npm run dev          # Local preview at http://localhost:5173
npm test             # Run Vitest unit tests (DeskFSM, GameStore, SafeStorage)
npm run build        # Production web build -> dist/
npm run pack:itch    # Relative-path portal build -> dist-itch/ & context-panic-itch.zip
```

See [DEPLOY.md](./DEPLOY.md) for Cloudflare Pages, itch.io, and Google Cloud Run instructions.
