import Phaser from 'phaser';
import { SoundEngine } from '../audio/SoundEngine';
import {
  BALANCE,
  type FaultType,
  type GovernanceAction,
  type PromptMode,
} from '../config/balance';
import { MONDAY_ROSTER } from '../config/employees';
import type { DeskFSM, DeskState } from '../core/DeskFSM';
import { GameStore, type GamePhase } from '../core/GameStore';
import { safeStorage } from '../platform/SafeStorage';
import { STORAGE_KEYS } from './BootScene';

interface DeskCardRefs {
  slot: HTMLDivElement;
  card: HTMLElement;
  content: HTMLDivElement;
  burstBadge: HTMLDivElement;
  agentName: HTMLSpanElement;
  agentTag: HTMLSpanElement;
  statePill: HTMLSpanElement;
  clientTitle: HTMLSpanElement;
  clientPay: HTMLSpanElement;
  progLabel: HTMLSpanElement;
  progFill: HTMLDivElement;
  rotLabel: HTMLSpanElement;
  rotFill: HTMLDivElement;
  quip: HTMLDivElement;
  inlineActions: HTMLDivElement;
  btnShip: HTMLButtonElement;
  btnTrash: HTMLButtonElement;
  btnRetry: HTMLButtonElement;
  inlineHint: HTMLSpanElement;
}

interface DeskAudioSnapshot {
  state: DeskState;
  fault: FaultType | null;
}

// Dirty-checked DOM mutators: prevent per-frame TextNode destruction & dropped clicks
function setText(el: HTMLElement, next: string): void {
  if (el.textContent !== next) {
    el.textContent = next;
  }
}

function setClassName(el: HTMLElement, next: string): void {
  if (el.className !== next) {
    el.className = next;
  }
}

function setDisplay(el: HTMLElement, next: string): void {
  if (el.style.display !== next) {
    el.style.display = next;
  }
}

function setWidth(el: HTMLElement, next: string): void {
  if (el.style.width !== next) {
    el.style.width = next;
  }
}

function setDisabled(el: HTMLButtonElement, next: boolean): void {
  if (el.disabled !== next) {
    el.disabled = next;
  }
}

function setTitle(el: HTMLElement, next: string): void {
  if (el.title !== next) {
    el.title = next;
  }
}

function toggleClass(el: HTMLElement, cls: string, force: boolean): void {
  if (el.classList.contains(cls) !== force) {
    el.classList.toggle(cls, force);
  }
}

export class OfficeScene extends Phaser.Scene {
  private store: GameStore;
  private soundEngine: SoundEngine;
  private uiRoot: HTMLElement | null = null;
  private fxGraphics: Phaser.GameObjects.Graphics | null = null;
  private fxPhase = 0;

  private theme: 'light' | 'dark' = 'light';
  private muted = false;
  private helpOpen = false;

  // Audio transition tracking
  private prevPhase: GamePhase = 'TITLE';
  private prevDeskSnapshots: DeskAudioSnapshot[] = [];

  // Persistent DOM refs so click handlers never detach mid-frame
  private hudTimer!: HTMLSpanElement;
  private hudKpi!: HTMLSpanElement;
  private hudQuota5hText!: HTMLSpanElement;
  private hudQuota5hFill!: HTMLDivElement;
  private hudQuotaWeekly!: HTMLSpanElement;
  private hudAlertPill!: HTMLSpanElement;
  private btnHelp!: HTMLButtonElement;
  private btnTheme!: HTMLButtonElement;
  private btnMute!: HTMLButtonElement;

  // Single unified governance bar above desks (eliminates jumping & blank gaps)
  private govTargetName!: HTMLSpanElement;
  private govCompact!: HTMLButtonElement;
  private govHandoff!: HTMLButtonElement;
  private govClear!: HTMLButtonElement;

  private deskRefs: DeskCardRefs[] = [];

  private btnYell!: HTMLButtonElement;
  private btnTip!: HTMLButtonElement;
  private tipSub!: HTMLSpanElement;
  private btnStop!: HTMLButtonElement;
  private stopSub!: HTMLSpanElement;
  private btnUlt!: HTMLButtonElement;
  private ultSub!: HTMLSpanElement;

  private titleOverlay!: HTMLDivElement;
  private helpOverlay!: HTMLDivElement;
  private summaryOverlay!: HTMLDivElement;
  private summaryTitle!: HTMLDivElement;
  private summarySub!: HTMLDivElement;
  private summaryEarnings!: HTMLDivElement;
  private summaryKpi!: HTMLDivElement;
  private summaryQuota!: HTMLDivElement;
  private summaryDeliveries!: HTMLDivElement;

  constructor() {
    super({ key: 'OfficeScene' });
    this.store = new GameStore({ dayIndex: 0, roster: MONDAY_ROSTER });
    this.soundEngine = new SoundEngine();
  }

  create(): void {
    this.theme = safeStorage.get(STORAGE_KEYS.theme) === 'dark' ? 'dark' : 'light';
    this.muted = safeStorage.get(STORAGE_KEYS.muted) === 'true';
    this.soundEngine.setMuted(this.muted);
    this.applyTheme();

    this.fxGraphics = this.add.graphics();
    this.uiRoot = document.getElementById('ui-root');
    if (this.uiRoot) {
      this.mountUI(this.uiRoot);
    }

    this.snapshotAudioState();
    this.bindKeyboard();
    this.syncUI();
  }

  update(_time: number, delta: number): void {
    // Clamp frame delta to <= 100ms for reliable tab-switch pausing & 144Hz/165Hz consistency
    const clampedDelta = Math.min(Math.max(delta, 0), 100);
    if (!this.helpOpen) {
      this.store.update(clampedDelta);
      this.fxPhase += clampedDelta * 0.004;
      this.detectAudioTransitions();
      this.renderCanvasFX();
    }
    this.syncUI();
  }

