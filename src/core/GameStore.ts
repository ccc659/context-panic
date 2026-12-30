import {
  BALANCE,
  type DayConfig,
  type GovernanceAction,
  type PromptMode,
} from '../config/balance';
import { CLIENT_POOL, CLIENTS, TASK_TITLES } from '../config/clients';
import { MONDAY_ROSTER, type EmployeeId } from '../config/employees';
import { DeskFSM, type DeskActionResult } from './DeskFSM';

export type GamePhase = 'TITLE' | 'PLAYING' | 'DAY_SUMMARY';

export interface HeatEvent {
  timestampSec: number;
  weight: number;
}

export interface GameEventLog {
  timeSec: number;
  message: string;
}

export interface GameStoreOptions {
  dayIndex?: number; // 0 = MON
  roster?: readonly EmployeeId[];
  rng?: () => number;
}

export class GameStore {
  dayConfig: DayConfig;
  phase: GamePhase = 'TITLE';

  elapsedSec = 0;
  timeRemainingSec: number;

  dayEarnings = 0;
  deliveriesCount = 0;
  profitableDeliveriesCount = 0;
  slopDeliveriesCount = 0;

  quota5h: number;
  quota5hMax: number;
  quotaWeekly: number;
  quotaWeeklyMax: number;
  gremlinFallbackActive = false;

  ultCharge = 0;
  ultSprintRemainingSec = 0;

  rateLimitEvents: HeatEvent[] = [];
  rateLimitLockSec = 0;

  selectedDeskIndex = 0;
  desks: DeskFSM[] = [];
  eventLog: GameEventLog[] = [];

  private rng: () => number;
  private taskCounter = 0;

  constructor(options: GameStoreOptions = {}) {
    const dayIdx = options.dayIndex ?? 0;
    this.dayConfig = BALANCE.days[dayIdx] ?? BALANCE.days[0];
    this.rng = options.rng ?? Math.random;

    this.timeRemainingSec = BALANCE.dayDurationSec;
    this.quota5hMax = this.dayConfig.daily5hQuotaCap;
    this.quota5h = this.quota5hMax;
    this.quotaWeeklyMax = BALANCE.quota.weeklyMax;
    this.quotaWeekly = this.quotaWeeklyMax;

    const roster = options.roster ?? MONDAY_ROSTER;
    this.initDesks(roster);
  }

  private initDesks(roster: readonly EmployeeId[]): void {
    this.desks = [];
    for (let i = 0; i < this.dayConfig.activeDesks; i++) {
      const empId = roster[i % roster.length] ?? 'route5';
      this.desks.push(new DeskFSM(i, empId));
    }
    this.selectedDeskIndex = 0;
  }

  startDay(roster: readonly EmployeeId[] = MONDAY_ROSTER): void {
    this.phase = 'PLAYING';
    this.elapsedSec = 0;
    this.timeRemainingSec = BALANCE.dayDurationSec;
    this.dayEarnings = 0;
    this.deliveriesCount = 0;
    this.profitableDeliveriesCount = 0;
    this.slopDeliveriesCount = 0;

    this.quota5hMax = this.dayConfig.daily5hQuotaCap;
    this.quota5h = this.quota5hMax;
    this.quotaWeekly = this.quotaWeeklyMax;
    this.gremlinFallbackActive = false;

    this.ultCharge = 0;
    this.ultSprintRemainingSec = 0;
    this.rateLimitEvents = [];
    this.rateLimitLockSec = 0;
    this.eventLog = [];
    this.taskCounter = 0;

    this.initDesks(roster);
    for (const desk of this.desks) {
      this.assignNextClient(desk);
    }
    this.pushLog(`${this.dayConfig.label} shift started. KPI target: $${this.dayConfig.dailyKpi}.`);
  }

  selectDesk(index: number): void {
    if (index >= 0 && index < this.desks.length) {
      this.selectedDeskIndex = index;
    }
  }

  getSelectedDesk(): DeskFSM | null {
    return this.desks[this.selectedDeskIndex] ?? null;
  }

  isPeakHours(): boolean {
    return (
      this.dayConfig.enablePeakHours &&
      this.timeRemainingSec <= BALANCE.quota.peakHoursLastSec
    );
  }

  isAllHandsReady(): boolean {
    return (
      this.ultCharge >= BALANCE.allHandsUlt.requiredProfitableDeliveries &&
      this.ultSprintRemainingSec <= 0
    );
  }

  isKpiMet(): boolean {
    return this.dayEarnings >= this.dayConfig.dailyKpi;
  }

