import { useState } from 'react';
import { useVault } from '../store';
import { useLicense } from '../hooks/useLicense';
import { extractText, getPage } from '../lib/pdfDoc';
import { searchAndCreateBoxes } from '../lib/search';
import type { RedactionBox } from '../types';

interface RightPanelProps extends React.HTMLAttributes<HTMLDivElement> {}

/**
 * RightPanel — Three tabs: Redaction List | Search & Redact | Bates Stamp
 *
 * - Redaction List: all boxes for current file/page with delete, reason edit, burn-label toggle
 * - Search & Redact: keyword/regex patterns (SSN, email, phone, custom) with preview count and apply
 * - Bates Stamp: full configuration panel with live preview on current page
 */
export default function RightPanel(props: RightPanelProps) {
  const { state, dispatch } = useVault();
  const { isPro } = useLicense();
  const { files, currentFile, currentPage, boxes, bates } = state;

  const [activeTab, setActiveTab] = useState<'redactions' | 'search' | 'bates'>('redactions');
  const [searchQuery, setSearchQuery] = useState('');
  const [searchMode, setSearchMode] = useState<'keyword' | 'ssn' | 'email' | 'phone'>('keyword');
  const [searchResults, setSearchResults] = useState<{ boxes: RedactionBox[]; count: number } | null>(null);
  const [isSearching, setIsSearching] = useState(false);

  const currentDoc = files[currentFile];
  const boxesForFile: RedactionBox[] = boxes.filter(
    (b: RedactionBox) => b.fileKey === currentDoc?.fileKey
  );

  // Free tier: Search & Redact is a Pro feature. The buttons stay visible with
  // a brass lock but fire the upgrade modal instead of running the search.
  const requestUpgrade = () =>
    window.dispatchEvent(
      new CustomEvent('vb:request-upgrade', { detail: { reason: 'search-redact' } }),
    );

  const ProLock = () => (
    <svg
      className="ml-1.5 inline size-3.5 text-[var(--brass,#c8a24a)]"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect x="5" y="11" width="14" height="10" rx="2" />
      <path d="M8 11V7a4 4 0 0 1 8 0v4" />
    </svg>
  );

  // Tab navigation
  type TabId = 'redactions' | 'search' | 'bates';
  const tabs: { id: TabId; label: string; count?: number }[] = [
    { id: 'redactions', label: 'Redactions', count: boxesForFile.length },
    { id: 'search', label: 'Search & Redact' },
    { id: 'bates', label: 'Bates Stamp' },
  ];

  // Redaction list handlers
  const handleDeleteBox = (boxId: string) => {
    dispatch({
      type: 'boxes/set',
      boxes: boxes.filter((b: RedactionBox) => b.id !== boxId),
    });
  };

  const handleReasonChange = (boxId: string, reason: string) => {
    dispatch({
      type: 'boxes/set',
      boxes: boxes.map((b: RedactionBox) =>
        b.id === boxId ? { ...b, reason: reason || undefined } : b
      ),
    });
  };

  const handleBurnLabelToggle = (boxId: string) => {
    dispatch({
      type: 'boxes/set',
      boxes: boxes.map((b: RedactionBox) =>
        b.id === boxId ? { ...b, burnLabel: !b.burnLabel } : b
      ),
    });
  };

  // Search & Redact
  const handleSearch = async () => {
    if (!currentDoc) return;
    setIsSearching(true);

    try {
      const rec = (await import('../lib/docCache')).getRecord(currentDoc.fileKey);
      if (!rec) throw new Error('Document not found in cache');

      const pdfjsDoc = await (await import('../lib/pdfDoc')).loadPdf(rec.bytes.slice(0));
      const allPages: Awaited<ReturnType<typeof extractText>>[] = [];

      for (let i = 1; i <= currentDoc.pageCount; i++) {
        const page = await getPage(pdfjsDoc.doc, i);
        allPages.push(await extractText(page));
      }

      let pattern: RegExp;
      let defaultReason = 'Redacted';

      switch (searchMode) {
        case 'ssn':
          pattern = /\b\d{3}-\d{2}-\d{4}\b/g;
          defaultReason = 'PII';
          break;
        case 'email':
          pattern = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z]{2,}\b/gi;
          defaultReason = 'PII';
          break;
        case 'phone':
          pattern = /\b(?:\+?1[-.\s]?)?\(?\d{3}\)?[-.\s]?\d{3}[-.\s]?\d{4}\b/g;
          defaultReason = 'PII';
          break;
        case 'keyword':
        default:
          if (!searchQuery.trim()) {
            setSearchResults({ boxes: [], count: 0 });
            setIsSearching(false);
            return;
          }
          pattern = new RegExp(searchQuery.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi');
          defaultReason = 'Keyword';
      }

      const result = await searchAndCreateBoxes(allPages, currentDoc.fileKey, pattern, defaultReason);
      setSearchResults(result);
    } catch (err) {
      console.error('Search failed:', err);
      setSearchResults({ boxes: [], count: 0 });
    } finally {
      setIsSearching(false);
    }
  };

  const handleApplySearch = () => {
    if (!searchResults || searchResults.boxes.length === 0) return;

    // Dedupe against existing boxes (simple overlap check)
    const existingForFile: RedactionBox[] = boxes.filter(
      (b: RedactionBox) => b.fileKey === currentDoc?.fileKey
    );
    const newBoxes = searchResults.boxes.filter((newBox) => {
      return !existingForFile.some((existing: RedactionBox) => {
        if (existing.pageNum !== newBox.pageNum) return false;
        // Check overlap
        return !(
          existing.pdf.x1 <= newBox.pdf.x0 ||
          existing.pdf.x0 >= newBox.pdf.x1 ||
          existing.pdf.y1 <= newBox.pdf.y0 ||
          existing.pdf.y0 >= newBox.pdf.y1
        );
      });
    });

    if (newBoxes.length > 0) {
      dispatch({ type: 'boxes/set', boxes: [...boxes, ...newBoxes] });
      setSearchResults({ ...searchResults, count: newBoxes.length });
    }
  };

  // Bates config handlers
  const handleBatesChange = <K extends keyof typeof bates>(key: K, value: typeof bates[K]) => {
    dispatch({ type: 'bates/set', bates: { ...bates, [key]: value } });
  };

  return (
    <div {...props} className="flex-1 flex flex-col overflow-hidden bg-[var(--workspace-bg,#1b2026)]" role="complementary" aria-label="Tools panel">
      {/* Tab bar */}
      <div className="flex border-b border-[var(--border,#2d353d)] bg-[var(--workspace-bg,#1b2026)]" role="tablist" aria-label="Tool panels">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={activeTab === tab.id}
            aria-controls={`${tab.id}-panel`}
            id={`${tab.id}-tab`}
            onClick={() => setActiveTab(tab.id as typeof activeTab)}
            className={`flex-1 py-3 px-4 text-sm font-medium text-center transition-colors relative ${
              activeTab === tab.id
                ? 'text-[var(--brass,#c8a24a)] bg-[var(--brass,#c8a24a)]/5'
                : 'text-[var(--ink-muted,#9aa3ac)] hover:text-white'
            }`}
          >
            {tab.label}
            {tab.count !== undefined && (
              <span className={`ml-2 px-1.5 py-0.5 text-xs rounded-full ${
                activeTab === tab.id
                  ? 'bg-[var(--brass,#c8a24a)] text-[var(--workspace-bg,#1b2026)]'
                  : 'bg-[var(--border,#2d353d)] text-[var(--ink-muted,#9aa3ac)]'
              }`}>
                {tab.count}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* Tab panels */}
      <div className="flex-1 overflow-y-auto" role="tabpanel">
        {/* Redactions tab */}
        <div id="redactions-panel" role="tabpanel" aria-labelledby="redactions-tab" hidden={activeTab !== 'redactions'}>
          <div className="p-4 space-y-3">
            {currentDoc ? (
              <>
                <div className="flex items-center justify-between">
                  <h3 className="font-medium text-sm text-[var(--ink-muted,#9aa3ac)] uppercase tracking-wider">
                    {currentDoc.fileName}
                  </h3>
                  <span className="text-xs text-[var(--ink-muted,#9aa3ac)]">
                    {boxesForFile.length} redaction{boxesForFile.length !== 1 ? 's' : ''}
                  </span>
                </div>

                {boxesForFile.length === 0 ? (
                  <div className="text-center py-8 text-[var(--ink-muted,#9aa3ac)]/60">
                    <svg className="w-10 h-10 mx-auto mb-3 opacity-30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="2"/><line x1="9" y1="9" x2="15" y2="15"/><line x1="15" y1="9" x2="9" y2="15"/></svg>
                    <p className="text-sm">No redactions yet</p>
                    <p className="text-xs mt-1">Draw on the page or use Search & Redact</p>
                  </div>
                ) : (
                  <div className="space-y-2 max-h-[60vh] overflow-y-auto">
                    {boxesForFile.map((box) => (
                      <details
                        key={box.id}
                        className="group p-3 bg-[var(--border,#2d353d)]/50 rounded-[4px] border border-[var(--border,#2d353d)]"
                        open={box.pageNum === currentPage}
                      >
                        <summary className="flex items-start gap-3 cursor-pointer list-none">
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="font-mono text-xs text-[var(--brass,#c8a24a)]">
                                p.{box.pageNum}
                              </span>
                              {box.reason && (
                                <span className="px-1.5 py-0.5 text-xs rounded-[3px] bg-[var(--oxblood,#8e2f2f)]/20 text-[var(--oxblood,#8e2f2f)] border border-[var(--oxblood,#8e2f2f)]/30">
                                  {box.reason}
                                </span>
                              )}
                              {box.burnLabel && (
                                <span className="px-1.5 py-0.5 text-xs rounded-[3px] bg-[var(--brass,#c8a24a)]/20 text-[var(--brass,#c8a24a)] border border-[var(--brass,#c8a24a)]/30">
                                  Burn label
                                </span>
                              )}
                              {box.matchedText && (
                                <span className="px-1.5 py-0.5 text-xs rounded-[3px] bg-[var(--ink-muted,#9aa3ac)]/20 text-[var(--ink-muted,#9aa3ac)]">
                                  Match
                                </span>
                              )}
                            </div>
                            <p className="text-xs text-[var(--ink-muted,#9aa3ac)] mt-1 font-mono">
                              ({box.pdf.x0.toFixed(1)}, {box.pdf.y0.toFixed(1)}) →
                              ({box.pdf.x1.toFixed(1)}, {box.pdf.y1.toFixed(1)})
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleDeleteBox(box.id)}
                            className="p-1.5 text-[var(--ink-muted,#9aa3ac)] hover:text-[var(--oxblood,#8e2f2f)] rounded-[3px] transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--oxblood,#8e2f2f)]"
                            aria-label={`Delete redaction on page ${box.pageNum}`}
                          >
                            <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><line x1="10" y1="11" x2="10" y2="17"/><line x1="14" y1="11" x2="14" y2="17"/></svg>
                          </button>
                        </summary>
                        <div className="mt-3 pt-3 border-t border-[var(--border,#2d353d)] space-y-2">
                          <div>
                            <label htmlFor={`reason-${box.id}`} className="block text-xs text-[var(--ink-muted,#9aa3ac)] mb-1">
                              Reason label
                            </label>
                            <input
                              id={`reason-${box.id}`}
                              type="text"
                              value={box.reason || ''}
                              onChange={(e) => handleReasonChange(box.id, e.target.value)}
                              placeholder="e.g., PII, Confidential, Privileged"
                              className="w-full px-2 py-1.5 text-sm bg-[var(--workspace-bg,#1b2026)] border border-[var(--border,#2d353d)] rounded-[3px] text-white placeholder-[var(--ink-muted,#9aa3ac)] focus:outline-none focus:ring-1 focus:ring-[var(--brass,#c8a24a)]"
                            />
                          </div>
                          <label className="flex items-center gap-2 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={!!box.burnLabel}
                              onChange={() => handleBurnLabelToggle(box.id)}
                              className="w-4 h-4 accent-[var(--brass,#c8a24a)] rounded-[2px] border-[var(--border,#2d353d)] bg-[var(--workspace-bg,#1b2026)] focus-visible:ring-1 focus-visible:ring-[var(--brass,#c8a24a)]"
                            />
                            <span className="text-sm text-[var(--ink-muted,#9aa3ac)]">
                              Burn reason label in white text over the redaction
                            </span>
                          </label>
                        </div>
                      </details>
                    ))}
                  </div>
                )}
              </>
            ) : (
              <div className="text-center py-8 text-[var(--ink-muted,#9aa3ac)]/60">
                <p className="text-sm">No document selected</p>
              </div>
            )}
          </div>
        </div>

        {/* Search & Redact tab */}
        <div id="search-panel" role="tabpanel" aria-labelledby="search-tab" hidden={activeTab !== 'search'}>
          <div className="p-4 space-y-4">
            <div>
              <label htmlFor="search-mode" className="block text-xs text-[var(--ink-muted,#9aa3ac)] uppercase tracking-wider mb-2">
                Search Mode
              </label>
              <select
                id="search-mode"
                value={searchMode}
                onChange={(e) => setSearchMode(e.target.value as typeof searchMode)}
                className="w-full px-3 py-2 text-sm bg-[var(--workspace-bg,#1b2026)] border border-[var(--border,#2d353d)] rounded-[4px] text-white focus:outline-none focus:ring-1 focus:ring-[var(--brass,#c8a24a)]"
              >
                <option value="keyword">Custom Keyword</option>
                <option value="ssn">SSN (xxx-xx-xxxx)</option>
                <option value="email">Email Address</option>
                <option value="phone">Phone Number</option>
              </select>
            </div>

            {searchMode === 'keyword' && (
              <div>
                <label htmlFor="search-query" className="block text-xs text-[var(--ink-muted,#9aa3ac)] uppercase tracking-wider mb-2">
                  Keyword / Phrase
                </label>
                <input
                  id="search-query"
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="e.g., confidential, project alpha, john doe"
                  className="w-full px-3 py-2 text-sm bg-[var(--workspace-bg,#1b2026)] border border-[var(--border,#2d353d)] rounded-[4px] text-white placeholder-[var(--ink-muted,#9aa3ac)] focus:outline-none focus:ring-1 focus:ring-[var(--brass,#c8a24a)]"
                  onKeyDown={(e) => e.key === 'Enter' && (isPro ? handleSearch() : requestUpgrade())}
                />
              </div>
            )}

            <button
              type="button"
              onClick={
                isPro
                  ? handleSearch
                  : requestUpgrade
              }
              disabled={isPro && (isSearching || (searchMode === 'keyword' && !searchQuery.trim()) || !currentDoc)}
              title={isPro ? undefined : 'Pro feature'}
              aria-disabled={isPro ? undefined : true}
              className={`w-full px-4 py-2.5 text-sm font-medium rounded-[4px] flex items-center justify-center bg-[var(--brass,#c8a24a)] text-[var(--workspace-bg,#1b2026)] hover:bg-[var(--brass-hover,#b08f3e)] disabled:opacity-40 disabled:cursor-not-allowed transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brass,#c8a24a)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--workspace-bg,#1b2026)] ${isPro ? '' : 'opacity-70'}`}
            >
              {isSearching ? 'Searching…' : 'Search All Pages'}
              {!isPro && <ProLock />}
            </button>

            {searchResults && (
              <div className="p-3 rounded-[4px] bg-[var(--border,#2d353d)]/30 border border-[var(--border,#2d353d)]">
                <div className="flex items-center justify-between mb-2">
                  <span className="font-medium text-sm">
                    Found {searchResults.count} occurrence{searchResults.count !== 1 ? 's' : ''}
                  </span>
                  {searchResults.boxes.length > 0 && (
                    <button
                      type="button"
                      onClick={isPro ? handleApplySearch : requestUpgrade}
                      title={isPro ? undefined : 'Pro feature'}
                      aria-disabled={isPro ? undefined : true}
                      className={`px-3 py-1.5 text-xs font-medium rounded-[3px] bg-[var(--oxblood,#8e2f2f)] text-white hover:bg-[var(--oxblood-hover,#732626)] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--oxblood,#8e2f2f)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--workspace-bg,#1b2026)] flex items-center justify-center gap-1 ${isPro ? '' : 'opacity-70'}`}
                    >
                      Apply as Redactions
                      {!isPro && <ProLock />}
                    </button>
                  )}
                </div>
                {searchResults.count === 0 && (
                  <p className="text-sm text-[var(--ink-muted,#9aa3ac)]">No matches found.</p>
                )}
              </div>
            )}

            <details className="mt-4">
              <summary className="text-xs text-[var(--ink-muted,#9aa3ac)] cursor-pointer hover:text-white">
                Pattern reference
              </summary>
              <div className="mt-2 space-y-1 text-xs text-[var(--ink-muted,#9aa3ac)] font-mono">
                <div>SSN: <code>{'\\b\\d{3}-\\d{2}-\\d{4}\\b'}</code></div>
                <div>Email: <code>{'\\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\\.[A-Z]{2,}\\b'}</code></div>
                <div>Phone: <code>{'\\b(?:\\+?1[-.\\s]?)?\\(?\\d{3}\\)?[-.\\s]?\\d{3}[-.\\s]?\\d{4}\\b'}</code></div>
              </div>
            </details>
          </div>
        </div>

        {/* Bates Stamp tab */}
        <div id="bates-panel" role="tabpanel" aria-labelledby="bates-tab" hidden={activeTab !== 'bates'}>
          <div className="p-4 space-y-4">
            <div>
              <label className="flex items-center gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={bates.enabled}
                  onChange={(e) => handleBatesChange('enabled', e.target.checked)}
                  className="w-4 h-4 accent-[var(--brass,#c8a24a)] rounded-[2px] border-[var(--border,#2d353d)] bg-[var(--workspace-bg,#1b2026)] focus-visible:ring-1 focus-visible:ring-[var(--brass,#c8a24a)]"
                />
                <span className="font-medium text-sm">Enable Bates Stamping</span>
              </label>
            </div>

            {bates.enabled && (
              <div className="space-y-4" data-enabled="true">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="bates-prefix" className="block text-xs text-[var(--ink-muted,#9aa3ac)] mb-1">Prefix</label>
                    <input
                      id="bates-prefix"
                      type="text"
                      value={bates.prefix}
                      onChange={(e) => handleBatesChange('prefix', e.target.value)}
                      className="w-full px-2 py-1.5 text-sm bg-[var(--workspace-bg,#1b2026)] border border-[var(--border,#2d353d)] rounded-[3px] text-white focus:outline-none focus:ring-1 focus:ring-[var(--brass,#c8a24a)]"
                      placeholder="CASE-"
                    />
                  </div>
                  <div>
                    <label htmlFor="bates-suffix" className="block text-xs text-[var(--ink-muted,#9aa3ac)] mb-1">Suffix</label>
                    <input
                      id="bates-suffix"
                      type="text"
                      value={bates.suffix}
                      onChange={(e) => handleBatesChange('suffix', e.target.value)}
                      className="w-full px-2 py-1.5 text-sm bg-[var(--workspace-bg,#1b2026)] border border-[var(--border,#2d353d)] rounded-[3px] text-white focus:outline-none focus:ring-1 focus:ring-[var(--brass,#c8a24a)]"
                      placeholder="Optional"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="bates-start" className="block text-xs text-[var(--ink-muted,#9aa3ac)] mb-1">Start Number</label>
                    <input
                      id="bates-start"
                      type="number"
                      min="1"
                      value={bates.start}
                      onChange={(e) => handleBatesChange('start', parseInt(e.target.value) || 1)}
                      className="w-full px-2 py-1.5 text-sm bg-[var(--workspace-bg,#1b2026)] border border-[var(--border,#2d353d)] rounded-[3px] text-white focus:outline-none focus:ring-1 focus:ring-[var(--brass,#c8a24a)]"
                    />
                  </div>
                  <div>
                    <label htmlFor="bates-pad" className="block text-xs text-[var(--ink-muted,#9aa3ac)] mb-1">Zero Padding</label>
                    <input
                      id="bates-pad"
                      type="number"
                      min="1"
                      max="10"
                      value={bates.pad}
                      onChange={(e) => handleBatesChange('pad', parseInt(e.target.value) || 6)}
                      className="w-full px-2 py-1.5 text-sm bg-[var(--workspace-bg,#1b2026)] border border-[var(--border,#2d353d)] rounded-[3px] text-white focus:outline-none focus:ring-1 focus:ring-[var(--brass,#c8a24a)]"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="bates-position" className="block text-xs text-[var(--ink-muted,#9aa3ac)] mb-1">Position</label>
                  <select
                    id="bates-position"
                    value={bates.position}
                    onChange={(e) => handleBatesChange('position', e.target.value as typeof bates.position)}
                    className="w-full px-2 py-1.5 text-sm bg-[var(--workspace-bg,#1b2026)] border border-[var(--border,#2d353d)] rounded-[3px] text-white focus:outline-none focus:ring-1 focus:ring-[var(--brass,#c8a24a)]"
                  >
                    <option value="bottom-right">Bottom Right</option>
                    <option value="bottom-left">Bottom Left</option>
                    <option value="bottom-center">Bottom Center</option>
                    <option value="top-right">Top Right</option>
                    <option value="top-left">Top Left</option>
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="bates-font-size" className="block text-xs text-[var(--ink-muted,#9aa3ac)] mb-1">Font Size (pt)</label>
                    <input
                      id="bates-font-size"
                      type="number"
                      min="6"
                      max="48"
                      value={bates.fontSize}
                      onChange={(e) => handleBatesChange('fontSize', parseInt(e.target.value) || 12)}
                      className="w-full px-2 py-1.5 text-sm bg-[var(--workspace-bg,#1b2026)] border border-[var(--border,#2d353d)] rounded-[3px] text-white focus:outline-none focus:ring-1 focus:ring-[var(--brass,#c8a24a)]"
                    />
                  </div>
                  <div>
                    <label htmlFor="bates-color" className="block text-xs text-[var(--ink-muted,#9aa3ac)] mb-1">Color (hex)</label>
                    <input
                      id="bates-color"
                      type="color"
                      value={`#${bates.color}`}
                      onChange={(e) => handleBatesChange('color', e.target.value.replace('#', ''))}
                      className="w-full h-8 rounded-[3px] border border-[var(--border,#2d353d)] cursor-pointer"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="bates-margin-x" className="block text-xs text-[var(--ink-muted,#9aa3ac)] mb-1">Margin X (pt)</label>
                    <input
                      id="bates-margin-x"
                      type="number"
                      min="0"
                      max="200"
                      value={bates.marginX}
                      onChange={(e) => handleBatesChange('marginX', parseInt(e.target.value) || 36)}
                      className="w-full px-2 py-1.5 text-sm bg-[var(--workspace-bg,#1b2026)] border border-[var(--border,#2d353d)] rounded-[3px] text-white focus:outline-none focus:ring-1 focus:ring-[var(--brass,#c8a24a)]"
                    />
                  </div>
                  <div>
                    <label htmlFor="bates-margin-y" className="block text-xs text-[var(--ink-muted,#9aa3ac)] mb-1">Margin Y (pt)</label>
                    <input
                      id="bates-margin-y"
                      type="number"
                      min="0"
                      max="200"
                      value={bates.marginY}
                      onChange={(e) => handleBatesChange('marginY', parseInt(e.target.value) || 36)}
                      className="w-full px-2 py-1.5 text-sm bg-[var(--workspace-bg,#1b2026)] border border-[var(--border,#2d353d)] rounded-[3px] text-white focus:outline-none focus:ring-1 focus:ring-[var(--brass,#c8a24a)]"
                    />
                  </div>
                </div>

                <div>
                  <label className="flex items-center gap-3 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={bates.skipFirstPage}
                      onChange={(e) => handleBatesChange('skipFirstPage', e.target.checked)}
                      className="w-4 h-4 accent-[var(--brass,#c8a24a)] rounded-[2px] border-[var(--border,#2d353d)] bg-[var(--workspace-bg,#1b2026)] focus-visible:ring-1 focus-visible:ring-[var(--brass,#c8a24a)]"
                    />
                    <span className="text-sm text-[var(--ink-muted,#9aa3ac)]">
                      Skip first page (cover letter) — number not consumed
                    </span>
                  </label>
                </div>

                {/* Live preview */}
                <div className="pt-4 border-t border-[var(--border,#2d353d)]">
                  <p className="text-xs text-[var(--ink-muted,#9aa3ac)] uppercase tracking-wider mb-2">Preview</p>
                  <div className="p-3 bg-[var(--workspace-bg,#1b2026)] rounded-[4px] border border-[var(--border,#2d353d)] font-mono text-[var(--brass,#c8a24a)]">
                    {(() => {
                      const padded = String(bates.start).padStart(bates.pad, '0');
                      return `${bates.prefix}${padded}${bates.suffix}`;
                    })()}
                  </div>
                  <p className="text-xs text-[var(--ink-muted,#9aa3ac)] mt-2">
                    Position: {bates.position.replace('-', ' ')} · Size: {bates.fontSize}pt · Color: #{bates.color}
                    {bates.skipFirstPage && ' · Skip p.1'}
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}