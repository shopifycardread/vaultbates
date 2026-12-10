import PricingSection from './PricingSection';

/**
 * VaultBates — Landing / Marketing Page
 *
 * Entity-rich, SEO-optimized, AI-search-ready marketing page for a
 * client-side PDF redaction and Bates stamping tool.
 *
 * Design: off-white paper (#f4f5f2), ink (#101418), oxblood accent (#8e2f2f).
 * Serif wordmark (Libre Baskerville), system sans for UI.
 * No gradients, no glassmorphism, no emoji, no filler copy.
 */
export default function Landing() {
  // Hash routing: CTA clicks set #workspace (back-link in the top bar
  // removes it; App re-renders on hashchange).
  const openWorkspace = () => {
    window.location.hash = '#workspace';
  };

  return (
    <main className="min-h-screen bg-[var(--bg-paper,#f4f5f2)] text-[var(--ink,#101418)]" id="landing">
      {/* Hero */}
      <section
        aria-labelledby="hero-heading"
        className="relative pt-20 pb-24 px-6 md:px-12 lg:px-20"
        style={{ maxWidth: '800px', margin: '0 auto' }}
      >
        <header className="mb-12">
          <h1
            id="hero-heading"
            className="font-[var(--font-display)] text-4xl md:text-6xl lg:text-7xl font-bold leading-[1.05] tracking-tight"
            style={{ fontFamily: '"Libre Baskerville", Georgia, "Times New Roman", serif' }}
          >
            Redact. Stamp. Never upload.
          </h1>
          <p className="mt-6 text-lg md:text-xl leading-relaxed max-w-2xl text-[var(--ink-muted,#3d444d)]">
            Permanently redact PII and apply continuous Bates numbering across
            entire production sets — 100% in your browser. Files never leave
            your device. No servers, no uploads, no AI.
          </p>
        </header>

        <div className="flex flex-col sm:flex-row gap-4 mt-10">
          <button
            type="button"
            onClick={openWorkspace}
            className="group inline-flex items-center justify-center gap-2 px-8 py-4 text-base font-medium rounded-[4px] bg-[var(--oxblood,#8e2f2f)] text-white hover:bg-[var(--oxblood-hover,#732626)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--oxblood,#8e2f2f)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg-paper,#f4f5f2)] transition-colors"
            aria-label="Open the VaultBates workspace — files stay on this device"
          >
            <svg
              className="w-5 h-5"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <rect x="2" y="3" width="20" height="14" rx="2" />
              <path d="M8 21h8M12 17v4" />
            </svg>
            Open the workspace — files stay on this device
          </button>

          <a
            href="#how-it-works"
            className="inline-flex items-center justify-center gap-2 px-8 py-4 text-base font-medium rounded-[4px] border-2 border-[var(--ink-muted,#3d444d)] text-[var(--ink,#101418)] hover:bg-[var(--ink,#101418)] hover:text-[var(--bg-paper,#f4f5f2)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ink,#101418)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg-paper,#f4f5f2)] transition-colors"
          >
            See how it works
            <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12h14M12 5l7 7-7 7"/></svg>
          </a>
        </div>

        {/* Trust strip */}
        <div
          id="trust-strip"
          className="mt-16 pt-8 border-t border-[var(--ink-muted,#3d444d)]"
          role="status"
          aria-label="Privacy guarantees"
        >
          <div className="flex flex-wrap items-center justify-center gap-8 text-sm font-medium text-[var(--ink-muted,#3d444d)]">
            <span className="flex items-center gap-2">
              <svg className="w-5 h-5 text-[var(--oxblood,#8e2f2f)]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="2" y="3" width="20" height="14" rx="2"/><path d="M8 21h8M12 17v4"/></svg>
              0 servers
            </span>
            <span className="flex items-center gap-2">
              <svg className="w-5 h-5 text-[var(--oxblood,#8e2f2f)]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 15h.01"/></svg>
              0 uploads
            </span>
            <span className="flex items-center gap-2">
              <svg className="w-5 h-5 text-[var(--oxblood,#8e2f2f)]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 2a10 10 0 1 0 10 10"/><path d="M12 6v6l4 2"/></svg>
              0 AI
            </span>
            <span className="flex items-center gap-2">
              <svg className="w-5 h-5 text-[var(--oxblood,#8e2f2f)]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="2" y="2" width="20" height="20" rx="2"/><path d="M12 8v8M8 12h8"/></svg>
              Runs in Chrome, Edge, Safari, Firefox
            </span>
          </div>
        </div>
      </section>

      {/* How It Works — 3 Steps */}
      <section
        id="how-it-works"
        aria-labelledby="how-heading"
        className="py-20 px-6 md:px-12 lg:px-20"
        style={{ maxWidth: '960px', margin: '0 auto' }}
      >
        <h2
          id="how-heading"
          className="font-[var(--font-display)] text-3xl md:text-4xl font-bold text-center mb-16"
          style={{ fontFamily: '"Libre Baskerville", Georgia, "Times New Roman", serif' }}
        >
          How It Works
        </h2>

        <ol className="grid grid-cols-1 md:grid-cols-3 gap-8" role="list">
          <li className="relative">
            <div className="absolute -top-3 left-1/2 -translate-x-1/2 w-12 h-12 rounded-[4px] bg-[var(--oxblood,#8e2f2f)] text-white flex items-center justify-center text-2xl font-bold" aria-hidden="true">1</div>
            <div className="pt-10">
              <h3 className="font-[var(--font-display)] text-xl font-semibold mb-3" style={{ fontFamily: '"Libre Baskerville", Georgia, "Times New Roman", serif' }}>Drop a PDF</h3>
              <p className="text-[var(--ink-muted,#3d444d)] leading-relaxed">Drag and drop one or more PDFs into the workspace. Encrypted files prompt for a password once, then load locally. No file leaves your browser.</p>
            </div>
          </li>
          <li className="relative">
            <div className="absolute -top-3 left-1/2 -translate-x-1/2 w-12 h-12 rounded-[4px] bg-[var(--oxblood,#8e2f2f)] text-white flex items-center justify-center text-2xl font-bold" aria-hidden="true">2</div>
            <div className="pt-10">
              <h3 className="font-[var(--font-display)] text-xl font-semibold mb-3" style={{ fontFamily: '"Libre Baskerville", Georgia, "Times New Roman", serif' }}>Draw or search-redact + stamp</h3>
              <p className="text-[var(--ink-muted,#3d444d)] leading-relaxed">Click and drag redaction boxes directly on pages, or use Search & Redact to auto-find SSNs, emails, phone numbers, or custom keywords. Configure Bates stamping with prefix, numbering, position, and skip-cover-page toggle.</p>
            </div>
          </li>
          <li className="relative">
            <div className="absolute -top-3 left-1/2 -translate-x-1/2 w-12 h-12 rounded-[4px] bg-[var(--oxblood,#8e2f2f)] text-white flex items-center justify-center text-2xl font-bold" aria-hidden="true">3</div>
            <div className="pt-10">
              <h3 className="font-[var(--font-display)] text-xl font-semibold mb-3" style={{ fontFamily: '"Libre Baskerville", Georgia, "Times New Roman", serif' }}>Download flattened PDF + log</h3>
              <p className="text-[var(--ink-muted,#3d444d)] leading-relaxed">Export produces a rasterized PDF at 200 DPI where redacted text is permanently burned in and unrecoverable. Includes a CSV/JSON redaction log and optional ZIP for batch productions.</p>
            </div>
          </li>
        </ol>
      </section>

      {/* Capability Table */}
      <section
        id="capabilities"
        aria-labelledby="capabilities-heading"
        className="py-20 px-6 md:px-12 lg:px-20 border-y border-[var(--ink-muted,#3d444d)]"
        style={{ maxWidth: '960px', margin: '0 auto' }}
      >
        <h2
          id="capabilities-heading"
          className="font-[var(--font-display)] text-3xl md:text-4xl font-bold text-center mb-12"
          style={{ fontFamily: '"Libre Baskerville", Georgia, "Times New Roman", serif' }}
        >
          Capabilities
        </h2>

        <table className="w-full text-left" role="table">
          <thead>
            <tr className="border-b border-[var(--ink-muted,#3d444d)]">
              <th scope="col" className="pb-3 font-semibold text-[var(--ink,#101418)]">Capability</th>
              <th scope="col" className="pb-3 font-semibold text-[var(--ink,#101418)]">Detail</th>
            </tr>
          </thead>
          <tbody>
            <tr className="border-b border-[var(--ink-muted,#3d444d)]">
              <td className="py-4 font-medium text-[var(--ink,#101418)]">True Permanent Redaction</td>
              <td className="py-4 text-[var(--ink-muted,#3d444d)]">200 DPI rasterization burns solid-black boxes into page images; original text operators are never copied. Redacted content is mathematically unrecoverable.</td>
            </tr>
            <tr className="border-b border-[var(--ink-muted,#3d444d)]">
              <td className="py-4 font-medium text-[var(--ink,#101418)]">Bates Stamping (Batch)</td>
              <td className="py-4 text-[var(--ink-muted,#3d444d)]">Continuous numbering across multiple PDFs. Configurable prefix, zero-padding, suffix, position, font size, margins, color, and skip-first-page toggle.</td>
            </tr>
            <tr className="border-b border-[var(--ink-muted,#3d444d)]">
              <td className="py-4 font-medium text-[var(--ink,#101418)]">Search & Redact</td>
              <td className="py-4 text-[var(--ink-muted,#3d444d)]">Built-in patterns for SSN (xxx-xx-xxxx), email, phone, plus custom keywords. Auto-creates redaction boxes from pdfjs-dist text-layer coordinates.</td>
            </tr>
            <tr className="border-b border-[var(--ink-muted,#3d444d)]">
              <td className="py-4 font-medium text-[var(--ink,#101418)]">Redaction & Bates Log</td>
              <td className="py-4 text-[var(--ink-muted,#3d444d)]">One-page CSV/JSON export listing filename, page count, Bates range, and redaction count per file.</td>
            </tr>
            <tr>
              <td className="py-4 font-medium text-[var(--ink,#101418)]">ZIP Batch Export</td>
              <td className="py-4 text-[var(--ink-muted,#3d444d)]">Multiple output PDFs bundled with log files via JSZip. Single-file exports download directly as PDF.</td>
            </tr>
          </tbody>
        </table>
      </section>

      {/* Pricing */}
      <PricingSection />

      {/* FAQ Accordion */}
      <section
        id="faq"
        aria-labelledby="faq-heading"
        className="py-20 px-6 md:px-12 lg:px-20"
        style={{ maxWidth: '800px', margin: '0 auto' }}
      >
        <h2
          id="faq-heading"
          className="font-[var(--font-display)] text-3xl md:text-4xl font-bold text-center mb-12"
          style={{ fontFamily: '"Libre Baskerville", Georgia, "Times New Roman", serif' }}
        >
          Questions
        </h2>

        <dl className="space-y-4">
          {faqs.map((faq, i) => (
            <details key={i} className="group border border-[var(--ink-muted,#3d444d)] rounded-[4px] overflow-hidden" open={i === 0}>
              <summary className="flex items-center justify-between px-6 py-4 cursor-pointer list-none font-medium text-[var(--ink,#101418)] hover:bg-[var(--ink-muted,#3d444d)] hover:bg-opacity-5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--oxblood,#8e2f2f)] focus-visible:ring-inset">
                {faq.q}
                <svg className="w-5 h-5 text-[var(--ink-muted,#3d444d)] transition-transform group-open:rotate-180" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>
              </summary>
              <div className="px-6 pb-4 text-[var(--ink-muted,#3d444d)] leading-relaxed">
                <p>{faq.a}</p>
              </div>
            </details>
          ))}
        </dl>
      </section>

      {/* Fine-print footer */}
      <footer
        id="fine-print"
        className="py-12 px-6 md:px-12 lg:px-20 border-t border-[var(--ink-muted,#3d444d)]"
        style={{ maxWidth: '960px', margin: '0 auto' }}
      >
        <p className="text-sm text-[var(--ink-muted,#3d444d)] leading-relaxed max-w-3xl">
          No accounts. No telemetry. No cookies. For maximum assurance, open
          VaultBates in an incognito/private tab — the workspace is fully
          functional offline after first load. Source-available under MIT
          license.
        </p>
        <p className="mt-4 text-xs text-[var(--ink-muted,#3d444d)]">
          VaultBates is not affiliated with Adobe Systems Incorporated. PDF is a
          registered trademark of Adobe.
        </p>
      </footer>
    </main>
  );
}