  getCurrentRateLimitHeat(): number {
    const cutoff = this.elapsedSec - BALANCE.rateLimit429.windowSec;
    let total = 0;
    for (const ev of this.rateLimitEvents) {
      if (ev.timestampSec >= cutoff) {
        total += ev.weight;
      }
    }
    return total;
  }

  consumeQuota(amount: number): void {
    if (amount <= 0 || this.ultSprintRemainingSec > 0) return;

    this.quota5h = Math.max(0, this.quota5h - amount);
    this.quotaWeekly = Math.max(0, this.quotaWeekly - amount);

    if ((this.quota5h <= 0 || this.quotaWeekly <= 0) && !this.gremlinFallbackActive) {
      this.gremlinFallbackActive = true;
      for (const desk of this.desks) {
        desk.swapToGremlin();
      }
      this.pushLog('5H QUOTA HIT 0! All desks downgraded to 4-bit Gremlin!');
    }
  }

  update(deltaMs: number): void {
    if (this.phase !== 'PLAYING' || deltaMs <= 0) return;

    const deltaSec = deltaMs / 1000;
    this.elapsedSec += deltaSec;
    this.timeRemainingSec = Math.max(0, this.timeRemainingSec - deltaSec);

    if (this.ultSprintRemainingSec > 0) {
      this.ultSprintRemainingSec = Math.max(0, this.ultSprintRemainingSec - deltaSec);
    }

    if (this.rateLimitLockSec > 0) {
      this.rateLimitLockSec = Math.max(0, this.rateLimitLockSec - deltaSec);
    }

    // Prune expired 429 rolling-window entries
    const cutoff = this.elapsedSec - BALANCE.rateLimit429.windowSec;
    if (this.rateLimitEvents.length > 0) {
      this.rateLimitEvents = this.rateLimitEvents.filter((e) => e.timestampSec >= cutoff);
    }

    const peakMult = this.isPeakHours() ? BALANCE.quota.peakHoursMultiplier : 1.0;
    const allHandsActive = this.ultSprintRemainingSec > 0;
    // Monday opening onboarding grace: first 10s let new players complete a clean first delivery
    // without random periodic fault ambushes (delta-time driven, zero balance.ts formula changes).
    const inMondayGrace = this.dayConfig.day === 1 && this.elapsedSec < 10;
    const effectiveFaultChance = inMondayGrace ? 0 : this.dayConfig.baseFaultChance;

    for (const desk of this.desks) {
      desk.update(deltaMs, {
        faultIntervalSec: this.dayConfig.faultIntervalSec,
        baseFaultChance: effectiveFaultChance,
        peakHoursMultiplier: peakMult,
        allHandsActive,
        consumeQuota: (amt) => this.consumeQuota(amt),
        rng: this.rng,
      });

      if (desk.state === 'IDLE' && this.timeRemainingSec > 0) {
        this.assignNextClient(desk);
      }
    }

    if (this.timeRemainingSec <= 0) {
      this.phase = 'DAY_SUMMARY';
      this.pushLog(
        this.isKpiMet()
          ? `Shift complete! KPI PASSED ($${this.dayEarnings} / $${this.dayConfig.dailyKpi}).`
          : `Shift complete! KPI MISSED ($${this.dayEarnings} / $${this.dayConfig.dailyKpi}).`,
      );
    }
  }

  applyPrompt(deskIndex: number, mode: PromptMode): DeskActionResult {
    if (this.phase !== 'PLAYING') return { ok: false, reason: 'Game is not playing' };
    if (this.rateLimitLockSec > 0) return { ok: false, reason: '429 Rate Limited' };

    const desk = this.desks[deskIndex];
    if (!desk) return { ok: false, reason: 'Invalid desk index' };

    this.selectedDeskIndex = deskIndex;
    const allHandsActive = this.ultSprintRemainingSec > 0;

    let result: DeskActionResult;
    if (mode === 'YELL') {
      result = desk.applyYell(this.rng);
    } else if (mode === 'TIP') {
      result = desk.applyTip(this.quota5h, allHandsActive, this.rng);
    } else {
      result = desk.applyStop(this.rng);
    }

    if (result.ok) {
      if (result.quotaCost && result.quotaCost > 0) {
        this.consumeQuota(result.quotaCost);
      }
      this.recordApiAction(BALANCE.rateLimit429.actionWeights[mode]);
    }
    return result;
  }

