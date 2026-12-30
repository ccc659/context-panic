export type BuildTarget = 'web' | 'portal';

export interface PlatformAdapter {
  readonly target: BuildTarget;
  readonly isPortal: boolean;
  readonly showWebGuide: boolean;
  readonly siteUrl: string;
  applyTargetAttribute(): void;
}

export function resolveBuildTarget(raw?: string): BuildTarget {
  return raw === 'portal' ? 'portal' : 'web';
}

export function createPlatformAdapter(
  rawTarget: string | undefined = import.meta.env.VITE_BUILD_TARGET,
  rawSiteUrl: string | undefined = import.meta.env.VITE_SITE_URL,
): PlatformAdapter {
  const target = resolveBuildTarget(rawTarget);
  const siteUrl = (rawSiteUrl && rawSiteUrl.trim().replace(/\/+$/, '')) || 'https://contextpanic.com';

  return {
    target,
    isPortal: target === 'portal',
    showWebGuide: target === 'web',
    siteUrl,
    applyTargetAttribute(): void {
      if (typeof document !== 'undefined' && document.documentElement) {
        document.documentElement.setAttribute('data-build-target', target);
      }
    },
  };
}

export const platformAdapter: PlatformAdapter = createPlatformAdapter();