  private snapshotAudioState(): void {
    this.prevPhase = this.store.phase;
    this.prevDeskSnapshots = this.store.desks.map((d) => ({
      state: d.state,
      fault: d.activeFault,
    }));
  }

  private detectAudioTransitions(): void {
    if (this.prevPhase === 'PLAYING' && this.store.phase === 'DAY_SUMMARY') {
      this.soundEngine.playDayEnd(this.store.isKpiMet());
    }
    this.prevPhase = this.store.phase;

    for (let i = 0; i < this.store.desks.length; i++) {
      const desk = this.store.desks[i];
      const prev = this.prevDeskSnapshots[i];
      if (prev) {
        if (desk.state === 'FAULT_STATE' && (prev.state !== 'FAULT_STATE' || prev.fault !== desk.activeFault)) {
          this.soundEngine.playFault(desk.activeFault);
        } else if (desk.state === 'READY_TO_SHIP' && prev.state !== 'READY_TO_SHIP') {
          this.soundEngine.playReady();
        }
      }
      this.prevDeskSnapshots[i] = { state: desk.state, fault: desk.activeFault };
    }
  }

  private renderCanvasFX(): void {
    if (!this.fxGraphics) return;
    this.fxGraphics.clear();

    const width = this.scale.width;
    const height = this.scale.height;

    const anyCriticalRot = this.store.desks.some(
      (d) => d.contextRot >= BALANCE.contextRot.criticalThreshold,
    );

    // Subtle procedural CRT noise bars in Phaser canvas when Context Rot >= 75% or Gremlin active
    if (anyCriticalRot || this.store.gremlinFallbackActive) {
      const alpha = 0.05 + 0.04 * Math.abs(Math.sin(this.fxPhase * 3));
      this.fxGraphics.fillStyle(0xd91e18, alpha);
      for (let y = 0; y < height; y += 28) {
        const offset = Math.floor((Math.sin(this.fxPhase + y) + 1) * 6);
        this.fxGraphics.fillRect(0, y + offset, width, 2);
      }
    }

    // Purple sprint border flash during ALL HANDS!
    if (this.store.ultSprintRemainingSec > 0) {
      const alpha = 0.14 + 0.08 * Math.abs(Math.sin(this.fxPhase * 5));
      this.fxGraphics.lineStyle(8, 0x6d28d9, alpha);
      this.fxGraphics.strokeRect(4, 4, Math.max(0, width - 8), Math.max(0, height - 8));
    }
  }

  private bindKeyboard(): void {
    const kb = this.input.keyboard;
    if (!kb) return;

    kb.on('keydown-ONE', () => {
      if (!this.helpOpen) this.handlePrompt('YELL');
    });
    kb.on('keydown-TWO', () => {
      if (!this.helpOpen) this.handlePrompt('TIP');
    });
    kb.on('keydown-THREE', () => {
      if (!this.helpOpen) this.handlePrompt('STOP');
    });
    kb.on('keydown-SPACE', (ev: KeyboardEvent) => {
      if (this.helpOpen) return;
      ev.preventDefault();
      this.handleAllHands();
    });
    kb.on('keydown-LEFT', () => {
      if (this.helpOpen) return;
      const next =
        (this.store.selectedDeskIndex - 1 + this.store.desks.length) % this.store.desks.length;
      this.handleSelectDesk(next);
    });
    kb.on('keydown-RIGHT', () => {
      if (this.helpOpen) return;
      const next = (this.store.selectedDeskIndex + 1) % this.store.desks.length;
      this.handleSelectDesk(next);
    });
    kb.on('keydown-H', () => this.toggleHelp());
    kb.on('keydown-ESC', () => {
      if (this.helpOpen) this.setHelpOpen(false);
    });
  }

  private handleSelectDesk(index: number): void {
    this.soundEngine.unlock();
    if (this.store.selectedDeskIndex !== index) {
      this.store.selectDesk(index);
      this.soundEngine.playSelect();
      this.syncUI();
    }
  }

  private handlePrompt(mode: PromptMode): void {
    if (this.store.phase !== 'PLAYING') return;
    this.soundEngine.unlock();
    const res = this.store.applyPrompt(this.store.selectedDeskIndex, mode);
    if (res.ok) {
      if (mode === 'YELL') this.soundEngine.playYell();
      else if (mode === 'TIP') this.soundEngine.playTip();
      else this.soundEngine.playStop();
      this.snapshotAudioState();
      this.syncUI();
    }
  }

  private handleGovernance(action: GovernanceAction): void {
    if (this.store.phase !== 'PLAYING') return;
    this.soundEngine.unlock();
    const res = this.store.applyGovernance(this.store.selectedDeskIndex, action);
    if (res.ok) {
      this.soundEngine.playGovern(action);
      this.snapshotAudioState();
      this.syncUI();
    }
  }

  private handleAllHands(): void {
    if (this.store.phase !== 'PLAYING') return;
    this.soundEngine.unlock();
    if (this.store.triggerAllHands()) {
      this.soundEngine.playAllHands();
      this.snapshotAudioState();
      this.syncUI();
    }
  }

  private handleShipDesk(index: number): void {
    if (this.store.phase !== 'PLAYING') return;
    this.soundEngine.unlock();
    const res = this.store.shipDesk(index);
    if (res.ok && res.delivery) {
      this.soundEngine.playShip(res.delivery.payout > 0);
      this.snapshotAudioState();
      this.syncUI();
    }
  }

  private handleTrashDesk(index: number): void {
    if (this.store.phase !== 'PLAYING') return;
    this.soundEngine.unlock();
    const res = this.store.trashDesk(index);
    if (res.ok) {
      this.soundEngine.playTrash();
      this.snapshotAudioState();
      this.syncUI();
    }
  }

