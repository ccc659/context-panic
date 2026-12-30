# Prompt Panic! — Engineering & QA Rules

## 1. Architecture Boundaries
- **Core Logic Decoupling**: `src/core/` (GameStore, DeskFSM, SlopGenerator) MUST have zero Phaser Scene / DOM dependencies so all mechanics and math can be unit-tested with Vitest.
- **Locked Files**: Once `src/config/balance.ts` and `src/core/DeskFSM.ts` pass Vitest, do NOT modify their core formulas without explicit user approval.
- **Single-Window Scope**: Only implement files explicitly listed in the current Sprint prompt. Do not pre-build future Sprint features.

## 2. Hard Technical Redlines
- **Zero External Requests**: No Google Fonts, no external CDNs, no remote images/audio. Use system monospace fallback stack + local bundled assets + Web Audio API synthesis.
- **Delta-Time Only**: NEVER use `setTimeout` or `setInterval` for gameplay timers, cooldowns, locks (`/compact`, `/handoff`, `429`), or animations. Everything must advance strictly via Phaser `delta` (ms) so 144Hz/165Hz displays and tab-switch pausing work reliably.
- **Safe Storage**: All persistence must go through `src/platform/SafeStorage.ts` (`try/catch` with in-memory fallback for Incognito / WebViews).
- **Build Target Switch**: Support `VITE_BUILD_TARGET=web | portal` cleanly via `src/platform/PlatformAdapter.ts`.
- **Naming Redline**: NEVER use real AI lab names, real model names, or the abbreviation "PUA". Always use `YELL`, `TIP`, `STOP`, and fictional archetypes (`Route-5`, `Whale-R`, `Sir Sycophant`, `Elem-G`, `Suite-Q`, `4-bit Gremlin`).

## 3. Visual & Responsive Rules (Neo-Brutalist Agent Ops)
- **Dual Theme**: Default High-Contrast Light (`#F4F4F0` bg, `#FFFFFF` cards, `2px solid #111111` borders, hard drop shadows) + 1-click toggle to Dark IDE (`#0D1117` bg, `#161B22` cards, `#30363D` borders).
- **Dual Responsive Layout**:
  - Desktop `16:9` (must remain readable down to `800×450`, all gameplay text `>= 11px`): horizontal `4×1` agent panes (2 active on Mon, 3 on Tue, 4 on Wed–Fri).
  - Mobile `9:16` (`390×844` baseline): `2×2` grid + bottom thumb command bar. Zero drag-and-drop; 1-tap actions only.
- **Mute-First Juice**: Every state change (`YELL`, `429`, `Context Rot >= 75%`, `Server Busy`) must have unmistakable visual feedback (card shake, red pulse border, burst markers, CRT noise).

## 4. Mandatory Self-Inspection Before Delivery
Before reporting any Sprint complete, ALWAYS execute and verify:
1. `npm run build` succeeds with zero TypeScript errors and bundle size `< 2.5MB`.
2. `npx vitest run` passes 100% of unit tests.
3. Launch local preview (`npm run dev`), inspect live rendering and zero console errors across BOTH:
   - Desktop viewport (`1280×720` and minimum `800×450`)
   - Mobile Android viewport (`390×844` / `360×800`)
4. Fix any overlap, clipped text, or broken click area before handing over.