const faqs = [
  {
    q: 'Is my data sent anywhere?',
    a: 'No. VaultBates runs entirely in your browser using in-browser PDF libraries. Your PDFs are read from the local file system, processed in memory, and written back to your downloads folder. No network requests are made during any operation.',
  },
  {
    q: 'Can the original text be recovered from a redacted PDF?',
    a: 'No. When a page contains redaction boxes, VaultBates re-renders that page at 200 DPI onto an HTML5 canvas, burns solid-black pixels (and optional white reason labels) directly into the raster image, and embeds only that flattened image into the output PDF. The original text drawing operators are never copied, so redacted content is mathematically unrecoverable.',
  },
  {
    q: 'What is Bates numbering?',
    a: 'Bates numbering is a method of sequentially labeling pages in legal productions (e.g., CASE-000001, CASE-000002). VaultBates applies continuous numbering across all PDFs in your batch queue, with configurable prefix, zero-padding, suffix, position, font size, margins, color, and an option to skip the first page (cover letter).',
  },
  {
    q: 'Does it work on encrypted PDFs?',
    a: 'Yes. If you drop a password-protected PDF, VaultBates prompts for the password once, decrypts it in memory, and processes it normally. The password is never stored or transmitted.',
  },
  {
    q: 'How is this different from Adobe Acrobat redaction?',
    a: 'Adobe Acrobat requires a paid license, runs locally but is a heavy desktop application, and its redaction workflow is built around a general-purpose PDF editor. VaultBates is a focused, zero-cost, zero-install web tool that does one thing — permanent redaction and Bates stamping — with a workflow optimized for litigation holds, discovery production, and HR personnel files. It also produces a machine-readable redaction log that Acrobat does not generate by default.',
  },
];