  private handleRetryDesk(index: number): void {
    if (this.store.phase !== 'PLAYING') return;
    this.soundEngine.unlock();
    const res = this.store.retryServerBusy(index);
    if (res.ok) {
      const desk = this.store.desks[index];
      this.soundEngine.playRetry(desk?.state === 'WORKING');
      this.snapshotAudioState();
      this.syncUI();
    }
  }

  private toggleHelp(): void {
    this.setHelpOpen(!this.helpOpen);
  }

  private setHelpOpen(open: boolean): void {
    this.soundEngine.unlock();
    this.helpOpen = open;
    this.soundEngine.playClick();
    this.syncUI();
  }

  private toggleTheme(): void {
    this.soundEngine.unlock();
    this.theme = this.theme === 'light' ? 'dark' : 'light';
    safeStorage.set(STORAGE_KEYS.theme, this.theme);
    this.applyTheme();
    this.soundEngine.playClick();
  }

  private applyTheme(): void {
    document.documentElement.setAttribute('data-theme', this.theme);
    const appRoot = document.getElementById('app');
    if (appRoot) {
      appRoot.setAttribute('data-theme', this.theme);
    }
    const themeMeta = document.querySelector('meta[name="theme-color"]');
    if (themeMeta) {
      themeMeta.setAttribute('content', this.theme === 'dark' ? '#0D1117' : '#F4F4F0');
    }
    if (this.btnTheme) {
      setText(this.btnTheme, this.theme === 'light' ? '☀️' : '🌙');
      setTitle(
        this.btnTheme,
        this.theme === 'light' ? 'Switch to Dark IDE' : 'Switch to Light Mode',
      );
    }
  }

  private toggleMute(): void {
    this.muted = !this.muted;
    this.soundEngine.setMuted(this.muted);
    safeStorage.set(STORAGE_KEYS.muted, String(this.muted));
    if (!this.muted) {
      this.soundEngine.unlock();
      this.soundEngine.playClick();
    }
    if (this.btnMute) {
      setText(this.btnMute, this.muted ? '🔇' : '🔊');
      setTitle(this.btnMute, this.muted ? 'Unmute audio' : 'Mute audio');
    }
  }

