import { useEffect, useState } from 'react';
import Landing from './views/Landing';
import WorkspaceView from './views/WorkspaceView';
import LicenseModal from './components/LicenseModal';
import PrivacyModal from './components/PrivacyModal';
import TermsModal from './components/TermsModal';
import UpgradeModal from './components/UpgradeModal';
import type { UpgradeDetail } from './components/UpgradeModal';

/**
 * VaultBates — App Root
 *
 * Hash-based routing:
 * - Default (no hash): Landing page
 * - #workspace: Full three-pane workspace
 *
 * Handles hash changes and browser back/forward.
 * Mounts global modals (License, Privacy, Terms, Upgrade) at root so they work
 * from both landing page and workspace.
 */
export default function App() {
  const [view, setView] = useState<'landing' | 'workspace'>('landing');
  const [licenseOpen, setLicenseOpen] = useState(false);
  const [privacyOpen, setPrivacyOpen] = useState(false);
  const [termsOpen, setTermsOpen] = useState(false);
  const [upgradeOpen, setUpgradeOpen] = useState(false);
  const [upgradeDetail, setUpgradeDetail] = useState<UpgradeDetail | undefined>();

  useEffect(() => {
    const updateView = () => {
      setView(window.location.hash === '#workspace' ? 'workspace' : 'landing');
    };

    // Initial check
    updateView();

    // Global modal handlers
    const onLicense = () => {
      setUpgradeOpen(false);
      setUpgradeDetail(undefined);
      setLicenseOpen(true);
    };
    const onPrivacy = () => setPrivacyOpen(true);
    const onTerms = () => setTermsOpen(true);
    const onUpgrade = (e: Event) => {
      const detail = (e as CustomEvent<UpgradeDetail>).detail;
      setLicenseOpen(false);
      setUpgradeDetail(detail);
      setUpgradeOpen(true);
    };

    window.addEventListener('hashchange', updateView);
    window.addEventListener('vb:request-license', onLicense);
    window.addEventListener('vb:request-privacy', onPrivacy);
    window.addEventListener('vb:request-terms', onTerms);
    window.addEventListener('vb:request-upgrade', onUpgrade);

    return () => {
      window.removeEventListener('hashchange', updateView);
      window.removeEventListener('vb:request-license', onLicense);
      window.removeEventListener('vb:request-privacy', onPrivacy);
      window.removeEventListener('vb:request-terms', onTerms);
      window.removeEventListener('vb:request-upgrade', onUpgrade);
    };
  }, []);

  return (
    <>
      {view === 'landing' && <Landing />}
      {view === 'workspace' && <WorkspaceView />}
      {licenseOpen && <LicenseModal onClose={() => setLicenseOpen(false)} />}
      {privacyOpen && <PrivacyModal onClose={() => setPrivacyOpen(false)} />}
      {termsOpen && <TermsModal onClose={() => setTermsOpen(false)} />}
      {upgradeOpen && (
        <UpgradeModal
          detail={upgradeDetail}
          onClose={() => {
            setUpgradeOpen(false);
            setUpgradeDetail(undefined);
          }}
        />
      )}
    </>
  );
}