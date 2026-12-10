import { useCallback, useEffect, useState } from 'react';
import {
  activateLicense,
  deactivateLicense,
  getLicense,
  onLicenseChange,
  revalidateIfNeeded,
  saveLicense,
} from '../lib/license';
import type { LicenseInfo } from '../types/license';

export function useLicense() {
  const [license, setLicense] = useState<LicenseInfo>(() => getLicense());

  useEffect(() => {
    revalidateIfNeeded().then(() => setLicense(getLicense()));
    // stay in sync when any other useLicense instance activates/deactivates
    return onLicenseChange(() => setLicense(getLicense()));
  }, []);

  const activate = useCallback(async (key: string) => {
    const info = await activateLicense(key);
    setLicense(info);
    return info;
  }, []);
  const deactivate = useCallback(() => {
    deactivateLicense();
    setLicense(getLicense());
  }, []);
  const revalidate = useCallback(async () => {
    await revalidateIfNeeded();
    setLicense(getLicense());
  }, []);
  const persist = useCallback((info: LicenseInfo) => {
    saveLicense(info);
    setLicense(info);
  }, []);

  const isPro = license.tier === 'pro' && license.status === 'valid';
  return { license, isPro, activate, deactivate, revalidate, persist };
}

export type UseLicense = ReturnType<typeof useLicense>;