  private mountUI(root: HTMLElement): void {
    root.innerHTML = '';

    // 1. Top HUD Bar
    const hud = document.createElement('header');
    hud.className = 'hud-bar';

    const leftGroup = document.createElement('div');
    leftGroup.className = 'hud-group';

    const dayPill = document.createElement('span');
    dayPill.className = 'hud-pill';
    dayPill.textContent = 'MON · DAY 1';

    this.hudTimer = document.createElement('span');
    this.hudTimer.className = 'hud-pill hud-timer';

    this.hudKpi = document.createElement('span');
    this.hudKpi.className = 'hud-pill hud-kpi';

    this.hudAlertPill = document.createElement('span');
    this.hudAlertPill.className = 'hud-pill';
    this.hudAlertPill.style.display = 'none';

    leftGroup.append(dayPill, this.hudTimer, this.hudKpi, this.hudAlertPill);

    const rightGroup = document.createElement('div');
    rightGroup.className = 'hud-group';

    const quotaWrap = document.createElement('div');
    quotaWrap.className = 'quota-meter';

    this.hudQuota5hText = document.createElement('span');
    this.hudQuota5hText.className = 'quota-text';
    const quotaTrack = document.createElement('div');
    quotaTrack.className = 'quota-track';
    this.hudQuota5hFill = document.createElement('div');
    this.hudQuota5hFill.className = 'quota-fill';
    quotaTrack.appendChild(this.hudQuota5hFill);

    this.hudQuotaWeekly = document.createElement('span');
    this.hudQuotaWeekly.className = 'hud-pill hud-weekly';

    quotaWrap.append(this.hudQuota5hText, quotaTrack);

    this.btnHelp = document.createElement('button');
    this.btnHelp.type = 'button';
    this.btnHelp.className = 'icon-btn';
    this.btnHelp.setAttribute('aria-label', 'How to play');
    this.btnHelp.textContent = '?';
    this.btnHelp.title = 'Quick Guide (pauses shift timer · H)';
    this.btnHelp.addEventListener('click', () => this.toggleHelp());

    this.btnTheme = document.createElement('button');
    this.btnTheme.type = 'button';
    this.btnTheme.className = 'icon-btn';
    this.btnTheme.setAttribute('aria-label', 'Toggle theme');
    this.btnTheme.textContent = this.theme === 'light' ? '☀️' : '🌙';
    this.btnTheme.title = this.theme === 'light' ? 'Switch to Dark IDE' : 'Switch to Light Mode';
    this.btnTheme.addEventListener('click', () => this.toggleTheme());

    this.btnMute = document.createElement('button');
    this.btnMute.type = 'button';
    this.btnMute.className = 'icon-btn';
    this.btnMute.setAttribute('aria-label', 'Toggle mute');
    this.btnMute.textContent = this.muted ? '🔇' : '🔊';
    this.btnMute.title = this.muted ? 'Unmute audio' : 'Mute audio';
    this.btnMute.addEventListener('click', () => this.toggleMute());

    rightGroup.append(quotaWrap, this.hudQuotaWeekly, this.btnHelp, this.btnTheme, this.btnMute);
    hud.append(leftGroup, rightGroup);

    // 2. Main Workspace (Fixed Single-Row Governance Bar + Agent Desks Grid)
    const workspace = document.createElement('main');
    workspace.className = 'workspace';

    const govBar = document.createElement('div');
    govBar.className = 'gov-bar';

    const govLabel = document.createElement('span');
    govLabel.className = 'gov-label';
    const govPrefix = document.createElement('span');
    govPrefix.className = 'gov-prefix';
    govPrefix.textContent = 'CTX · ';
    this.govTargetName = document.createElement('span');
    this.govTargetName.textContent = 'Route-5';
    govLabel.append(govPrefix, this.govTargetName);

    this.govCompact = document.createElement('button');
    this.govCompact.type = 'button';
    this.govCompact.className = 'gov-btn';
    this.govCompact.textContent = '/compact (-6)';
    this.govCompact.title =
      'Reduces Rot by 50% (floor 30%), 35% Amnesia risk; 2nd /compact on same ticket spikes Rot to 100%';
    this.govCompact.addEventListener('click', () => this.handleGovernance('COMPACT'));

    this.govHandoff = document.createElement('button');
    this.govHandoff.type = 'button';
    this.govHandoff.className = 'gov-btn';
    this.govHandoff.textContent = '/handoff (-14)';
    this.govHandoff.title =
      'Keeps 90% progress. Clean (<75% Rot -> 15% Rot) or Dirty (>=75% Rot -> 60% Rot + Bug)';
    this.govHandoff.addEventListener('click', () => this.handleGovernance('HANDOFF'));

    this.govClear = document.createElement('button');
    this.govClear.type = 'button';
    this.govClear.className = 'gov-btn';
    this.govClear.textContent = '/clear (0)';
    this.govClear.title = 'Resets Rot to 0% for free, but discards the current client ticket';
    this.govClear.addEventListener('click', () => this.handleGovernance('CLEAR'));

    govBar.append(govLabel, this.govCompact, this.govHandoff, this.govClear);

    const grid = document.createElement('div');
    grid.className = 'desks-grid';

    this.deskRefs = this.store.desks.map((desk) => this.createDeskSlot(desk.deskIndex));
    for (const ref of this.deskRefs) {
      grid.appendChild(ref.slot);
    }
    workspace.append(govBar, grid);

    // 3. Bottom Command Bar
    const cmdBar = document.createElement('footer');
    cmdBar.className = 'command-bar';

    this.btnYell = this.createCmdButton('cmd-yell', '[1] YELL', '1.8x · +20% Rot', () =>
      this.handlePrompt('YELL'),
    );
    this.btnYell.title = 'Boosts speed 1.8x (4s) or wakes SLACKING agent, adds +20% Rot';

    this.btnTip = this.createCmdButton('cmd-tip', '[2] TIP', 'Only when SLACKING', () =>
      this.handlePrompt('TIP'),
    );
    this.btnTip.title = 'Use when selected agent is SLACKING (-8 Quota, +0% Rot)';
    this.tipSub = this.btnTip.querySelector('.cmd-sub') as HTMLSpanElement;

    this.btnStop = this.createCmdButton('cmd-stop', '[3] STOP', 'Cut 99.9% / Early', () =>
      this.handlePrompt('STOP'),
    );
    this.btnStop.title = 'Cuts 99.9% OVER-OPT loops cleanly or force-stops a task early';
    this.stopSub = this.btnStop.querySelector('.cmd-sub') as HTMLSpanElement;

    this.btnUlt = this.createCmdButton('cmd-ult', '[SPACE] ALL HANDS!', '0/4 Deliveries', () =>
      this.handleAllHands(),
    );
    this.btnUlt.title = 'Charge with 4 profitable deliveries: 3s zero-quota sprint & fault clear';
    this.ultSub = this.btnUlt.querySelector('.cmd-sub') as HTMLSpanElement;

    cmdBar.append(this.btnYell, this.btnTip, this.btnStop, this.btnUlt);

    // 4. 1-Click Play Minimalist Title Overlay
    this.titleOverlay = document.createElement('div');
    this.titleOverlay.className = 'overlay-backdrop';
    this.titleOverlay.innerHTML = `
      <div class="overlay-card">
        <div class="overlay-title">CONTEXT PANIC!</div>
        <div class="overlay-subtitle">
          MONDAY SHIFT · 45s · Manage Route-5 &amp; Whale-R. Hit <strong>$${BALANCE.days[0].dailyKpi}</strong> KPI before Context Rot melts production.
        </div>
        <div class="overlay-howto">
          Keep Rot <strong>&lt;75%</strong> · Click <strong>SHIP</strong> when done · <strong>YELL</strong> boosts, <strong>TIP</strong> fixes Slacking.
        </div>
        <div class="overlay-stats">
          <div class="stat-box">
            <div class="stat-label">HOTKEYS</div>
            <div class="stat-value">1 · 2 · 3 · SPACE · H</div>
          </div>
          <div class="stat-box">
            <div class="stat-label">CTX BAR</div>
            <div class="stat-value">/compact /handoff /clear</div>
          </div>
        </div>
        <button type="button" class="primary-cta" id="btn-play-now">▶ PLAY MON SHIFT (45s)</button>
      </div>
    `;
    const playBtn = this.titleOverlay.querySelector('#btn-play-now') as HTMLButtonElement;
    playBtn.addEventListener('click', () => {
      this.soundEngine.unlock();
      this.soundEngine.playClick();
      this.helpOpen = false;
      this.store.startDay(MONDAY_ROSTER);
      this.snapshotAudioState();
      this.syncUI();
    });

    // 4b. Quick Guide Modal (? / H — pauses shift timer cleanly via delta gating)
    this.helpOverlay = document.createElement('div');
    this.helpOverlay.className = 'overlay-backdrop is-hidden';
    this.helpOverlay.innerHTML = `
      <div class="overlay-card help-card" role="dialog" aria-modal="true" aria-label="Context Panic Quick Guide">
        <div class="help-header">
          <div class="overlay-title">QUICK GUIDE (PAUSED)</div>
          <button type="button" class="icon-btn" id="btn-help-close" aria-label="Close guide">✕</button>
        </div>
        <div class="help-list">
          <div class="help-item"><strong>75% REDLINE</strong> — Context Rot ≥ 75% forces <strong>SLOP</strong> ($0 on strict clients) and causes dirty handoffs.</div>
          <div class="help-item"><strong>[1] YELL</strong> — 1.8x speed boost (4s) or wakes SLACKING, adds +20% Rot.</div>
          <div class="help-item"><strong>[2] TIP</strong> — Costs 8 Quota, fixes SLACKING with +0% Rot.</div>
          <div class="help-item"><strong>[3] STOP</strong> — Cuts 99.9% OVER-OPT loops cleanly or ships early.</div>
          <div class="help-item"><strong>/compact (-6)</strong> — -50% Rot (min 30%), 35% Amnesia. 2nd compact on same ticket spikes Rot to 100%!</div>
          <div class="help-item"><strong>/handoff (-14)</strong> — Keeps 90% progress. Clean (&lt;75% → 15% Rot) vs Dirty (≥75% → 60% + Bug).</div>
          <div class="help-item"><strong>/clear (0)</strong> — Resets Rot to 0% for free, discards current ticket.</div>
          <div class="help-item"><strong>5H QUOTA = 0</strong> — All desks downgrade to chaotic <strong>4-bit Gremlin</strong>! Hit 4 paid ships for <strong>[SPACE] ALL HANDS!</strong></div>
        </div>
        <button type="button" class="primary-cta" id="btn-help-resume">▶ RESUME SHIFT</button>
      </div>
    `;
    const helpClose = this.helpOverlay.querySelector('#btn-help-close') as HTMLButtonElement;
    const helpResume = this.helpOverlay.querySelector('#btn-help-resume') as HTMLButtonElement;
    helpClose.addEventListener('click', () => this.setHelpOpen(false));
    helpResume.addEventListener('click', () => this.setHelpOpen(false));
    this.helpOverlay.addEventListener('click', (e) => {
      if (e.target === this.helpOverlay) this.setHelpOpen(false);
    });

    // 5. Monday Summary Overlay
    this.summaryOverlay = document.createElement('div');
    this.summaryOverlay.className = 'overlay-backdrop is-hidden';
    const summaryCard = document.createElement('div');
    summaryCard.className = 'overlay-card';

    this.summaryTitle = document.createElement('div');
    this.summaryTitle.className = 'overlay-title';

    this.summarySub = document.createElement('div');
    this.summarySub.className = 'overlay-subtitle';

    const statsGrid = document.createElement('div');
    statsGrid.className = 'overlay-stats';

    const makeStat = (label: string): HTMLDivElement => {
      const box = document.createElement('div');
      box.className = 'stat-box';
      const l = document.createElement('div');
      l.className = 'stat-label';
      l.textContent = label;
      const v = document.createElement('div');
      v.className = 'stat-value';
      box.append(l, v);
      statsGrid.appendChild(box);
      return v;
    };

    this.summaryEarnings = makeStat('EARNED BOUNTY');
    this.summaryKpi = makeStat('MONDAY KPI');
    this.summaryQuota = makeStat('REMAINING 5H QUOTA');
    this.summaryDeliveries = makeStat('DELIVERED (SLOP)');

    const replayBtn = document.createElement('button');
    replayBtn.type = 'button';
    replayBtn.className = 'primary-cta';
    replayBtn.textContent = '↻ PLAY AGAIN';
    replayBtn.addEventListener('click', () => {
      this.soundEngine.unlock();
      this.soundEngine.playClick();
      this.store.startDay(MONDAY_ROSTER);
      this.snapshotAudioState();
      this.syncUI();
    });

    summaryCard.append(this.summaryTitle, this.summarySub, statsGrid, replayBtn);
    this.summaryOverlay.appendChild(summaryCard);

    root.append(hud, workspace, cmdBar, this.titleOverlay, this.helpOverlay, this.summaryOverlay);
  }

