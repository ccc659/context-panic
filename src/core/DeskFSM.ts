import {
  BALANCE,
  type DeliveryQuality,
  type FaultType,
  type GovernanceAction,
} from '../config/balance';
import type { ClientConfig } from '../config/clients';
import { EMPLOYEES, type EmployeeConfig, type EmployeeId } from '../config/employees';

export type DeskState =
  | 'IDLE'
  | 'WORKING'
  | 'FAULT_STATE'
  | 'GOVERN_LOCK'
  | 'READY_TO_SHIP'
  | 'DELIVERED';

export interface DeliveryResult {
  quality: DeliveryQuality;
  payout: number;
  clientLabel: string;
  wasForcedSlop: boolean;
}

export interface DeskTickContext {
  faultIntervalSec: number;
  baseFaultChance: number;
  peakHoursMultiplier: number;
  allHandsActive: boolean;
  consumeQuota: (amount: number) => void;
  rng?: () => number;
}

export interface DeskActionResult {
  ok: boolean;
  reason?: string;
  quotaCost?: number;
  delivery?: DeliveryResult;
  burstText?: string;
}

const DELIVERED_DISPLAY_SEC = 0.75;

function pickQuip(list: readonly string[], rng: () => number): string {
  if (list.length === 0) return '';
  const idx = Math.floor(rng() * list.length) % list.length;
  return list[idx] ?? list[0];
}

function downgradeQuality(q: DeliveryQuality): DeliveryQuality {
  if (q === 'PERFECT') return 'USABLE';
  return 'SLOP';
}

export class DeskFSM {
  readonly deskIndex: number;
  baseEmployeeId: EmployeeId;
  employee: EmployeeConfig;

  state: DeskState = 'IDLE';
  client: ClientConfig | null = null;
  taskTitle = '';

  progress = 0; // 0..100
  contextRot = 0; // 0..100

  activeFault: FaultType | null = null;
  serverBusyRetries = 0;

  governAction: GovernanceAction | null = null;
  governLockRemainingSec = 0;
  governLockTotalSec = 0;

  yellTimerSec = 0;
  yellSlopBonus = 0;
  tipTimerSec = 0;

  compactCountOnTask = 0;
  amnesiaPenalty = false;
  inheritedBug = false;
  isMiniLiteRouted = false;
  scopeCreepTriggered = false;
  overOptChecked = false;
  lastWhaleMilestone = 0;

  faultCheckElapsedSec = 0;
  deliveredHoldRemainingSec = 0;

  pendingQuality: DeliveryQuality | null = null;
  lastDelivery: DeliveryResult | null = null;

  quip = 'Idle. Waiting for next ticket...';
  shakeTimerSec = 0;
  burstText = '';
  burstTimerSec = 0;

  constructor(deskIndex: number, employeeId: EmployeeId) {
    this.deskIndex = deskIndex;
    this.baseEmployeeId = employeeId;
    this.employee = EMPLOYEES[employeeId];
  }

  swapToGremlin(): void {
    if (this.employee.id === 'gremlin') return;
    this.employee = EMPLOYEES.gremlin;
    this.isMiniLiteRouted = false;
    this.quip = this.employee.quips.working[0] ?? '4-bit Gremlin online!';
    this.triggerJuice('4-BIT GREMLIN!', 0.45);
  }

  restoreBaseEmployee(): void {
    this.employee = EMPLOYEES[this.baseEmployeeId];
  }

  assignTask(client: ClientConfig, taskTitle: string, rng: () => number = Math.random): void {
    this.client = client;
    this.taskTitle = taskTitle;
    this.progress = 0;
    this.activeFault = null;
    this.serverBusyRetries = 0;
    this.governAction = null;
    this.governLockRemainingSec = 0;
    this.governLockTotalSec = 0;
    this.yellSlopBonus = 0;
    this.compactCountOnTask = 0;
    this.amnesiaPenalty = false;
    this.scopeCreepTriggered = false;
    this.overOptChecked = false;
    this.lastWhaleMilestone = 0;
    this.faultCheckElapsedSec = 0;
    this.pendingQuality = null;
    this.state = 'WORKING';

    // Route-5 silent downgrade to mini-lite
    const miniChance = this.employee.miniLiteDowngradeChance ?? 0;
    this.isMiniLiteRouted = miniChance > 0 && rng() < miniChance;

    if (this.isMiniLiteRouted && this.employee.quips.miniLite) {
      this.quip = pickQuip(this.employee.quips.miniLite, rng);
    } else {
      this.quip = pickQuip(this.employee.quips.working, rng);
    }
  }

