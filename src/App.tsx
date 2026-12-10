import { useEffect, useState } from 'react';
import Landing from './views/Landing';
import WorkspaceView from './views/WorkspaceView';

/**
 * VaultBates — App Root
 *
 * Hash-based routing:
 * - Default (no hash): Landing page
 * - #workspace: Full three-pane workspace
 *
 * Handles hash changes and browser back/forward.
 */
export default function App() {
  const [view, setView] = useState<'landing' | 'workspace'>('landing');

  useEffect(() => {
    const updateView = () => {
      setView(window.location.hash === '#workspace' ? 'workspace' : 'landing');
    };

    // Initial check
    updateView();

    // Listen for hash changes
    window.addEventListener('hashchange', updateView);

    return () => window.removeEventListener('hashchange', updateView);
  }, []);

  return (
    <>
      {view === 'landing' && <Landing />}
      {view === 'workspace' && <WorkspaceView />}
    </>
  );
}