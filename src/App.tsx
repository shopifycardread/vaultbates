import { useEffect, useState } from 'react';
import Landing from './views/Landing';
import WorkspaceView from './views/WorkspaceView';
import LicenseModal from './components/LicenseModal';
import PrivacyModal from './components/PrivacyModal';
import TermsModal from './components/TermsModal';

/**
 * VaultBates — App Root
 *
 * Hash-based routing:
 * - Default (no hash): Landing page
 * - #workspace: Full three-pane workspace
 *
 * Handles hash changes and browser back/forward.
 * Mounts global modals (License, Privacy, Terms) at root so they work
 * from both landing page and workspace.
 */
export default function App() {
  const [view, setView] = useState<'landing' | 'workspace'>('landing');
  const [licenseOpen, setLicenseOpen] = useState(false);
  const [privacyOpen, setPrivacyOpen] = useState(false);
  const [termsOpen, setTermsOpen] = useState(false);

  useEffect(() => {
    const updateView = () => {
      setView(window.location.hash === '#workspace' ? 'workspace' : 'landing');
    };

    // Initial check
    updateView();

    // Listen for hash changes
    window.addEventListener('hashchange', updateView);

    // Global modal handlers
    const onLicense = () => setLicenseOpen(true);
    const onPrivacy = () => setPrivacyOpen(true);
    const onTerms = () => setTermsOpen(true);

    window.addEventListener('hashchange', updateView);
    window.addEventListener('vb:request-license', onLicense);
    window.addEventListener('vb:request-privacy', onPrivacy);
    window.addEventListener('vb:request-terms', onTerms);

    return () => {
      window.removeEventListener('hashchange', updateView);
      window.removeEventListener('vb:request-license', onLicense);
      window.removeEventListener('vb:request-privacy', onPrivacy);
      window.removeEventListener('vb:request-terms', onTerms);
    };
  }, []);

  return (
    <>
      {view === 'landing' && <Landing />}
      {view === 'workspace' && <WorkspaceView />}
      {licenseOpen && <LicenseModal onClose={() => setLicenseOpen(false)} />}
      {privacyOpen && <PrivacyModal onClose={() => setPrivacyOpen(false)} />}
      {termsOpen && <TermsModal onClose={() => setTermsOpen(false)} />}
    </>
  );
}