  applyGovernance(deskIndex: number, action: GovernanceAction): DeskActionResult {
    if (this.phase !== 'PLAYING') return { ok: false, reason: 'Game is not playing' };
    if (this.rateLimitLockSec > 0) return { ok: false, reason: '429 Rate Limited' };

    const desk = this.desks[deskIndex];
    if (!desk) return { ok: false, reason: 'Invalid desk index' };

    this.selectedDeskIndex = deskIndex;
    const allHandsActive = this.ultSprintRemainingSec > 0;
    const result = desk.applyGovernance(action, this.quota5h, allHandsActive, this.rng);

    if (result.ok) {
      if (result.quotaCost && result.quotaCost > 0) {
        this.consumeQuota(result.quotaCost);
      }
      this.recordApiAction(BALANCE.rateLimit429.actionWeights[action]);
      this.pushLog(`Desk ${deskIndex + 1} ran /${action.toLowerCase()}.`);
    }
    return result;
  }

  retryServerBusy(deskIndex: number): DeskActionResult {
    if (this.phase !== 'PLAYING') return { ok: false, reason: 'Game is not playing' };
    if (this.rateLimitLockSec > 0) return { ok: false, reason: '429 Rate Limited' };

    const desk = this.desks[deskIndex];
    if (!desk) return { ok: false, reason: 'Invalid desk index' };

    this.selectedDeskIndex = deskIndex;
    const result = desk.retryServerBusy(this.rng);
    if (result.ok) {
      this.recordApiAction(BALANCE.rateLimit429.actionWeights.SERVER_BUSY_RETRY);
    }
    return result;
  }

  shipDesk(deskIndex: number): DeskActionResult {
    if (this.phase !== 'PLAYING') return { ok: false, reason: 'Game is not playing' };
    const desk = this.desks[deskIndex];
    if (!desk) return { ok: false, reason: 'Invalid desk index' };

    this.selectedDeskIndex = deskIndex;
    // Pure UI action -> 0 rate-limit weight (works even during 429 lock)
    const result = desk.ship();
    if (result.ok && result.delivery) {
      this.deliveriesCount += 1;
      if (result.delivery.quality === 'SLOP') {
        this.slopDeliveriesCount += 1;
      }
      if (result.delivery.payout > 0) {
        this.dayEarnings += result.delivery.payout;
        this.profitableDeliveriesCount += 1;
        this.ultCharge = Math.min(
          BALANCE.allHandsUlt.requiredProfitableDeliveries,
          this.ultCharge + 1,
        );
      }
      this.pushLog(
        `Shipped ${result.delivery.clientLabel} (${result.delivery.quality}) -> +$${result.delivery.payout}`,
      );
    }
    return result;
  }

  trashDesk(deskIndex: number): DeskActionResult {
    if (this.phase !== 'PLAYING') return { ok: false, reason: 'Game is not playing' };
    const desk = this.desks[deskIndex];
    if (!desk) return { ok: false, reason: 'Invalid desk index' };

    this.selectedDeskIndex = deskIndex;
    // Pure UI action -> 0 rate-limit weight
    const result = desk.trash(this.rng);
    if (result.ok) {
      this.pushLog(`Desk ${deskIndex + 1} trashed Slop (-40% progress).`);
    }
    return result;
  }

  triggerAllHands(): boolean {
    if (this.phase !== 'PLAYING' || !this.isAllHandsReady()) {
      return false;
    }

    this.ultCharge = 0;
    this.ultSprintRemainingSec = BALANCE.allHandsUlt.sprintDurationSec;
    for (const desk of this.desks) {
      desk.clearFaultFromAllHands(this.rng);
    }
    this.pushLog('ALL HANDS! 3s zero-quota sprint engaged!');
    return true;
  }

  private assignNextClient(desk: DeskFSM): void {
    const clientId = CLIENT_POOL[Math.floor(this.rng() * CLIENT_POOL.length) % CLIENT_POOL.length] ?? 'rush';
    const client = CLIENTS[clientId];
    const title = TASK_TITLES[this.taskCounter % TASK_TITLES.length] ?? 'Ship feature';
    this.taskCounter += 1;

    if (!this.gremlinFallbackActive && this.ultSprintRemainingSec <= 0) {
      this.consumeQuota(BALANCE.quota.baseTaskStartCost);
    }
    desk.assignTask(client, title, this.rng);
  }

  private recordApiAction(weight: number): void {
    if (!this.dayConfig.enableRateLimit429 || weight <= 0) return;

    this.rateLimitEvents.push({ timestampSec: this.elapsedSec, weight });
    if (this.getCurrentRateLimitHeat() > BALANCE.rateLimit429.maxWeightedActions) {
      this.rateLimitLockSec = BALANCE.rateLimit429.lockDurationSec;
      this.rateLimitEvents = [];
      this.pushLog('429 TOO MANY REQUESTS! API locked for 3.5s!');
    }
  }

  private pushLog(message: string): void {
    this.eventLog.unshift({ timeSec: this.elapsedSec, message });
    if (this.eventLog.length > 8) {
      this.eventLog.length = 8;
    }
  }
}