  getEffectiveSpeed(allHandsActive: boolean): number {
    let speed = this.employee.speed;
    if (this.isMiniLiteRouted && this.employee.miniLiteSpeedMultiplier) {
      speed *= this.employee.miniLiteSpeedMultiplier;
    }
    if (this.yellTimerSec > 0) {
      speed *= BALANCE.promptModes.YELL.speedMultiplier;
    }
    if (this.tipTimerSec > 0) {
      speed *= BALANCE.promptModes.TIP.speedMultiplier;
    }
    if (this.contextRot >= BALANCE.contextRot.criticalThreshold) {
      speed *= BALANCE.contextRot.criticalSpeedMultiplier;
    } else if (this.contextRot >= BALANCE.contextRot.warnThreshold) {
      speed *= BALANCE.contextRot.warnSpeedMultiplier;
    }
    if (allHandsActive) {
      speed *= 1.5;
    }
    return speed;
  }

  update(deltaMs: number, ctx: DeskTickContext): void {
    if (deltaMs <= 0) return;
    const deltaSec = deltaMs / 1000;
    const rng = ctx.rng ?? Math.random;

    // Visual juice timers (strictly delta-time driven)
    if (this.shakeTimerSec > 0) {
      this.shakeTimerSec = Math.max(0, this.shakeTimerSec - deltaSec);
    }
    if (this.burstTimerSec > 0) {
      this.burstTimerSec = Math.max(0, this.burstTimerSec - deltaSec);
      if (this.burstTimerSec === 0) {
        this.burstText = '';
      }
    }

    // Prompt buff/debuff timers
    if (this.yellTimerSec > 0) {
      this.yellTimerSec = Math.max(0, this.yellTimerSec - deltaSec);
    }
    if (this.tipTimerSec > 0) {
      this.tipTimerSec = Math.max(0, this.tipTimerSec - deltaSec);
    }

    if (this.state === 'DELIVERED') {
      this.deliveredHoldRemainingSec = Math.max(0, this.deliveredHoldRemainingSec - deltaSec);
      if (this.deliveredHoldRemainingSec === 0) {
        this.client = null;
        this.taskTitle = '';
        this.progress = 0;
        this.pendingQuality = null;
        this.state = 'IDLE';
        this.quip = 'Ready for next ticket...';
      }
      return;
    }

    if (this.state === 'GOVERN_LOCK') {
      this.governLockRemainingSec = Math.max(0, this.governLockRemainingSec - deltaSec);
      if (this.governLockRemainingSec === 0) {
        const finishedAction = this.governAction;
        this.governAction = null;
        this.governLockTotalSec = 0;
        if (finishedAction === 'CLEAR' || !this.client) {
          this.client = null;
          this.taskTitle = '';
          this.progress = 0;
          this.state = 'IDLE';
          this.quip = 'Context wiped. Ready for fresh ticket.';
        } else {
          this.state = 'WORKING';
          this.quip = pickQuip(this.employee.quips.working, rng);
        }
      }
      return;
    }

    if (this.state !== 'WORKING' || !this.client) {
      return;
    }

    // Continuous token burn while WORKING (0 during ALL HANDS sprint or Gremlin fallback)
    if (!ctx.allHandsActive && this.employee.quotaBurnMultiplier > 0) {
      const burn =
        BALANCE.quota.baseBurnPerSec *
        this.employee.quotaBurnMultiplier *
        ctx.peakHoursMultiplier *
        deltaSec;
      ctx.consumeQuota(burn);
    }

    // Natural Context Rot accumulation
    this.contextRot = Math.min(100, this.contextRot + BALANCE.contextRot.naturalPerSec * deltaSec);

    // Advance task progress
    const effectiveSpeed = this.getEffectiveSpeed(ctx.allHandsActive);
    const taskDuration = BALANCE.baseTaskDurationSec * this.client.taskDurationMultiplier;
    const progressGain = (100 / taskDuration) * effectiveSpeed * deltaSec;
    this.progress = Math.min(100, this.progress + progressGain);

    // Whale-R Server Busy check every 25% milestone (suppressed during ALL HANDS sprint)
    if (
      !ctx.allHandsActive &&
      this.employee.serverBusyStepPercent &&
      this.employee.serverBusyChance
    ) {
      const milestone = Math.floor(this.progress / this.employee.serverBusyStepPercent);
      if (milestone > this.lastWhaleMilestone && milestone < 4) {
        this.lastWhaleMilestone = milestone;
        if (rng() < this.employee.serverBusyChance) {
          this.enterFault('SERVER_BUSY', rng);
          return;
        }
      }
    }

    // Scope Creep client trigger at >= 75% (once per task, suppressed during ALL HANDS)
    if (
      !ctx.allHandsActive &&
      this.client.id === 'scope_creep' &&
      !this.scopeCreepTriggered &&
      this.progress >= BALANCE.faults.scopeCreepTriggerProgress
    ) {
      this.scopeCreepTriggered = true;
      if (rng() < BALANCE.faults.scopeCreepChance) {
        const rollback = this.client.scopeCreepRollbackPercent ?? 20;
        this.progress = Math.max(0, this.progress - rollback);
        this.quip = 'Client: "Quick tweak — can we also add AI blockchain?"';
        this.triggerJuice(`SCOPE CREEP -${rollback}%`, 0.4);
      }
    }

    // Over-Optimizing check at >= 99% (suppressed during ALL HANDS)
    if (
      !ctx.allHandsActive &&
      !this.overOptChecked &&
      this.progress >= BALANCE.faults.overOptTriggerProgress
    ) {
      this.overOptChecked = true;
      const overOptChance = Math.min(
        0.85,
        ctx.baseFaultChance * 0.75 +
          (this.contextRot >= BALANCE.contextRot.warnThreshold
            ? BALANCE.contextRot.warnFaultBonus
            : 0),
      );
      if (rng() < overOptChance) {
        this.progress = 99.9;
        this.enterFault('OVER_OPT', rng);
        return;
      }
    }

    // Task completion -> READY_TO_SHIP
    if (this.progress >= 100) {
      this.progress = 100;
      this.pendingQuality = this.evaluateNormalQuality(rng);
      this.state = 'READY_TO_SHIP';
      this.quip =
        this.pendingQuality === 'SLOP'
          ? 'Ready to ship... (smells like Slop!)'
          : `Ready to ship! [${this.pendingQuality}]`;
      return;
    }

    // Periodic fault roll (suppressed during ALL HANDS sprint)
    if (!ctx.allHandsActive) {
      this.faultCheckElapsedSec += deltaSec;
      if (this.faultCheckElapsedSec >= ctx.faultIntervalSec) {
        this.faultCheckElapsedSec -= ctx.faultIntervalSec;
        const rotBonus =
          this.contextRot >= BALANCE.contextRot.warnThreshold
            ? BALANCE.contextRot.warnFaultBonus
            : 0;
        const chance = Math.min(0.95, ctx.baseFaultChance + rotBonus);
        if (rng() < chance) {
          const canConfidentSlop = this.progress >= BALANCE.faults.confidentSlopMinProgress;
          const fault: FaultType =
            canConfidentSlop && rng() < 0.45 ? 'CONFIDENT_SLOP' : 'SLACKING';
          this.enterFault(fault, rng);
        }
      }
    }
  }