  private createCmdButton(
    cls: string,
    title: string,
    sub: string,
    onClick: () => void,
  ): HTMLButtonElement {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `cmd-btn ${cls}`;
    const t = document.createElement('span');
    t.className = 'cmd-title';
    t.textContent = title;
    const s = document.createElement('span');
    s.className = 'cmd-sub';
    s.textContent = sub;
    btn.append(t, s);
    btn.addEventListener('click', onClick);
    return btn;
  }

  private createDeskSlot(index: number): DeskCardRefs {
    const slot = document.createElement('div');
    slot.className = 'desk-slot';

    // Desk Card
    const card = document.createElement('section');
    card.className = 'desk-card';
    card.setAttribute('data-desk-index', String(index));
    card.addEventListener('click', () => this.handleSelectDesk(index));

    // Upper body container (shakes on events while keeping inline action buttons rock-steady)
    const content = document.createElement('div');
    content.className = 'desk-content';

    // Header
    const header = document.createElement('div');
    header.className = 'desk-header';

    const nameWrap = document.createElement('div');
    nameWrap.className = 'desk-agent-name';
    const agentName = document.createElement('span');
    const agentTag = document.createElement('span');
    agentTag.className = 'desk-tag';
    nameWrap.append(agentName, agentTag);

    const statePill = document.createElement('span');
    statePill.className = 'desk-state-pill';
    header.append(nameWrap, statePill);

    // Client box
    const clientBox = document.createElement('div');
    clientBox.className = 'client-box';
    const clientTitle = document.createElement('span');
    clientTitle.className = 'client-title';
    const clientPay = document.createElement('span');
    clientPay.className = 'client-pay';
    clientBox.append(clientTitle, clientPay);

    // Progress meter
    const progRow = document.createElement('div');
    progRow.className = 'meter-row';
    const progLabels = document.createElement('div');
    progLabels.className = 'meter-labels';
    const progTitle = document.createElement('span');
    progTitle.textContent = 'TASK PROGRESS';
    const progLabel = document.createElement('span');
    progLabels.append(progTitle, progLabel);
    const progTrack = document.createElement('div');
    progTrack.className = 'meter-track';
    const progFill = document.createElement('div');
    progFill.className = 'meter-fill progress-fill';
    progTrack.appendChild(progFill);
    progRow.append(progLabels, progTrack);

    // Context Rot meter (with explicit 75% redline tick mark)
    const rotRow = document.createElement('div');
    rotRow.className = 'meter-row';
    const rotLabels = document.createElement('div');
    rotLabels.className = 'meter-labels';
    const rotTitle = document.createElement('span');
    rotTitle.textContent = 'CONTEXT ROT (75% REDLINE)';
    const rotLabel = document.createElement('span');
    rotLabels.append(rotTitle, rotLabel);
    const rotTrack = document.createElement('div');
    rotTrack.className = 'meter-track rot-track';
    const rotFill = document.createElement('div');
    rotFill.className = 'meter-fill rot-ok';
    const rotRedline = document.createElement('div');
    rotRedline.className = 'rot-redline-mark';
    rotRedline.setAttribute('aria-hidden', 'true');
    rotTrack.append(rotFill, rotRedline);
    rotRow.append(rotLabels, rotTrack);

    // Terminal Quip + non-overlapping burst badge anchored to quip top-right
    const quipWrap = document.createElement('div');
    quipWrap.className = 'desk-quip-wrap';
    const burstBadge = document.createElement('div');
    burstBadge.className = 'burst-badge is-empty';
    const quip = document.createElement('div');
    quip.className = 'desk-quip';
    quipWrap.append(burstBadge, quip);

    content.append(header, clientBox, progRow, rotRow, quipWrap);

    // Inline Actions (SHIP / TRASH / RETRY) — kept outside shaking wrapper
    const inlineActions = document.createElement('div');
    inlineActions.className = 'desk-inline-actions';

    const btnShip = document.createElement('button');
    btnShip.type = 'button';
    btnShip.className = 'inline-action-btn btn-ship';
    btnShip.textContent = '✓ SHIP';
    btnShip.addEventListener('click', (e) => {
      e.stopPropagation();
      this.handleShipDesk(index);
    });

    const btnTrash = document.createElement('button');
    btnTrash.type = 'button';
    btnTrash.className = 'inline-action-btn btn-trash';
    btnTrash.textContent = '✕ TRASH (-40%)';
    btnTrash.addEventListener('click', (e) => {
      e.stopPropagation();
      this.handleTrashDesk(index);
    });

    const btnRetry = document.createElement('button');
    btnRetry.type = 'button';
    btnRetry.className = 'inline-action-btn btn-retry';
    btnRetry.textContent = '↻ RETRY (0/3)';
    btnRetry.addEventListener('click', (e) => {
      e.stopPropagation();
      this.handleRetryDesk(index);
    });

    const inlineHint = document.createElement('span');
    inlineHint.className = 'inline-hint';

    inlineActions.append(btnShip, btnTrash, btnRetry, inlineHint);

    card.append(content, inlineActions);
    slot.appendChild(card);

    return {
      slot,
      card,
      content,
      burstBadge,
      agentName,
      agentTag,
      statePill,
      clientTitle,
      clientPay,
      progLabel,
      progFill,
      rotLabel,
      rotFill,
      quip,
      inlineActions,
      btnShip,
      btnTrash,
      btnRetry,
      inlineHint,
    };
  }

