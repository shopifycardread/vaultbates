export type LicenseTier = 'free' | 'pro';
export type LicenseStatus = 'valid' | 'invalid' | 'expired' | 'unchecked';
export type LicenseProvider = 'lemonsqueezy' | 'polar' | 'dev';
export type LicensePermission =
  | 'multi-file'
  | 'unlimited-pages'
  | 'search-redact'
  | 'audit-log';

export interface LicenseInfo {
  tier: LicenseTier;
  status: LicenseStatus;
  key?: string;
  instanceId?: string | null;
  expiresAt?: string | null;
  provider?: LicenseProvider;
  validatedAt?: number | null;
}