  enterFault(fault: FaultType, rng: () => number = Math.random): void {
    this.state = 'FAULT_STATE';
    this.activeFault = fault;
    this.serverBusyRetries = 0;

    if (fault === 'SLACKING') {
      this.quip = pickQuip(this.employee.quips.slacking, rng);
      this.triggerJuice('SLACKING!', 0.25);
    } else if (fault === 'CONFIDENT_SLOP') {
      this.quip = pickQuip(this.employee.quips.confidentSlop, rng);
      this.triggerJuice('FAKE DONE!', 0.35);
    } else if (fault === 'OVER_OPT') {
      this.progress = 99.9;
      this.quip = pickQuip(this.employee.quips.overOpt, rng);
      this.triggerJuice('99.9% LOOP!', 0.35);
    } else if (fault === 'SERVER_BUSY') {
      this.quip = pickQuip(this.employee.quips.serverBusy, rng);
      this.triggerJuice('SERVER BUSY!', 0.45);
    }
  }

  clearFaultFromAllHands(rng: () => number = Math.random): void {
    if (this.state === 'FAULT_STATE') {
      this.activeFault = null;
      this.serverBusyRetries = 0;
      this.state = 'WORKING';
      this.quip = pickQuip(this.employee.quips.working, rng);
    }
    this.triggerJuice('ALL HANDS!', 0.3);
  }

