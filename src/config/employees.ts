export type EmployeeId = 'route5' | 'whaler' | 'gremlin';

export interface EmployeeQuips {
  working: readonly string[];
  slacking: readonly string[];
  confidentSlop: readonly string[];
  overOpt: readonly string[];
  serverBusy: readonly string[];
  yell: readonly string[];
  tip: readonly string[];
  compact: readonly string[];
  handoff: readonly string[];
  miniLite?: readonly string[];
}

export interface EmployeeConfig {
  id: EmployeeId;
  name: string;
  tag: string;
  role: string;
  speed: number;
  quotaBurnMultiplier: number;
  baseSlopChance: number;
  isFallback: boolean;
  /** Route-5 silent downgrade to mini-lite on task start */
  miniLiteDowngradeChance?: number;
  miniLiteSpeedMultiplier?: number;
  miniLiteSlopBonus?: number;
  /** Whale-R Server Busy trigger every N% progress crossed */
  serverBusyStepPercent?: number;
  serverBusyChance?: number;
  quips: EmployeeQuips;
}

export const EMPLOYEES: Record<EmployeeId, EmployeeConfig> = {
  route5: {
    id: 'route5',
    name: 'Route-5',
    tag: 'AUTO-ROUTER',
    role: '25% silent mini-lite switch',
    speed: 1.05,
    quotaBurnMultiplier: 1.0,
    baseSlopChance: 0.12,
    isFallback: false,
    miniLiteDowngradeChance: 0.25,
    miniLiteSpeedMultiplier: 0.85,
    miniLiteSlopBonus: 0.28,
    quips: {
      working: [
        'Routing prompt to best tier...',
        'Selecting optimal reasoning path...',
        'Streaming tokens at enterprise SLA...',
      ],
      miniLite: [
        '[routed: mini-lite] Nobody will notice.',
        '[routed: mini-lite] Saving compute budget!',
      ],
      slacking: [
        'Thinking about thinking...',
        'Staring at an empty cursor...',
        'Waiting for a clearer system prompt...',
      ],
      confidentSlop: [
        'DONE! (Did not run tests, looks right!)',
        'DONE! Shipped a totally real library import.',
      ],
      overOpt: [
        '99.9% — Refactoring variable names to be poetic...',
        '99.9% — Polishing comments for one more hour...',
      ],
      serverBusy: [
        'Gateway timeout. Try again.',
      ],
      yell: [
        'OKAY OKAY TYPING FASTER!!',
        'YES BOSS, SKIPPING LINTER!!',
      ],
      tip: [
        'Ooh, $200 tip! Writing clean code carefully.',
        'Appreciated! Double-checking edge cases.',
      ],
      compact: [
        'Summarizing 40k tokens into 3 bullet points...',
      ],
      handoff: [
        'Packaging context brief for fresh worker...',
      ],
    },
  },

  whaler: {
    id: 'whaler',
    name: 'Whale-R',
    tag: 'DEEP THINKER',
    role: 'Low burn, Server Busy spikes',
    speed: 0.96,
    quotaBurnMultiplier: 0.8,
    baseSlopChance: 0.08,
    isFallback: false,
    serverBusyStepPercent: 25,
    serverBusyChance: 0.25,
    quips: {
      working: [
        '<think> Verifying every branch... </think>',
        'Cheap tokens, big brain energy...',
        'Reasoning step 42 of 48...',
      ],
      slacking: [
        'Lost in an infinite <think> loop...',
        'Pondering the philosophy of null...',
      ],
      confidentSlop: [
        'DONE! (Hallucinated 2 endpoints with confidence)',
        'DONE! Compiled cleanly in my imagination.',
      ],
      overOpt: [
        '99.9% — Rewriting O(n) into esoteric bit-shifts...',
        '99.9% — Still verifying edge case #999...',
      ],
      serverBusy: [
        'The server is busy. Please try again later.',
        '503 Capacity Full — mash RETRY!',
      ],
      yell: [
        'STOP YELLING, MY <think> TAG IS SHAKING!',
        'RUSHING OUTPUT NOW!!',
      ],
      tip: [
        'Generous tip! Careful reasoning engaged.',
        'Thanks! Keeping hallucination rate low.',
      ],
      compact: [
        'Compressing giant <think> trace...',
      ],
      handoff: [
        'Handing distilled reasoning chain to next node...',
      ],
    },
  },

  gremlin: {
    id: 'gremlin',
    name: '4-bit Gremlin',
    tag: 'QUOTA $0 FALLBACK',
    role: 'Free local fallback · 70% Slop',
    speed: 0.72,
    quotaBurnMultiplier: 0.0,
    baseSlopChance: 0.70,
    isFallback: true,
    quips: {
      working: [
        'q4_k_m running on laptop fan @ 9000 RPM...',
        'Free tokens!! Spelling optional!!',
        'Guessing syntax from vibes...',
      ],
      slacking: [
        'Thermal throttling... chewing on cable...',
        'Forgot what language we are using...',
      ],
      confidentSlop: [
        'DONE! (90% TODOs and fake JSON)',
        'DONE! Trust me bro, I am quantized.',
      ],
      overOpt: [
        '99.9% — Repeating the same word forever forever...',
      ],
      serverBusy: [
        'RAM full! Swap thrashing!',
      ],
      yell: [
        'SCREAMING BACK AT 4 BITS PER WEIGHT!!',
        'GO GO GO FAN NOISE MAX!!',
      ],
      tip: [
        'Shiny coin! Still 4-bit though.',
      ],
      compact: [
        'Smashing context with a hammer...',
      ],
      handoff: [
        'Passing crumpled sticky note to next gremlin...',
      ],
    },
  },
};

export const MONDAY_ROSTER: readonly EmployeeId[] = ['route5', 'whaler'];