  private syncUI(): void {
    if (!this.uiRoot) return;

    const anyCriticalRot = this.store.desks.some(
      (d) => d.contextRot >= BALANCE.contextRot.criticalThreshold,
    );
    toggleClass(this.uiRoot, 'crt-alert', anyCriticalRot || this.store.gremlinFallbackActive);

    // HUD
    setText(this.hudTimer, `⏱ ${this.store.timeRemainingSec.toFixed(1)}s`);
    toggleClass(this.hudTimer, 'timer-low', this.store.timeRemainingSec <= 10);

    const kpiMet = this.store.isKpiMet();
    setText(this.hudKpi, `KPI $${this.store.dayEarnings} / $${this.store.dayConfig.dailyKpi}`);
    toggleClass(this.hudKpi, 'kpi-pass', kpiMet);

    const q5Pct =
      this.store.quota5hMax > 0 ? (this.store.quota5h / this.store.quota5hMax) * 100 : 0;
    setText(this.hudQuota5hText, `5H ${Math.ceil(this.store.quota5h)}/${this.store.quota5hMax}`);
    setWidth(this.hudQuota5hFill, `${Math.max(0, Math.min(100, q5Pct)).toFixed(1)}%`);
    toggleClass(this.hudQuota5hFill, 'low', q5Pct <= 25);
    setText(
      this.hudQuotaWeekly,
      `WK ${Math.ceil(this.store.quotaWeekly)}/${this.store.quotaWeeklyMax}`,
    );

    if (this.store.ultSprintRemainingSec > 0) {
      setDisplay(this.hudAlertPill, 'inline-flex');
      setClassName(this.hudAlertPill, 'hud-pill ult-sprint');
      setText(this.hudAlertPill, `⚡ ALL HANDS ${this.store.ultSprintRemainingSec.toFixed(1)}s`);
    } else if (this.store.gremlinFallbackActive) {
      setDisplay(this.hudAlertPill, 'inline-flex');
      setClassName(this.hudAlertPill, 'hud-pill gremlin-alert');
      setText(this.hudAlertPill, '⚠ 4-BIT GREMLIN ACTIVE');
    } else {
      setDisplay(this.hudAlertPill, 'none');
    }

    const activeDesk = this.store.getSelectedDesk();
    const isPlaying = this.store.phase === 'PLAYING';
    const allHands = this.store.ultSprintRemainingSec > 0;

    // Unified Global Governance Bar (targets currently selected desk)
    setText(this.govTargetName, activeDesk ? activeDesk.employee.name : '—');
    const canGov =
      isPlaying &&
      activeDesk !== null &&
      activeDesk.state !== 'IDLE' &&
      activeDesk.state !== 'GOVERN_LOCK' &&
      activeDesk.state !== 'DELIVERED';
    setDisabled(
      this.govCompact,
      !canGov || (!allHands && this.store.quota5h < BALANCE.governance.COMPACT.quotaCost),
    );
    setDisabled(
      this.govHandoff,
      !canGov || (!allHands && this.store.quota5h < BALANCE.governance.HANDOFF.quotaCost),
    );
    setDisabled(this.govClear, !canGov);

    // Desks
    this.store.desks.forEach((desk, idx) => {
      const ref = this.deskRefs[idx];
      if (!ref) return;
      this.syncDeskCard(desk, ref, idx === this.store.selectedDeskIndex);
    });

    // Bottom Command Bar
    const isSlacking =
      activeDesk !== null &&
      activeDesk.state === 'FAULT_STATE' &&
      activeDesk.activeFault === 'SLACKING';
    const isOverOpt =
      activeDesk !== null &&
      activeDesk.state === 'FAULT_STATE' &&
      activeDesk.activeFault === 'OVER_OPT';

    const canYell = isPlaying && activeDesk !== null && (activeDesk.state === 'WORKING' || isSlacking);
    const hasTipQuota = allHands || this.store.quota5h >= BALANCE.promptModes.TIP.quotaCost;
    const canTip = isPlaying && isSlacking && hasTipQuota;
    const canStop = isPlaying && activeDesk !== null && (activeDesk.state === 'WORKING' || isOverOpt);

    setDisabled(this.btnYell, !canYell);
    setDisabled(this.btnTip, !canTip);
    toggleClass(this.btnTip, 'is-actionable', canTip);
    if (isSlacking && !hasTipQuota) {
      setText(this.tipSub, 'Need 8 Quota!');
    } else if (isSlacking) {
      setText(this.tipSub, '-8 Quota · Fix SLACKING');
    } else {
      setText(this.tipSub, 'Only when SLACKING');
    }

    setDisabled(this.btnStop, !canStop);
    toggleClass(this.btnStop, 'is-actionable', isPlaying && isOverOpt);
    setText(this.stopSub, isOverOpt ? 'Cut 99.9% NOW!' : 'Cut 99.9% / Early');

    const ultReady = isPlaying && this.store.isAllHandsReady();
    setDisabled(this.btnUlt, !ultReady);
    toggleClass(this.btnUlt, 'is-ready', ultReady);
    if (this.store.ultSprintRemainingSec > 0) {
      setText(this.ultSub, `SPRINT ${this.store.ultSprintRemainingSec.toFixed(1)}s!`);
    } else if (ultReady) {
      setText(this.ultSub, 'READY! 0-QUOTA 3s');
    } else {
      setText(
        this.ultSub,
        `${this.store.ultCharge}/${BALANCE.allHandsUlt.requiredProfitableDeliveries} Deliveries`,
      );
    }

    // Overlays
    toggleClass(this.titleOverlay, 'is-hidden', this.store.phase !== 'TITLE');
    toggleClass(this.helpOverlay, 'is-hidden', !this.helpOpen);
    toggleClass(this.btnHelp, 'is-active', this.helpOpen);
    const showSummary = this.store.phase === 'DAY_SUMMARY';
    toggleClass(this.summaryOverlay, 'is-hidden', !showSummary);
    if (showSummary) {
      setText(this.summaryTitle, kpiMet ? 'MONDAY KPI PASSED!' : 'MONDAY KPI MISSED');
      setText(
        this.summarySub,
        kpiMet
          ? 'Your agents survived Monday without burning down prod.'
          : 'Quota bled out or too much Slop slipped through. Try again!',
      );
      setText(this.summaryEarnings, `$${this.store.dayEarnings}`);
      setText(this.summaryKpi, `$${this.store.dayConfig.dailyKpi} (${kpiMet ? 'PASS' : 'FAIL'})`);
      setText(this.summaryQuota, `${Math.ceil(this.store.quota5h)} / ${this.store.quota5hMax}`);
      setText(
        this.summaryDeliveries,
        `${this.store.deliveriesCount} (${this.store.slopDeliveriesCount} Slop)`,
      );
    }
  }