  applyYell(rng: () => number = Math.random): DeskActionResult {
    const canClearSlacking = this.state === 'FAULT_STATE' && this.activeFault === 'SLACKING';
    const canBoostWorking =
      this.state === 'WORKING' && BALANCE.promptModes.YELL.canUseOnHealthyDesk;

    if (!canClearSlacking && !canBoostWorking) {
      return { ok: false, reason: 'YELL only works while WORKING or SLACKING' };
    }

    if (canClearSlacking) {
      this.activeFault = null;
      this.state = 'WORKING';
    }

    // Refresh boost timer without stacking multiplier
    this.yellTimerSec = BALANCE.promptModes.YELL.boostDurationSec;
    this.contextRot = Math.min(100, this.contextRot + BALANCE.promptModes.YELL.rotAdd);
    this.yellSlopBonus = Math.min(
      BALANCE.promptModes.YELL.maxSlopChance,
      this.yellSlopBonus + BALANCE.promptModes.YELL.slopChanceAdd,
    );

    this.quip = pickQuip(this.employee.quips.yell, rng);
    this.triggerJuice('YELL! 1.8x', 0.35);

    return {
      ok: true,
      quotaCost: BALANCE.promptModes.YELL.quotaCost,
      burstText: 'YELL! 1.8x',
    };
  }

  applyTip(
    availableQuota: number,
    allHandsActive: boolean,
    rng: () => number = Math.random,
  ): DeskActionResult {
    if (this.state !== 'FAULT_STATE' || this.activeFault !== 'SLACKING') {
      return { ok: false, reason: 'TIP only resolves SLACKING faults' };
    }

    const cost = allHandsActive ? 0 : BALANCE.promptModes.TIP.quotaCost;
    if (availableQuota < cost) {
      return { ok: false, reason: 'Insufficient quota for TIP' };
    }

    this.activeFault = null;
    this.state = 'WORKING';
    this.tipTimerSec = BALANCE.promptModes.TIP.debuffDurationSec;
    this.quip = pickQuip(this.employee.quips.tip, rng);
    this.triggerJuice('TIPPED +CLEAN', 0.2);

    return {
      ok: true,
      quotaCost: cost,
      burstText: 'TIPPED!',
    };
  }

  applyStop(rng: () => number = Math.random): DeskActionResult {
    if (!this.client) {
      return { ok: false, reason: 'No active task to STOP' };
    }

    if (this.state === 'FAULT_STATE' && this.activeFault === 'OVER_OPT') {
      this.activeFault = null;
      this.progress = 100;
      this.pendingQuality = this.evaluateNormalQuality(rng);
      this.state = 'READY_TO_SHIP';
      this.quip = `Cut 99.9% loop cleanly! [${this.pendingQuality}]`;
      this.triggerJuice(`CUT -> ${this.pendingQuality}`, 0.25);
      return { ok: true, quotaCost: 0, burstText: `CUT -> ${this.pendingQuality}` };
    }

    if (this.state !== 'WORKING') {
      return { ok: false, reason: 'STOP only works while WORKING or on OVER_OPT' };
    }

    let quality: DeliveryQuality;
    if (this.contextRot >= BALANCE.contextRot.criticalThreshold || this.inheritedBug) {
      quality = 'SLOP';
    } else if (this.progress >= BALANCE.promptModes.STOP.usableProgressThreshold) {
      quality = rng() < BALANCE.promptModes.STOP.usableChanceAboveThreshold ? 'USABLE' : 'SLOP';
      if (this.amnesiaPenalty) {
        quality = downgradeQuality(quality);
      }
    } else {
      quality = 'SLOP';
    }

    this.pendingQuality = quality;
    this.state = 'READY_TO_SHIP';
    this.quip = `Force-stopped at ${Math.floor(this.progress)}% -> ${quality}`;
    this.triggerJuice(`STOP -> ${quality}`, 0.25);

    return { ok: true, quotaCost: 0, burstText: `STOP -> ${quality}` };
  }

