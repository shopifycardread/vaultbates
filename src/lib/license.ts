import type {
  LicenseInfo,
  LicensePermission,
  LicenseProvider,
} from '../types/license';
import type { UpgradeDetail } from '../components/UpgradeModal';

const LS_KEY = 'vb:license';
const REFRESH_24H = 24 * 60 * 60 * 1000;
const GRACE_30D = 30 * 24 * 60 * 60 * 1000;

const DEFAULT_LICENSE: LicenseInfo = { tier: 'free', status: 'unchecked' };

/** All four permissions are pro-gated; drop one from this list to make it free. */
const PRO_ONLY: readonly LicensePermission[] = [
  'multi-file',
  'unlimited-pages',
  'search-redact',
  'audit-log',
];

function readStored(): LicenseInfo | null {
  try {
    const raw = localStorage.getItem(LS_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (parsed && typeof parsed === 'object' && 'tier' in parsed)
      return parsed as LicenseInfo;
    return null;
  } catch {
    return null;
  }
}

export function getLicense(): LicenseInfo {
  const parsed = readStored();
  if (!parsed || parsed.tier !== 'pro') return { ...DEFAULT_LICENSE };
  let status = parsed.status;
  const expMs = parsed.expiresAt ? Date.parse(parsed.expiresAt) : NaN;
  if (status !== 'invalid' && Number.isFinite(expMs) && expMs < Date.now())
    status = 'expired';
  else if (
    status === 'valid' &&
    parsed.validatedAt !== undefined &&
    parsed.validatedAt !== null &&
    Date.now() - parsed.validatedAt > GRACE_30D
  )
    status = 'unchecked';
  return { ...parsed, status };
}

export function saveLicense(info: LicenseInfo): void {
  try {
    localStorage.setItem(LS_KEY, JSON.stringify(info));
  } catch {
    // storage unavailable (private mode); license simply isn't persisted
  }
  emitLicenseChange();
}

/** Components that read the license via useLicense() re-render on these. */
const licenseListeners = new Set<() => void>();
function emitLicenseChange(): void {
  licenseListeners.forEach((l) => l());
}
export function onLicenseChange(fn: () => void): () => void {
  licenseListeners.add(fn);
  return () => {
    licenseListeners.delete(fn);
  };
}

export function clearLicense(): void {
  try {
    localStorage.removeItem(LS_KEY);
  } catch {
    // ignore
  }
  emitLicenseChange();
}

export interface ValidateResult {
  valid: boolean;
  info?: Partial<LicenseInfo>;
  error?: string;
}

/** Per-tier product IDs from .env (see .env.example); keys match the tier
 *  ids in src/components/pricing.ts. Omit tierId to validate the whole
 *  store (no product_id). */
const LS_TIER_PRODUCTS: Record<string, string | undefined> = {
  'pro-monthly': import.meta.env.VITE_LS_PRODUCT_ID_PRO_MONTHLY,
  'pro-yearly': import.meta.env.VITE_LS_PRODUCT_ID_PRO_YEARLY,
  'founder-lifetime': import.meta.env.VITE_LS_PRODUCT_ID_FOUNDER,
  'firm-5': import.meta.env.VITE_LS_PRODUCT_ID_FIRM,
};
// Polar ships two products: PRO covers monthly/yearly/founder, FIRM covers firms.
const POLAR_TIER_PRODUCTS: Record<string, string | undefined> = {
  'pro-monthly': import.meta.env.VITE_POLAR_PRODUCT_ID_PRO,
  'pro-yearly': import.meta.env.VITE_POLAR_PRODUCT_ID_PRO,
  'founder-lifetime': import.meta.env.VITE_POLAR_PRODUCT_ID_PRO,
  'firm-5': import.meta.env.VITE_POLAR_PRODUCT_ID_FIRM,
};

export async function validateKey(
  key: string,
  tierId?: string,
): Promise<ValidateResult> {
  const k = key.trim();
  if (!k) return { valid: false, error: 'Empty license key' };
  if (import.meta.env.DEV && k === 'VAULT-TEST-PRO')
    return {
      valid: true,
      info: {
        tier: 'pro',
        instanceId: 'dev-test',
        expiresAt: null,
        provider: 'dev',
      },
    };
  const provider = import.meta.env
    .VITE_LICENSE_PROVIDER as LicenseProvider | undefined;
  if (provider === 'lemonsqueezy') {
    const url =
      `https://api.lemonsqueezy.com/v1/licenses/validate` +
      `?license_key=${encodeURIComponent(k)}` +
      `&store_id=${import.meta.env.VITE_LS_STORE_ID ?? ''}` +
      `&product_id=${LS_TIER_PRODUCTS[tierId ?? ''] ?? ''}`;
    try {
      const res = await fetch(url);
      if (!res.ok) return { valid: false, error: 'Invalid or expired license key' };
      const json: unknown = await res.json();
      const body = (json as { data?: Record<string, unknown> })?.data ?? json;
      const b = body as {
        valid?: boolean;
        instance_id?: string;
        expires_at?: string | null;
      };
      if (b?.valid)
        return {
          valid: true,
          info: {
            tier: 'pro',
            instanceId: b.instance_id ?? null,
            expiresAt: b.expires_at ?? null,
            provider: 'lemonsqueezy',
          },
        };
      return { valid: false, error: 'Invalid or expired license key' };
    } catch {
      return { valid: false, error: 'Unable to reach license provider' };
    }
  }
  if (provider === 'polar') {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    const polarKey = import.meta.env.VITE_POLAR_PUBLIC_KEY;
    if (polarKey) headers['Authorization'] = `Bearer ${polarKey}`;
    try {
      const res = await fetch('https://api.polar.sh/v1/licenses/validate', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          license_key: k,
          product_id: POLAR_TIER_PRODUCTS[tierId ?? ''] ?? '',
        }),
      });
      if (!res.ok)
        return { valid: false, error: 'Invalid or expired license key' };
      const b = (await res.json()) as {
        valid?: boolean;
        instance_id?: string;
        expires_at?: string | null;
      };
      if (b?.valid)
        return {
          valid: true,
          info: {
            tier: 'pro',
            instanceId: b.instance_id ?? null,
            expiresAt: b.expires_at ?? null,
            provider: 'polar',
          },
        };
      return { valid: false, error: 'Invalid or expired license key' };
    } catch {
      return { valid: false, error: 'Unable to reach license provider' };
    }
  }
  return {
    valid: false,
    error: 'No license provider configured (set VITE_LICENSE_PROVIDER)',
  };
}