  private syncDeskCard(desk: DeskFSM, ref: DeskCardRefs, isSelected: boolean): void {
    const isCriticalRot = desk.contextRot >= BALANCE.contextRot.criticalThreshold;
    const isWarnRot = !isCriticalRot && desk.contextRot >= BALANCE.contextRot.warnThreshold;
    const isUrgentFault =
      desk.state === 'FAULT_STATE' &&
      (desk.activeFault === 'SERVER_BUSY' ||
        desk.activeFault === 'CONFIDENT_SLOP' ||
        desk.activeFault === 'OVER_OPT');

    toggleClass(ref.card, 'is-selected', isSelected);
    toggleClass(ref.card, 'is-rot-warn', isWarnRot);
    toggleClass(ref.card, 'is-rot-critical', isCriticalRot);
    toggleClass(ref.card, 'is-fault-urgent', isUrgentFault);
    toggleClass(ref.content, 'is-shaking', desk.shakeTimerSec > 0);

    // Burst badge (anchored above terminal log — zero overlap with header/tags/buttons)
    if (desk.burstTimerSec > 0 && desk.burstText) {
      setText(ref.burstBadge, desk.burstText);
      toggleClass(ref.burstBadge, 'is-empty', false);
    } else {
      toggleClass(ref.burstBadge, 'is-empty', true);
    }

    // Header
    setText(ref.agentName, desk.employee.name);
    if (desk.employee.id === 'gremlin') {
      setText(ref.agentTag, '4-BIT FALLBACK');
      setClassName(ref.agentTag, 'desk-tag gremlin');
    } else if (desk.isMiniLiteRouted) {
      setText(ref.agentTag, 'mini-lite');
      setClassName(ref.agentTag, 'desk-tag mini-lite');
    } else {
      setText(ref.agentTag, desk.employee.tag);
      setClassName(ref.agentTag, 'desk-tag');
    }

    // State pill
    if (desk.state === 'WORKING') {
      setText(ref.statePill, desk.yellTimerSec > 0 ? 'BOOST 1.8x' : 'WORKING');
      setClassName(ref.statePill, 'desk-state-pill state-working');
    } else if (desk.state === 'FAULT_STATE') {
      if (desk.activeFault === 'CONFIDENT_SLOP') {
        setText(ref.statePill, 'DONE! (SLOP?)');
        setClassName(ref.statePill, 'desk-state-pill state-fake-done');
      } else if (desk.activeFault === 'OVER_OPT') {
        setText(ref.statePill, '99.9% LOOP');
        setClassName(ref.statePill, 'desk-state-pill state-fault');
      } else if (desk.activeFault === 'SERVER_BUSY') {
        setText(ref.statePill, 'SERVER BUSY');
        setClassName(ref.statePill, 'desk-state-pill state-fault');
      } else {
        setText(ref.statePill, 'SLACKING');
        setClassName(ref.statePill, 'desk-state-pill state-fault');
      }
    } else if (desk.state === 'GOVERN_LOCK') {
      setText(
        ref.statePill,
        `/${(desk.governAction ?? 'LOCK').toLowerCase()} ${desk.governLockRemainingSec.toFixed(1)}s`,
      );
      setClassName(ref.statePill, 'desk-state-pill state-lock');
    } else if (desk.state === 'READY_TO_SHIP') {
      setText(ref.statePill, `READY · ${desk.pendingQuality ?? 'OK'}`);
      setClassName(ref.statePill, 'desk-state-pill state-ready');
    } else if (desk.state === 'DELIVERED') {
      setText(ref.statePill, 'SHIPPED!');
      setClassName(ref.statePill, 'desk-state-pill state-delivered');
    } else {
      setText(ref.statePill, 'IDLE');
      setClassName(ref.statePill, 'desk-state-pill');
    }

    // Client ticket
    if (desk.client) {
      setText(ref.clientTitle, `${desk.client.iconFormula} ${desk.client.label}: ${desk.taskTitle}`);
      setText(ref.clientPay, `$${desk.client.payouts.PERFECT} / ${desk.client.shortRule}`);
    } else {
      setText(ref.clientTitle, 'No active ticket');
      setText(ref.clientPay, '—');
    }

    // Progress bar
    const progDisplay =
      desk.state === 'FAULT_STATE' && desk.activeFault === 'OVER_OPT'
        ? '99.9%'
        : `${Math.floor(desk.progress)}%`;
    setText(ref.progLabel, progDisplay);
    setWidth(ref.progFill, `${Math.max(0, Math.min(100, desk.progress)).toFixed(1)}%`);

    // Context Rot bar
    const rotVal = Math.round(desk.contextRot);
    setText(
      ref.rotLabel,
      `${rotVal}%${desk.inheritedBug ? ' · BUG' : ''}${desk.amnesiaPenalty ? ' · AMNESIA' : ''}`,
    );
    setWidth(ref.rotFill, `${Math.max(0, Math.min(100, desk.contextRot)).toFixed(1)}%`);
    setClassName(
      ref.rotFill,
      `meter-fill ${isCriticalRot ? 'rot-crit' : isWarnRot ? 'rot-warn' : 'rot-ok'}`,
    );

    // Quip
    setText(ref.quip, `> ${desk.quip}`);

    // Inline Actions
    const isConfidentSlop = desk.state === 'FAULT_STATE' && desk.activeFault === 'CONFIDENT_SLOP';
    const isServerBusy = desk.state === 'FAULT_STATE' && desk.activeFault === 'SERVER_BUSY';
    const isReadyToShip = desk.state === 'READY_TO_SHIP';
    const canTrashReadySlop = isReadyToShip && desk.pendingQuality === 'SLOP';

    setDisplay(ref.btnShip, isConfidentSlop || isReadyToShip ? 'inline-block' : 'none');
    if (isConfidentSlop) {
      setText(ref.btnShip, '✓ SHIP (SLOP)');
    } else if (isReadyToShip && desk.client && desk.pendingQuality) {
      const pay = desk.client.payouts[desk.pendingQuality];
      setText(ref.btnShip, `✓ SHIP +$${pay} (${desk.pendingQuality})`);
    }

    setDisplay(ref.btnTrash, isConfidentSlop || canTrashReadySlop ? 'inline-block' : 'none');

    setDisplay(ref.btnRetry, isServerBusy ? 'inline-block' : 'none');
    if (isServerBusy) {
      setText(
        ref.btnRetry,
        `↻ RETRY (${desk.serverBusyRetries}/${BALANCE.faults.serverBusyClicksToWake})`,
      );
    }

    const showHint = !isConfidentSlop && !isReadyToShip && !isServerBusy;
    setDisplay(ref.inlineHint, showHint ? 'inline' : 'none');
    if (showHint) {
      if (desk.state === 'FAULT_STATE' && desk.activeFault === 'SLACKING') {
        setText(ref.inlineHint, 'Fix: [1] YELL or [2] TIP');
      } else if (desk.state === 'FAULT_STATE' && desk.activeFault === 'OVER_OPT') {
        setText(ref.inlineHint, 'Stuck @99.9%! Hit [3] STOP');
      } else if (desk.state === 'GOVERN_LOCK') {
        setText(ref.inlineHint, 'Context governance running...');
      } else if (desk.state === 'DELIVERED' && desk.lastDelivery) {
        setText(
          ref.inlineHint,
          `Delivered ${desk.lastDelivery.quality} (+$${desk.lastDelivery.payout})`,
        );
      } else {
        setText(ref.inlineHint, isSelected ? 'Selected · [1/2/3] or CTX bar' : 'Tap to select');
      }
    }
  }
}