  applyGovernance(
    action: GovernanceAction,
    availableQuota: number,
    allHandsActive: boolean,
    rng: () => number = Math.random,
  ): DeskActionResult {
    if (this.state === 'IDLE' || this.state === 'GOVERN_LOCK' || this.state === 'DELIVERED') {
      return { ok: false, reason: `Cannot run /${action.toLowerCase()} in ${this.state}` };
    }

    const cfg = BALANCE.governance[action];
    const cost = allHandsActive ? 0 : cfg.quotaCost;
    if (availableQuota < cost) {
      return { ok: false, reason: `Insufficient quota for /${action.toLowerCase()}` };
    }

    this.activeFault = null;
    this.serverBusyRetries = 0;
    this.pendingQuality = null;
    this.governAction = action;
    this.governLockTotalSec = cfg.lockSec;
    this.governLockRemainingSec = cfg.lockSec;
    this.state = 'GOVERN_LOCK';

    if (action === 'COMPACT') {
      const compactCfg = BALANCE.governance.COMPACT;
      this.progress = Math.min(100, this.progress * compactCfg.keepProgressRatio);
      if (compactCfg.secondCompactForcesMaxRot && this.compactCountOnTask >= 1) {
        this.contextRot = 100;
        this.compactCountOnTask += 1;
        this.quip = '2nd /compact COLLAPSED context! ROT = 100%!';
        this.triggerJuice('COMPACT BOOM! ROT 100%', 0.55);
        return { ok: true, quotaCost: cost, burstText: 'ROT 100%!' };
      }

      this.contextRot = Math.max(compactCfg.rotFloor, this.contextRot - compactCfg.rotReduce);
      this.compactCountOnTask += 1;
      if (rng() < compactCfg.amnesiaChance) {
        this.amnesiaPenalty = true;
        this.quip = 'Compacted — wait, what was the spec again? (Amnesia!)';
        this.triggerJuice('/compact (AMNESIA!)', 0.35);
        return { ok: true, quotaCost: cost, burstText: 'AMNESIA!' };
      }
      this.quip = pickQuip(this.employee.quips.compact, rng);
      this.triggerJuice('/compact OK', 0.2);
      return { ok: true, quotaCost: cost, burstText: '/compact OK' };
    }

    if (action === 'HANDOFF') {
      const handoffCfg = BALANCE.governance.HANDOFF;
      this.progress = Math.min(100, this.progress * handoffCfg.keepProgressRatio);
      this.compactCountOnTask = 0;
      this.amnesiaPenalty = false;
      this.yellSlopBonus = 0;

      if (this.contextRot >= handoffCfg.cleanThresholdRot) {
        this.contextRot = handoffCfg.dirtyResultRot;
        this.inheritedBug = true;
        this.quip = 'Dirty handoff! Inherited hallucinated bug (Rot -> 60%)!';
        this.triggerJuice('DIRTY HANDOFF!', 0.45);
        return { ok: true, quotaCost: cost, burstText: 'DIRTY HANDOFF!' };
      }

      this.contextRot = handoffCfg.cleanResultRot;
      this.inheritedBug = false;
      this.quip = pickQuip(this.employee.quips.handoff, rng);
      this.triggerJuice('CLEAN HANDOFF!', 0.2);
      return { ok: true, quotaCost: cost, burstText: 'CLEAN HANDOFF!' };
    }

    // CLEAR
    this.progress = 0;
    this.contextRot = BALANCE.governance.CLEAR.resultRot;
    this.compactCountOnTask = 0;
    this.amnesiaPenalty = false;
    this.inheritedBug = false;
    this.yellSlopBonus = 0;
    this.isMiniLiteRouted = false;
    if (BALANCE.governance.CLEAR.discardsCurrentClient) {
      this.client = null;
      this.taskTitle = '';
    }
    this.quip = 'Cold-starting fresh context...';
    this.triggerJuice('/clear RESET', 0.2);
    return { ok: true, quotaCost: cost, burstText: '/clear RESET' };
  }

