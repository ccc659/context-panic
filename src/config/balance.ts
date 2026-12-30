export type PromptMode = 'YELL' | 'TIP' | 'STOP';
export type GovernanceAction = 'COMPACT' | 'HANDOFF' | 'CLEAR';
export type DeliveryQuality = 'PERFECT' | 'USABLE' | 'SLOP';
export type FaultType = 'SLACKING' | 'CONFIDENT_SLOP' | 'BLAME' | 'OVER_OPT' | 'YAP_WALL' | 'SERVER_BUSY';

export interface DayConfig {
  day: number;
  label: string;
  activeDesks: number;
  daily5hQuotaCap: number; // Scales with active desks so Mon/Tue still show quota movement
  dailyKpi: number;        // Pass condition is strictly dayEarnings >= dailyKpi
  faultIntervalSec: number;
  baseFaultChance: number;
  enableRateLimit429: boolean;
  enablePeakHours: boolean;
  enableBigTechEvent: boolean;
  enableRelayOrder: boolean;
}

export const BALANCE = {
  dayDurationSec: 45,
  baseTaskDurationSec: 11, // 1.0x speed => ~9.09% progress/sec
  kpiMode: 'DAILY' as const,

  quota: {
    scope: 'SHARED' as const,   // Whole office shares one 5h bar; 0 => all desks swap to 4-bit Gremlin
    weeklyMax: 360,
    baseTaskStartCost: 2,       // Small upfront prompt cost
    baseBurnPerSec: 0.50,       // Continuous token drain while WORKING (makes Peak Hours visibly bleed)
    peakHoursLastSec: 15,
    peakHoursMultiplier: 2.0,
  },

  rateLimit429: {
    windowSec: 3.0,
    maxWeightedActions: 6.0,
    lockDurationSec: 3.5,
    // Only API/prompt actions add heat; pure UI clicks (SHIP/TRASH/close popup/appeal) = 0
    actionWeights: {
      YELL: 1.0,
      TIP: 1.0,
      STOP: 1.0,
      COMPACT: 1.0,
      HANDOFF: 1.0,
      CLEAR: 1.0,
      SERVER_BUSY_RETRY: 0.35,  // 3 clicks ~= 1.05 weight, won't insta-ban Whale-R players
      UI_ACTION: 0.0,
    },
  },

  promptModes: {
    YELL: {
      speedMultiplier: 1.8,
      boostDurationSec: 4.0,    // Re-applying refreshes timer, does NOT stack multiplier
      rotAdd: 20,
      slopChanceAdd: 0.30,
      maxSlopChance: 0.95,
      quotaCost: 0,
      canUseOnHealthyDesk: true,
    },
    TIP: {
      speedMultiplier: 0.85,
      debuffDurationSec: 4.0,   // Explicit duration (was missing)
      quotaCost: 8,
      rotAdd: 0,
      canUseOnHealthyDesk: false,
    },
    STOP: {
      usableProgressThreshold: 75,
      usableChanceAboveThreshold: 0.65,
    },
  },

  contextRot: {
    naturalPerSec: 3.0,         // ~33% per 11s task => forces governance by task 2
    warnThreshold: 50,
    warnSpeedMultiplier: 0.8,
    warnFaultBonus: 0.20,
    criticalThreshold: 75,      // Unified red line: >=75% = 100% SLOP AND dirty handoff
    criticalSpeedMultiplier: 0.5,
  },

  governance: {
    COMPACT: {
      keepProgressRatio: 1.0,
      lockSec: 1.5,
      quotaCost: 6,
      rotReduce: 50,
      rotFloor: 30,
      amnesiaChance: 0.35,      // Downgrades final delivery quality by 1 tier
      secondCompactForcesMaxRot: true,
    },
    HANDOFF: {
      keepProgressRatio: 0.90,
      lockSec: 2.5,
      quotaCost: 14,            // Tuned down from 22 so saving a $260 Senior Dir order is worth it
      cleanThresholdRot: 75,    // Aligned with contextRot.criticalThreshold
      cleanResultRot: 15,
      dirtyResultRot: 60,       // >=75% inherits hallucination bug + bounces rot back to 60%
    },
    CLEAR: {
      keepProgressRatio: 0,
      lockSec: 1.5,             // Cold-start repo re-read prevents 0s free spam
      quotaCost: 0,
      resultRot: 0,
      discardsCurrentClient: true, // Dropping a $260 order has real opportunity cost
    },
  },

  faults: {
    slackingContagionSec: 3.0,
    confidentSlopMinProgress: 45,
    trashProgressPenalty: 0.40, // Retrying Confident Slop deducts 40% progress
    overOptTriggerProgress: 99,
    yapClicksToBreak: 3,
    serverBusyClicksToWake: 3,
    scopeCreepTriggerProgress: 75,
    scopeCreepChance: 0.60,
  },

  allHandsUlt: {
    requiredProfitableDeliveries: 4, // Any delivery with payout > 0 charges ult (including RUSH Slop)
    sprintDurationSec: 3.0,          // Zero quota drain + clears all faults & yap walls
    // Removed separate 20s cooldown to avoid confusing dual-gating in a 45s day
  },

  days: [
    { day: 1, label: 'MON', activeDesks: 2, daily5hQuotaCap: 60,  dailyKpi: 350,  faultIntervalSec: 5.5, baseFaultChance: 0.32, enableRateLimit429: false, enablePeakHours: false, enableBigTechEvent: false, enableRelayOrder: false },
    { day: 2, label: 'TUE', activeDesks: 3, daily5hQuotaCap: 80,  dailyKpi: 650,  faultIntervalSec: 4.8, baseFaultChance: 0.38, enableRateLimit429: false, enablePeakHours: false, enableBigTechEvent: true,  enableRelayOrder: false },
    { day: 3, label: 'WED', activeDesks: 4, daily5hQuotaCap: 100, dailyKpi: 900,  faultIntervalSec: 4.2, baseFaultChance: 0.42, enableRateLimit429: true,  enablePeakHours: true,  enableBigTechEvent: true,  enableRelayOrder: false },
    { day: 4, label: 'THU', activeDesks: 4, daily5hQuotaCap: 100, dailyKpi: 1050, faultIntervalSec: 3.8, baseFaultChance: 0.46, enableRateLimit429: true,  enablePeakHours: true,  enableBigTechEvent: true,  enableRelayOrder: true  },
    { day: 5, label: 'FRI', activeDesks: 4, daily5hQuotaCap: 100, dailyKpi: 1200, faultIntervalSec: 3.5, baseFaultChance: 0.50, enableRateLimit429: true,  enablePeakHours: true,  enableBigTechEvent: true,  enableRelayOrder: true  },
  ] as DayConfig[],
} as const;