export async function activateLicense(key: string): Promise<LicenseInfo> {
  const res = await validateKey(key);
  if (!res.valid || !res.info)
    throw new Error(res.error ?? 'Invalid license key');
  const info: LicenseInfo = {
    ...DEFAULT_LICENSE,
    tier: 'pro',
    status: 'valid',
    key,
    validatedAt: Date.now(),
    ...res.info,
  };
  saveLicense(info);
  return info;
}

export function deactivateLicense(): void {
  clearLicense();
}

export function isPro(): boolean {
  return getLicense().tier === 'pro' && getLicense().status === 'valid';
}

/** Free-tier export gate: which upgrade reason blocks this batch, or null. */
export function exportGate(
  files: readonly { pageCount: number }[],
  options?: { maxPages?: number }
): UpgradeDetail | null {
  if (isPro()) return null;
  if (files.length > 1) return { reason: 'multi-file' };
  const bad = files.find((f) => f.pageCount > (options?.maxPages ?? 5));
  return bad ? { reason: 'page-limit', pageCount: bad.pageCount } : null;
}

export function can(permission: LicensePermission): boolean {
  return PRO_ONLY.includes(permission) ? isPro() : true;
}

/** Refresh online when the last check is >24h old; offline, keep a cached
 *  valid status for up to 30 days, then downgrade to 'unchecked'. */
export async function revalidateIfNeeded(): Promise<void> {
  const info = getLicense();
  if (info.tier !== 'pro' || !info.key) return;
  const expMs = info.expiresAt ? Date.parse(info.expiresAt) : NaN;
  if (Number.isFinite(expMs) && expMs < Date.now()) {
    if (info.status !== 'expired') saveLicense({ ...info, status: 'expired' });
    return;
  }
  const since =
    info.validatedAt === null || info.validatedAt === undefined
      ? Infinity
      : Date.now() - info.validatedAt;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    if (info.status === 'valid' && since > GRACE_30D)
      saveLicense({ ...info, status: 'unchecked' });
    return;
  }
  if (info.status === 'valid' && since < REFRESH_24H) return;
  const res = await validateKey(info.key);
  if (res.valid)
    saveLicense({
      ...info,
      ...res.info,
      status: 'valid',
      validatedAt: Date.now(),
    });
  else saveLicense({ ...info, status: 'invalid', validatedAt: Date.now() });
}
