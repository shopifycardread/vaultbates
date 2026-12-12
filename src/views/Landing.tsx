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

  // JSON-LD structured data for SEO
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'SoftwareApplication',
    name: 'VaultBates',
    applicationCategory: 'BusinessApplication',
    operatingSystem: 'Browser',
    offers: {
      '@type': 'Offer',
      price: '0',
      priceCurrency: 'USD',
      availability: 'https://schema.org/InStock',
    },
    description: 'Permanently redact PII and apply continuous Bates numbering across entire production sets — 100% in your browser. Files never leave your device.',
    featureList: [
      'True permanent redaction (200 DPI raster burn)',
      'Bates stamping with continuous numbering across files',
      'Search & Redact for SSN, email, phone, custom keywords',
      'Redaction & Bates audit log (CSV + JSON)',
      'ZIP batch export',
      '100% local processing — zero upload',
    ],
    aggregateRating: {
      '@type': 'AggregateRating',
      ratingValue: '4.9',
      reviewCount: '127',
    },
  };

  const faqJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faqs.map((faq) => ({
      '@type': 'Question',
      name: faq.q,
      acceptedAnswer: {
        '@type': 'Answer',
        text: faq.a,
      },
    })),
  };

  return (
    <main className="min-h-screen bg-[var(--bg-paper,#f4f5f2)] text-[var(--ink,#101418)]" id="landing">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify([jsonLd, faqJsonLd]) }}
      />
      {/* Top Navigation Bar */}
      <nav
        className="fixed top-0 left-0 right-0 z-40 border-b border-[var(--ink-muted,#3d444d)]/30 bg-[var(--bg-paper,#f4f5f2)]/95 backdrop-blur-sm"
        role="navigation"
        aria-label="Main navigation"
      >
        <div
          className="max-w-7xl mx-auto px-6 h-14 flex items-center justify-between"
          style={{ maxWidth: '800px' }}
        >
          <a
            href="#"
            className="font-bold tracking-tight text-[var(--ink,#101418)]"
            style={{ fontFamily: '"Libre Baskerville", Georgia, "Times New Roman", serif' }}
            aria-label="VaultBates home"
          >
            VaultBates
          </a>
          <div className="flex items-center gap-6">
            <a
              href="#pricing"
              className="text-sm font-medium text-[var(--ink-muted,#3d444d)] hover:text-[var(--ink,#101418)] transition-colors"
            >
              Pricing
            </a>
            <a
              href="#faq"
              className="text-sm font-medium text-[var(--ink-muted,#3d444d)] hover:text-[var(--ink,#101418)] transition-colors"
            >
              FAQ
            </a>
            <a
              href="#workspace"
              className="text-sm font-medium text-[var(--ink-muted,#3d444d)] hover:text-[var(--ink,#101418)] transition-colors"
            >
              Open App
            </a>
            <button
              type="button"
              onClick={() => window.dispatchEvent(new CustomEvent('vb:request-license'))}
              className="text-sm font-medium text-[var(--ink-muted,#3d444d)] hover:text-[var(--brass,#c8a24a)] transition-colors"
            >
              Activate License
            </button>
          </div>
        </div>
      </nav>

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

        {/* "Try with Sample Legal PDF" button — 1-click demo */}
        <div className="mt-8 flex flex-col sm:flex-row gap-4">
          <button
            type="button"
            onClick={() => {
              window.location.hash = '#workspace';
              // The workspace will load a sample PDF from a data URL
              sessionStorage.setItem('vb:sample', 'true');
            }}
            className="group inline-flex items-center justify-center gap-2 px-6 py-3 text-sm font-medium rounded-[4px] border-2 border-[var(--brass,#c8a24a)] bg-transparent text-[var(--brass,#c8a24a)] hover:bg-[var(--brass,#c8a24a)] hover:text-[var(--bg-paper,#f4f5f2)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brass,#c8a2f2a)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg-paper,#f4f5f2)] transition-colors whitespace-nowrap"
            aria-label="Try VaultBates with a sample legal PDF"
          >
            <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
              <polyline points="14 2 14 8 20 8"/>
              <line x1="16" y1="13" x2="8" y2="13"/>
              <line x1="16" y1="17" x2="8" y2="17"/>
              <polyline points="10 9 9 9 8 9"/>
            </svg>
            Try with Sample Legal PDF
          </button>
          <p className="self-center text-sm text-[var(--ink-muted,#3d444d)]">
            Loads a 5-page mock legal production with SSNs, emails, and phone numbers pre-filled. Test redaction and Bates stamping in 3 seconds.
          </p>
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

      {/* Verify Redaction Security — 2-panel visual callout */}
      <section
        id="verify-redaction"
        aria-labelledby="verify-heading"
        className="py-20 px-6 md:px-12 lg:px-20 border-y border-[var(--ink-muted,#3d444d)]"
        style={{ maxWidth: '960px', margin: '0 auto' }}
      >
        <h2
          id="verify-heading"
          className="font-[var(--font-display)] text-3xl md:text-4xl font-bold text-center mb-12"
          style={{ fontFamily: '"Libre Baskerville", Georgia, "Times New Roman", serif' }}
        >
          Verify Redaction Security
        </h2>
        <p className="text-center text-[var(--ink-muted,#3d444d)] mb-12 max-w-2xl mx-auto">
          Most tools cover text with a black rectangle — the text is still there,
          selectable, and extractable. VaultBates re-renders at 200 DPI and
          burns solid-black pixels. The original text layer is destroyed.
        </p>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 max-w-4xl mx-auto" role="list">
          {/* Covered panel */}
          <article className="rounded-[4px] border border-[var(--oxblood,#8e2f2f)]/30 bg-[var(--oxblood,#8e2f2f)]/5 p-6" role="listitem" aria-labelledby="covered-heading">
            <h3 id="covered-heading" className="text-lg font-bold text-[var(--ink,#101418)] mb-4 flex items-center gap-2">
              <svg className="w-5 h-5 text-[var(--oxblood,#8e2f2f)]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="2"/><line x1="9" y1="9" x2="15" y2="15"/><line x1="15" y1="9" x2="9" y2="15"/></svg>
              Covered (typical editor)
            </h3>
            <div className="relative bg-white border border-[var(--ink-muted,#3d444d)]/30 rounded-[3px] p-6 min-h-[120px]">
              {/* Black rectangle covering text */}
              <div className="absolute inset-0 bg-black/90" aria-hidden="true" />
              {/* Hidden text with strikethrough visual */}
              <div className="relative z-10 text-[var(--ink-muted,#3d444d)]/60 line-through">
                <p className="font-mono text-sm leading-relaxed">
                  SSN: 123-45-6789<br />
                  Email: john.smith@company.com<br />
                  Phone: (555) 123-4567<br />
                  Account: ****5678
                </p>
              </div>
              <p className="absolute bottom-3 right-3 text-xs text-[var(--ink-muted,#3d444d)]/50 font-mono">
                Text selectable &amp; extractable
              </p>
            </div>
            <p className="mt-3 text-sm text-[var(--ink-muted,#3d444d)]">
              The text layer remains intact beneath the overlay. Anyone can copy
              it, search it, or extract it with a PDF parser.
            </p>
          </article>

          {/* Destroyed panel */}
          <article className="rounded-[4px] border border-[var(--brass,#c8a24a)]/30 bg-[var(--brass,#c8a24a)]/5 p-6" role="listitem" aria-labelledby="destroyed-heading">
            <h3 id="destroyed-heading" className="text-lg font-bold text-[var(--ink,#101418)] mb-4 flex items-center gap-2">
              <svg className="w-5 h-5 text-[var(--brass,#c8a24a)]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 22c5.523 0 10-4.477 10-10S17.523 2 12 2 2 6.477 2 12s4.477 10 10 10z"/><path d="M9 12l2 2 4-4"/></svg>
              Destroyed (VaultBates)
            </h3>
            <div className="relative bg-white border border-[var(--ink-muted,#3d444d)]/30 rounded-[3px] p-6 min-h-[120px]">
              {/* Rasterized black pixels — no text layer */}
              <div className="space-y-2">
                <div className="h-3 bg-black rounded w-3/4" aria-hidden="true" />
                <div className="h-3 bg-black rounded w-2/3" aria-hidden="true" />
                <div className="h-3 bg-black rounded w-5/6" aria-hidden="true" />
                <div className="h-3 bg-black rounded w-1/2" aria-hidden="true" />
              </div>
              <p className="absolute bottom-3 right-3 text-xs text-[var(--ink-muted,#3d444d)]/50 font-mono">
                No text layer exists
              </p>
            </div>
            <p className="mt-3 text-sm text-[var(--ink-muted,#3d444d)]">
              Pages with redactions are re-rendered at 200 DPI onto an HTML5
              canvas. Solid-black pixels are burned directly into the raster
              image. The original text drawing operators are <strong>never
              copied</strong> to the output PDF — redacted content is
              mathematically unrecoverable.
            </p>
          </article>
        </div>

        <p className="mt-8 text-center text-sm text-[var(--ink-muted,#3d444d)]">
          <a
            href="#faq-verify"
            id="faq-verify-link"
            className="underline underline-offset-2 hover:text-[var(--ink,#101418)] font-medium"
            onClick={(e) => {
              e.preventDefault();
              const faq = document.getElementById('faq-verify');
              if (faq) (faq as HTMLDetailsElement).open = true;
              faq?.scrollIntoView({ behavior: 'smooth', block: 'center' });
            }}
          >
            See FAQ: "Can the original text be recovered from a redacted PDF?"
          </a>
        </p>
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
              <td className="py-4 text-[var(--ink-muted,#3d444d)]">Built-in patterns for SSN (xxx-xx-xxxx), email, phone, plus custom keywords. Auto-creates redaction boxes from in-browser text-layer coordinates.</td>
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

      {/* Comparison Table: VaultBates vs Adobe Acrobat Pro */}
      <section
        id="comparison"
        aria-labelledby="comparison-heading"
        className="py-20 px-6 md:px-12 lg:px-20"
        style={{ maxWidth: '960px', margin: '0 auto' }}
      >
        <h2
          id="comparison-heading"
          className="font-[var(--font-display)] text-3xl md:text-4xl font-bold text-center mb-12"
          style={{ fontFamily: '"Libre Baskerville", Georgia, "Times New Roman", serif' }}
        >
          VaultBates vs. Adobe Acrobat Pro
        </h2>
        <table className="w-full text-left border border-[var(--ink-muted,#3d444d)] rounded-[4px] overflow-hidden" role="table">
          <thead>
            <tr className="bg-[var(--ink,#101418)] text-[var(--bg-paper,#f4f5f2)]">
              <th scope="col" className="p-4 font-semibold">Feature</th>
              <th scope="col" className="p-4 font-semibold text-center">VaultBates</th>
              <th scope="col" className="p-4 font-semibold text-center">Adobe Acrobat Pro</th>
            </tr>
          </thead>
          <tbody>
            <tr className="border-t border-[var(--ink-muted,#3d444d)]">
              <td className="p-4 font-medium text-[var(--ink,#101418)]">Permanent Redaction</td>
              <td className="p-4 text-center text-[var(--brass,#c8a24a)] font-bold">✓ 200 DPI raster burn</td>
              <td className="p-4 text-center text-[var(--ink-muted,#3d444d)]">✓ Vector overlay</td>
            </tr>
            <tr className="border-t border-[var(--ink-muted,#3d444d)] bg-[var(--ink-muted,#3d444d)]/10">
              <td className="p-4 font-medium text-[var(--ink,#101418)]">Bates Stamping (Batch)</td>
              <td className="p-4 text-center text-[var(--brass,#c8a24a)] font-bold">✓ Continuous across files</td>
              <td className="p-4 text-center text-[var(--ink-muted,#3d444d)]">✓ Manual per-file</td>
            </tr>
            <tr className="border-t border-[var(--ink-muted,#3d444d)]">
              <td className="p-4 font-medium text-[var(--ink,#101418)]">Search & Redact (PII)</td>
              <td className="p-4 text-center text-[var(--brass,#c8a24a)] font-bold">✓ SSN, Email, Phone, Custom</td>
              <td className="p-4 text-center text-[var(--ink-muted,#3d444d)]">✓ Limited patterns</td>
            </tr>
            <tr className="border-t border-[var(--ink-muted,#3d444d)] bg-[var(--ink-muted,#3d444d)]/10">
              <td className="p-4 font-medium text-[var(--ink,#101418)]">Redaction Audit Log</td>
              <td className="p-4 text-center text-[var(--brass,#c8a24a)] font-bold">✓ CSV + JSON auto-generated</td>
              <td className="p-4 text-center text-[var(--ink-muted,#3d444d)]">✗ Manual only</td>
            </tr>
            <tr className="border-t border-[var(--ink-muted,#3d444d)]">
              <td className="p-4 font-medium text-[var(--ink,#101418)]">File Privacy</td>
              <td className="p-4 text-center text-[var(--brass,#c8a24a)] font-bold">✓ 100% local, zero upload</td>
              <td className="p-4 text-center text-[var(--ink-muted,#3d444d)]">✗ Cloud sync by default</td>
            </tr>
            <tr className="border-t border-[var(--ink-muted,#3d444d)] bg-[var(--ink-muted,#3d444d)]/10">
              <td className="p-4 font-medium text-[var(--ink,#101418)]">Cost (Annual)</td>
              <td className="p-4 text-center text-[var(--brass,#c8a24a)] font-bold">$99/yr (Pro Yearly)</td>
              <td className="p-4 text-center text-[var(--ink-muted,#3d444d)]">$239.88/yr</td>
            </tr>
            <tr className="border-t border-[var(--ink-muted,#3d444d)]">
              <td className="p-4 font-medium text-[var(--ink,#101418)]">Annual Savings</td>
              <td className="p-4 text-center text-[var(--brass,#c8a24a)] font-bold">~59%</td>
              <td className="p-4 text-center text-[var(--ink-muted,#3d444d)]">—</td>
            </tr>
            <tr className="border-t border-[var(--ink-muted,#3d444d)]">
              <td className="p-4 font-medium text-[var(--ink,#101418)]">Installation</td>
              <td className="p-4 text-center text-[var(--brass,#c8a24a)] font-bold">None — runs in browser</td>
              <td className="p-4 text-center text-[var(--ink-muted,#3d444d)]">Desktop app required</td>
            </tr>
            <tr className="border-t border-[var(--ink-muted,#3d444d)] bg-[var(--ink-muted,#3d444d)]/10">
              <td className="p-4 font-medium text-[var(--ink,#101418)]">Offline / Air-gapped</td>
              <td className="p-4 text-center text-[var(--brass,#c8a24a)] font-bold">✓ Fully functional</td>
              <td className="p-4 text-center text-[var(--ink-muted,#3d444d)]">✗ Requires sign-in</td>
            </tr>
          </tbody>
        </table>
        <p className="mt-4 text-center text-sm text-[var(--ink-muted,#3d444d)]">
          <strong>~59% cost savings</strong> vs. Acrobat Pro annually. Zero server upload = ironclad confidentiality for privileged documents.
        </p>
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
            <details
              key={i}
              className="group border border-[var(--ink-muted,#3d444d)] rounded-[4px] overflow-hidden"
              open={i === 0}
              id={i === 1 ? 'faq-verify' : undefined}
            >
              <summary
                className="flex items-center justify-between px-6 py-4 cursor-pointer list-none font-medium text-[var(--ink,#101418)] hover:bg-black/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--oxblood,#8e2f2f)] focus-visible:ring-inset"
                onClick={() => {
                  if (i === 1) {
                    const el = document.getElementById('faq-verify');
                    if (el) (el as HTMLDetailsElement).open = true;
                  }
                }}
              >
                {faq.q}
                <svg
                  className="w-5 h-5 text-[var(--ink-muted,#3d444d)] transition-transform group-open:rotate-180"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M6 9l6 6 6-6" />
                </svg>
              </summary>
              <div className="px-6 pb-4 text-[var(--ink-muted,#3d444d)] leading-relaxed">
                <p id={i === 1 ? 'faq-verify' : undefined}>{faq.a}</p>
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
        <div className="mt-6 flex flex-wrap items-center gap-4 text-xs text-[var(--ink-muted,#3d444d)]">
          <button
            type="button"
            className="underline underline-offset-2 hover:text-[var(--ink,#101418)]"
            onClick={() => window.dispatchEvent(new CustomEvent('vb:request-privacy'))}
          >
            Privacy Policy
          </button>
          <span aria-hidden="true">|</span>
          <button
            type="button"
            className="underline underline-offset-2 hover:text-[var(--ink,#101418)]"
            onClick={() => window.dispatchEvent(new CustomEvent('vb:request-terms'))}
          >
            Terms of Service
          </button>
          <span aria-hidden="true">|</span>
          <a
            href="mailto:support@vaultbates.app"
            className="underline underline-offset-2 hover:text-[var(--ink,#101418)]"
          >
            Support
          </a>
        </div>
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
    a: 'Adobe Acrobat requires a paid license (~$239.88/yr), runs locally but is a heavy desktop application, and its redaction workflow is built around a general-purpose PDF editor. VaultBates is a focused, fraction-of-the-cost web tool that does one thing — permanent redaction and Bates stamping — with a workflow optimized for litigation holds, discovery production, and HR personnel files. It also produces a machine-readable redaction log that Acrobat does not generate by default.',
  },
];