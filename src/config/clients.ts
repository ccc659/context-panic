import type { DeliveryQuality } from './balance';

export type ClientId = 'rush' | 'vc_hype' | 'senior_dir' | 'scope_creep';

export interface ClientConfig {
  id: ClientId;
  label: string;
  iconFormula: string;
  shortRule: string;
  taskDurationMultiplier: number;
  payouts: Record<DeliveryQuality, number>;
  /** Scope Creep rolls back progress once at >= 75% */
  scopeCreepRollbackPercent?: number;
}

export const CLIENTS: Record<ClientId, ClientConfig> = {
  rush: {
    id: 'rush',
    label: 'RUSH CLIENT',
    iconFormula: '⏱️⚡',
    shortRule: 'Takes Slop ($70)',
    taskDurationMultiplier: 0.9,
    payouts: {
      PERFECT: 150,
      USABLE: 120,
      SLOP: 70,
    },
  },
  vc_hype: {
    id: 'vc_hype',
    label: 'VC HYPE',
    iconFormula: '💬=$$$',
    shortRule: 'Big buzzword pay',
    taskDurationMultiplier: 1.0,
    payouts: {
      PERFECT: 190,
      USABLE: 130,
      SLOP: 30,
    },
  },
  senior_dir: {
    id: 'senior_dir',
    label: 'SENIOR DIR',
    iconFormula: '🔍⚠️',
    shortRule: 'Slop = $0!',
    taskDurationMultiplier: 1.15,
    payouts: {
      PERFECT: 260,
      USABLE: 140,
      SLOP: 0,
    },
  },
  scope_creep: {
    id: 'scope_creep',
    label: 'SCOPE CREEP',
    iconFormula: '🔄❓',
    shortRule: 'Adds reqs @75%',
    taskDurationMultiplier: 1.0,
    payouts: {
      PERFECT: 210,
      USABLE: 135,
      SLOP: 0,
    },
    scopeCreepRollbackPercent: 20,
  },
};

export const CLIENT_POOL: readonly ClientId[] = ['rush', 'vc_hype', 'senior_dir', 'scope_creep'];

export const TASK_TITLES: readonly string[] = [
  'Fix prod auth loop',
  'VC pitch RAG demo',
  'Q3 SQL migration',
  'Dark mode toggle',
  'Billing webhook retry',
  'Checkout A/B test',
  'Export CSV report',
  'OAuth callback fix',
];