  retryServerBusy(rng: () => number = Math.random): DeskActionResult {
    if (this.state !== 'FAULT_STATE' || this.activeFault !== 'SERVER_BUSY') {
      return { ok: false, reason: 'Desk is not in SERVER_BUSY state' };
    }

    this.serverBusyRetries += 1;
    const needed = BALANCE.faults.serverBusyClicksToWake;
    if (this.serverBusyRetries >= needed) {
      this.activeFault = null;
      this.serverBusyRetries = 0;
      this.state = 'WORKING';
      this.quip = pickQuip(this.employee.quips.working, rng);
      this.triggerJuice('WOKE UP!', 0.2);
      return { ok: true, quotaCost: 0, burstText: 'WOKE UP!' };
    }

    this.triggerJuice(`RETRY ${this.serverBusyRetries}/${needed}`, 0.2);
    return {
      ok: true,
      quotaCost: 0,
      burstText: `RETRY ${this.serverBusyRetries}/${needed}`,
    };
  }

  ship(): DeskActionResult {
    if (!this.client) {
      return { ok: false, reason: 'No client to ship' };
    }

    let quality: DeliveryQuality;
    let wasForcedSlop = false;

    if (this.state === 'FAULT_STATE' && this.activeFault === 'CONFIDENT_SLOP') {
      quality = 'SLOP';
      wasForcedSlop = true;
      this.activeFault = null;
    } else if (this.state === 'READY_TO_SHIP' && this.pendingQuality) {
      quality = this.pendingQuality;
    } else {
      return { ok: false, reason: 'Task is not ready to ship' };
    }

    const payout = this.client.payouts[quality];
    const delivery: DeliveryResult = {
      quality,
      payout,
      clientLabel: this.client.label,
      wasForcedSlop,
    };

    this.lastDelivery = delivery;
    this.deliveredHoldRemainingSec = DELIVERED_DISPLAY_SEC;
    this.state = 'DELIVERED';

    const label = payout > 0 ? `+$${payout} ${quality}` : `$0 ${quality}!`;
    this.quip = payout > 0 ? `Shipped! Earned $${payout} (${quality}).` : `Rejected ${quality}! $0 payout.`;
    this.triggerJuice(label, payout > 0 ? 0.2 : 0.45);

    return {
      ok: true,
      quotaCost: 0,
      delivery,
      burstText: label,
    };
  }

  trash(rng: () => number = Math.random): DeskActionResult {
    const canTrashConfidentSlop =
      this.state === 'FAULT_STATE' && this.activeFault === 'CONFIDENT_SLOP';
    const canTrashReadySlop =
      this.state === 'READY_TO_SHIP' && this.pendingQuality === 'SLOP';

    if (!canTrashConfidentSlop && !canTrashReadySlop) {
      return { ok: false, reason: 'Nothing to trash on this desk' };
    }

    const penaltyPercent = BALANCE.faults.trashProgressPenalty * 100;
    this.progress = Math.max(0, this.progress - penaltyPercent);
    this.activeFault = null;
    this.pendingQuality = null;
    this.state = 'WORKING';
    this.quip = pickQuip(this.employee.quips.working, rng);
    this.triggerJuice(`TRASH -${penaltyPercent}%`, 0.3);

    return {
      ok: true,
      quotaCost: 0,
      burstText: `TRASH -${penaltyPercent}%`,
    };
  }

  private evaluateNormalQuality(rng: () => number): DeliveryQuality {
    // Unified critical red line: >= 75% Context Rot OR inherited dirty handoff bug => 100% SLOP
    if (this.contextRot >= BALANCE.contextRot.criticalThreshold || this.inheritedBug) {
      return 'SLOP';
    }

    const miniBonus = this.isMiniLiteRouted ? (this.employee.miniLiteSlopBonus ?? 0) : 0;
    const totalSlopChance = Math.min(
      BALANCE.promptModes.YELL.maxSlopChance,
      this.employee.baseSlopChance + miniBonus + this.yellSlopBonus,
    );

    let quality: DeliveryQuality = rng() < totalSlopChance ? 'SLOP' : 'PERFECT';
    if (this.amnesiaPenalty) {
      quality = downgradeQuality(quality);
    }
    return quality;
  }

  private triggerJuice(text: string, shakeSec: number): void {
    this.burstText = text;
    this.burstTimerSec = 1.1;
    this.shakeTimerSec = Math.max(this.shakeTimerSec, shakeSec);
  }
}
