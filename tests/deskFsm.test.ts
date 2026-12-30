import { describe, expect, it, vi } from 'vitest';
import { BALANCE } from '../src/config/balance';
import { CLIENTS } from '../src/config/clients';
import { DeskFSM } from '../src/core/DeskFSM';
import { GameStore } from '../src/core/GameStore';
import { createSafeStorage, type StorageLike } from '../src/platform/SafeStorage';

function fixedRng(value: number): () => number {
  return () => value;
}

describe('Prompt Panic! Core Engine (DeskFSM & GameStore)', () => {
  it('reduces rot on first /compact and explodes to rot=100 on second /compact', () => {
    const desk = new DeskFSM(0, 'route5');
    desk.assignTask(CLIENTS.senior_dir, 'Q3 SQL migration', fixedRng(0.9));
    desk.progress = 60;
    desk.contextRot = 65;

    // First /compact: reduces by 50, floored at 30; rng=0.9 avoids 35% amnesia
    const first = desk.applyGovernance('COMPACT', 100, false, fixedRng(0.9));
    expect(first.ok).toBe(true);
    expect(desk.state).toBe('GOVERN_LOCK');
    expect(desk.progress).toBe(60);
    expect(desk.contextRot).toBe(BALANCE.governance.COMPACT.rotFloor);
    expect(desk.amnesiaPenalty).toBe(false);

    // Advance lock via delta-time (1.5s)
    desk.update(BALANCE.governance.COMPACT.lockSec * 1000, {
      faultIntervalSec: 10,
      baseFaultChance: 0,
      peakHoursMultiplier: 1,
      allHandsActive: false,
      consumeQuota: () => {},
      rng: fixedRng(0.9),
    });
    expect(desk.state).toBe('WORKING');

    // Second /compact on the same task explodes rot to 100
    const second = desk.applyGovernance('COMPACT', 100, false, fixedRng(0.9));
    expect(second.ok).toBe(true);
    expect(desk.contextRot).toBe(100);
  });

  it('applies /compact amnesia downgrade (PERFECT -> USABLE) when rng < 0.35', () => {
    const desk = new DeskFSM(0, 'route5');
    desk.assignTask(CLIENTS.senior_dir, 'Q3 SQL migration', fixedRng(0.9));
    desk.progress = 90;
    desk.contextRot = 55;

    const res = desk.applyGovernance('COMPACT', 100, false, fixedRng(0.1));
    expect(res.ok).toBe(true);
    expect(desk.amnesiaPenalty).toBe(true);

    // Clear lock and finish task cleanly with high rng (would normally be PERFECT)
    desk.update(BALANCE.governance.COMPACT.lockSec * 1000, {
      faultIntervalSec: 100,
      baseFaultChance: 0,
      peakHoursMultiplier: 1,
      allHandsActive: false,
      consumeQuota: () => {},
      rng: fixedRng(0.9),
    });
    desk.update(5000, {
      faultIntervalSec: 100,
      baseFaultChance: 0,
      peakHoursMultiplier: 1,
      allHandsActive: false,
      consumeQuota: () => {},
      rng: fixedRng(0.9),
    });
    expect(desk.state).toBe('READY_TO_SHIP');
    expect(desk.pendingQuality).toBe('USABLE');
  });

  it('branches /handoff cleanly below cleanThresholdRot vs dirty at/above threshold (75% & 80%)', () => {
    const threshold = BALANCE.governance.HANDOFF.cleanThresholdRot; // 75 per locked balance.ts

    // Clean handoff just below threshold (rot = 74)
    const cleanDesk = new DeskFSM(0, 'route5');
    cleanDesk.assignTask(CLIENTS.senior_dir, 'Clean Handoff', fixedRng(0.9));
    cleanDesk.progress = 80;
    cleanDesk.contextRot = threshold - 1;

    const cleanRes = cleanDesk.applyGovernance('HANDOFF', 100, false, fixedRng(0.9));
    expect(cleanRes.ok).toBe(true);
    expect(cleanDesk.progress).toBeCloseTo(72, 5); // 90% kept
    expect(cleanDesk.contextRot).toBe(BALANCE.governance.HANDOFF.cleanResultRot);
    expect(cleanDesk.inheritedBug).toBe(false);

    // Dirty handoff at threshold (rot = 75) and at rot = 80
    for (const dirtyRot of [threshold, 80]) {
      const dirtyDesk = new DeskFSM(1, 'whaler');
      dirtyDesk.assignTask(CLIENTS.senior_dir, 'Dirty Handoff', fixedRng(0.9));
      dirtyDesk.progress = 80;
      dirtyDesk.contextRot = dirtyRot;

      const dirtyRes = dirtyDesk.applyGovernance('HANDOFF', 100, false, fixedRng(0.9));
      expect(dirtyRes.ok).toBe(true);
      expect(dirtyDesk.progress).toBeCloseTo(72, 5);
      expect(dirtyDesk.contextRot).toBe(BALANCE.governance.HANDOFF.dirtyResultRot);
      expect(dirtyDesk.inheritedBug).toBe(true);

      // Inherited bug forces SLOP on completion
      dirtyDesk.update(BALANCE.governance.HANDOFF.lockSec * 1000, {
        faultIntervalSec: 100,
        baseFaultChance: 0,
        peakHoursMultiplier: 1,
        allHandsActive: false,
        consumeQuota: () => {},
        rng: fixedRng(0.99),
      });
      dirtyDesk.progress = 98;
      dirtyDesk.update(2000, {
        faultIntervalSec: 100,
        baseFaultChance: 0,
        peakHoursMultiplier: 1,
        allHandsActive: false,
        consumeQuota: () => {},
        rng: fixedRng(0.99),
      });
      expect(dirtyDesk.state).toBe('READY_TO_SHIP');
      expect(dirtyDesk.pendingQuality).toBe('SLOP');
    }
  });

  it('auto-swaps all active desks to 4-bit Gremlin when shared 5h quota hits 0', () => {
    const store = new GameStore({ dayIndex: 0, rng: fixedRng(0.9) });
    store.startDay();
    expect(store.desks.length).toBe(2);
    expect(store.gremlinFallbackActive).toBe(false);
    expect(store.desks[0].employee.id).toBe('route5');
    expect(store.desks[1].employee.id).toBe('whaler');

    // Drain remaining 5h quota to 0
    store.consumeQuota(store.quota5h);
    expect(store.quota5h).toBe(0);
    expect(store.gremlinFallbackActive).toBe(true);
    expect(store.desks.every((d) => d.employee.id === 'gremlin')).toBe(true);
    expect(store.desks[0].employee.quotaBurnMultiplier).toBe(0);
    expect(store.desks[0].employee.baseSlopChance).toBe(0.7);
  });

  it('evaluates STOP quality at 70% (<75% => SLOP) vs 80% (>=75% => 65% USABLE)', () => {
    // At 70% progress: always SLOP even with favorable rng
    const desk70 = new DeskFSM(0, 'route5');
    desk70.assignTask(CLIENTS.vc_hype, 'Pitch demo', fixedRng(0.9));
    desk70.progress = 70;
    desk70.contextRot = 10;
    const stop70 = desk70.applyStop(fixedRng(0.1));
    expect(stop70.ok).toBe(true);
    expect(desk70.state).toBe('READY_TO_SHIP');
    expect(desk70.pendingQuality).toBe('SLOP');

    // At 80% progress with rng < 0.65 => USABLE
    const desk80Usable = new DeskFSM(0, 'route5');
    desk80Usable.assignTask(CLIENTS.vc_hype, 'Pitch demo', fixedRng(0.9));
    desk80Usable.progress = 80;
    desk80Usable.contextRot = 10;
    const stop80Good = desk80Usable.applyStop(fixedRng(0.5));
    expect(stop80Good.ok).toBe(true);
    expect(desk80Usable.pendingQuality).toBe('USABLE');

    // At 80% progress with rng >= 0.65 => SLOP
    const desk80Slop = new DeskFSM(0, 'route5');
    desk80Slop.assignTask(CLIENTS.vc_hype, 'Pitch demo', fixedRng(0.9));
    desk80Slop.progress = 80;
    desk80Slop.contextRot = 10;
    const stop80Bad = desk80Slop.applyStop(fixedRng(0.8));
    expect(stop80Bad.ok).toBe(true);
    expect(desk80Slop.pendingQuality).toBe('SLOP');
  });

  it('advances full FSM lifecycle & ALL HANDS sprint strictly via delta-time with zero setTimeout/setInterval', () => {
    const setTimeoutSpy = vi.spyOn(globalThis, 'setTimeout');
    const setIntervalSpy = vi.spyOn(globalThis, 'setInterval');

    const store = new GameStore({ dayIndex: 0, rng: fixedRng(0.9) });
    store.startDay();

    // Verify CONFIDENT_SLOP -> TRASH deducts 40% progress
    const desk0 = store.desks[0];
    desk0.progress = 60;
    desk0.enterFault('CONFIDENT_SLOP', fixedRng(0.9));
    expect(desk0.state).toBe('FAULT_STATE');
    store.trashDesk(0);
    expect(desk0.state).toBe('WORKING');
    expect(desk0.progress).toBeCloseTo(20, 5);

    // Verify OVER_OPT -> STOP -> READY_TO_SHIP -> SHIP -> DELIVERED -> IDLE -> WORKING
    desk0.progress = 99.9;
    desk0.contextRot = 15;
    desk0.enterFault('OVER_OPT', fixedRng(0.9));
    expect(desk0.state).toBe('FAULT_STATE');
    store.applyPrompt(0, 'STOP');
    expect(desk0.state).toBe('READY_TO_SHIP');
    const shipRes = store.shipDesk(0);
    expect(shipRes.ok).toBe(true);
    expect(desk0.state).toBe('DELIVERED');
    expect(store.ultCharge).toBe(1);

    // Advance 1000ms via delta -> returns to IDLE and auto-assigns next ticket (WORKING)
    store.update(1000);
    expect(desk0.state).toBe('WORKING');

    // Charge ALL HANDS! to 4 profitable deliveries & trigger 3s zero-quota sprint
    store.ultCharge = BALANCE.allHandsUlt.requiredProfitableDeliveries;
    store.desks[1].enterFault('SLACKING', fixedRng(0.9));
    const triggered = store.triggerAllHands();
    expect(triggered).toBe(true);
    expect(store.ultSprintRemainingSec).toBe(BALANCE.allHandsUlt.sprintDurationSec);
    expect(store.desks[1].state).toBe('WORKING');

    const quotaBeforeSprint = store.quota5h;
    store.update(2000);
    expect(store.quota5h).toBe(quotaBeforeSprint); // Zero quota burn during sprint
    expect(store.ultSprintRemainingSec).toBeCloseTo(1.0, 5);

    expect(setTimeoutSpy).not.toHaveBeenCalled();
    expect(setIntervalSpy).not.toHaveBeenCalled();

    setTimeoutSpy.mockRestore();
    setIntervalSpy.mockRestore();
  });

  it('falls back cleanly to in-memory Map in SafeStorage when localStorage throws', () => {
    const brokenStorage: StorageLike = {
      getItem: () => {
        throw new Error('SecurityError');
      },
      setItem: () => {
        throw new Error('QuotaExceededError');
      },
      removeItem: () => {
        throw new Error('SecurityError');
      },
    };

    const storage = createSafeStorage(brokenStorage);
    storage.set('theme', 'dark');
    expect(storage.isUsingFallback()).toBe(true);
    expect(storage.get('theme')).toBe('dark');
    storage.remove('theme');
    expect(storage.get('theme')).toBeNull();
  });
});
