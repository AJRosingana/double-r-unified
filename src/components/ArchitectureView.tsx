import React, { useMemo, useState } from 'react';
import { Check, Copy, Download } from 'lucide-react';
import { generateStandaloneHtml } from '../../libs/double-r-integrated';

interface ArchitectureViewProps {
  onExportHtml: () => void;
  onOpenEngine: () => void;
  onOpenAcoustics: () => void;
}

const THREE_LIBRARIES = [
  {
    index: '01',
    pkg: 'libs/double-r-visuals',
    title: 'Standalone Visual & Optical Compute Library',
    deps: '0 External Dependencies · Pure Canvas2D + TypedArrays',
    summary:
      'Houses the 26×[16×16] systolic Rubik’s lattice, 15 mK Cryo-Puck & Spherical Tesla bridge solver, Franklin bifocal split-lens parallax, Lüscher chromostereopsis, 16×12 dynamic occlusion grid, and deadline-checked Tier 2 slack-tick vector expander.',
  },
  {
    index: '02',
    pkg: 'libs/double-r-acoustics',
    title: 'Standalone Web Audio DSP & Environment Ledger',
    deps: '0 External Dependencies · Pure Web Audio API',
    summary:
      'Provides the 3-bus auto-leveled intelligent mixer (Main Harmonic, Spatial Throw with Haas delay & wall damping, and Siloed Sub-Channel Watermark), Joker Porpoise click-train sonography, Dynamic Acoustic Environment Ledger, and CRC-5 verified 24-bit FSK watermark codec.',
  },
  {
    index: '03',
    pkg: 'libs/double-r-integrated',
    title: 'Integrated Visuals + Acoustics Runtime Bridge',
    deps: 'Couples double-r-visuals + double-r-acoustics',
    summary:
      'Zero-allocation per-frame sync feeding real multi-band FFT energy into systolic cubies while encoding live deterministic cube/Tesla-terminal state hashes into the isolated ultrasonic sub-channel carrier—plus the <16 KB standalone HTML5 exporter.',
  },
];

const BUDGET_ROWS = [
  {
    metric: 'Standalone Bundle Footprint',
    thisEngine: '~12 KB (single .html)',
    heavyWebgl: '650 KB – 2.4 MB',
    note: 'Visuals + Acoustics + Occlusion offline',
  },
  {
    metric: 'Dynamic Occlusion Pass',
    thisEngine: '16×12 Uint8Array (192 bytes)',
    heavyWebgl: 'Full Hi-Z GPU render target',
    note: 'Skips both raster draw & occluded cubie math',
  },
  {
    metric: 'Slack-Tick Vector Expansion',
    thisEngine: 'Deadline-checked Tier 2A/2B/2C',
    heavyWebgl: 'Fixed shader cost (drops frames)',
    note: 'Harvests only unallocated ms per tick',
  },
  {
    metric: 'Acoustic Sub-Channel Silo',
    thisEngine: '24-bit FSK + CRC-5 (18.45/19.15 kHz)',
    heavyWebgl: 'Unisolated single mix bus',
    note: 'Steep high-pass bypasses room reverb',
  },
  {
    metric: 'External Runtime Dependencies',
    thisEngine: '0 across all 3 libraries',
    heavyWebgl: '12 – 45 packages',
    note: 'GitHub-ready standalone TypeScript modules',
  },
];

export const ArchitectureView: React.FC<ArchitectureViewProps> = ({
  onExportHtml,
  onOpenEngine,
  onOpenAcoustics,
}) => {
  const [copied, setCopied] = useState(false);
  const [showSource, setShowSource] = useState(false);

  const standaloneHtml = useMemo(() => generateStandaloneHtml(), []);
  const byteSize = useMemo(
    () => new Blob([standaloneHtml]).size,
    [standaloneHtml]
  );

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(standaloneHtml);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard fallback ignored if blocked
    }
  };

  return (
    <div className="max-w-[1200px] mx-auto px-6 py-8 space-y-12">
      {/* Header */}
      <section className="space-y-3 border-b border-slate-800 pb-6">
        <div className="text-xs font-mono text-cyan-400">
          GitHub-Ready Modular Suite · 3 Decoupled Libraries
        </div>
        <h1 className="font-display text-2xl sm:text-3xl font-semibold text-slate-50 text-balance max-w-3xl">
          Double R Visuals, Acoustics &amp; Integrated Architecture
        </h1>
        <p className="text-sm text-slate-400 max-w-3xl leading-relaxed">
          Structured cleanly under <span className="font-mono text-slate-200">/libs</span> so
          each engine can be imported, published, or forked independently—or combined
          through the zero-allocation integration bridge.
        </p>
      </section>

      {/* 3-Library Breakdown */}
      <section className="space-y-4">
        <h2 className="font-display text-lg font-semibold text-slate-100">
          Three-Library Repository Layout
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {THREE_LIBRARIES.map((lib) => (
            <div
              key={lib.index}
              className="p-5 rounded border border-slate-800 bg-[#0B0F17] space-y-2.5"
            >
              <div className="flex items-center justify-between text-xs font-mono">
                <span className="text-cyan-400">{lib.index}</span>
                <span className="text-slate-300">{lib.pkg}</span>
              </div>
              <h3 className="text-base font-semibold text-slate-100">
                {lib.title}
              </h3>
              <div className="text-[11px] font-mono text-slate-400">
                {lib.deps}
              </div>
              <p className="text-sm text-slate-400 leading-relaxed pt-1">
                {lib.summary}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Compute Budget Comparison Table */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <h2 className="font-display text-lg font-semibold text-slate-100">
            Low-Compute Engineering Budget
          </h2>
          <span className="text-xs font-mono text-slate-400 tabular-nums">
            Single-File Export Size: {(byteSize / 1024).toFixed(2)} KB ({byteSize.toLocaleString()} bytes)
          </span>
        </div>

        <div className="overflow-x-auto rounded border border-slate-800 bg-[#0B0F17]">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-800 text-xs font-mono text-slate-400">
                <th className="py-3 px-4 font-medium">Dimension</th>
                <th className="py-3 px-4 font-medium text-cyan-300">
                  Double R Suite
                </th>
                <th className="py-3 px-4 font-medium">Conventional Stack</th>
                <th className="py-3 px-4 font-medium">Design Rationale</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80">
              {BUDGET_ROWS.map((row) => (
                <tr key={row.metric} className="hover:bg-slate-900/40">
                  <td className="py-3 px-4 font-medium text-slate-200">
                    {row.metric}
                  </td>
                  <td className="py-3 px-4 font-mono tabular-nums text-cyan-200">
                    {row.thisEngine}
                  </td>
                  <td className="py-3 px-4 font-mono tabular-nums text-slate-400">
                    {row.heavyWebgl}
                  </td>
                  <td className="py-3 px-4 text-slate-400">{row.note}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Standalone Single-File HTML5 Prototype Export Panel */}
      <section className="rounded border border-slate-800 bg-[#0B0F17] p-6 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="font-display text-lg font-semibold text-slate-100">
              Standalone Zero-Dependency HTML5 Build
            </h2>
            <p className="text-sm text-slate-400">
              Bundles the integrated Visuals + Dynamic Occlusion + Cryo-Tesla + Audio Ping engine into one offline file.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onExportHtml}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded bg-cyan-500 text-slate-950 hover:bg-cyan-400 transition-colors whitespace-nowrap cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download .html ({(byteSize / 1024).toFixed(1)} KB)</span>
            </button>

            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded border border-slate-700 bg-[#111827] text-slate-100 hover:border-cyan-500 transition-colors whitespace-nowrap cursor-pointer"
            >
              {copied ? (
                <Check className="w-3.5 h-3.5 text-cyan-300" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
              <span>{copied ? 'Copied' : 'Copy Source'}</span>
            </button>

            <button
              type="button"
              onClick={() => setShowSource((v) => !v)}
              className="px-3.5 py-2 text-xs font-medium rounded border border-slate-800 bg-[#0E131D] text-slate-300 hover:border-slate-600 transition-colors whitespace-nowrap cursor-pointer"
            >
              {showSource ? 'Hide Source' : 'Inspect Source'}
            </button>

            <button
              type="button"
              onClick={onOpenAcoustics}
              className="px-3.5 py-2 text-xs font-medium rounded border border-slate-800 bg-[#0E131D] text-slate-300 hover:border-slate-600 transition-colors whitespace-nowrap cursor-pointer"
            >
              Acoustics Lab
            </button>

            <button
              type="button"
              onClick={onOpenEngine}
              className="px-3.5 py-2 text-xs font-medium rounded border border-slate-800 bg-[#0E131D] text-slate-300 hover:border-slate-600 transition-colors whitespace-nowrap cursor-pointer"
            >
              Live Engine
            </button>
          </div>
        </div>

        {showSource && (
          <pre className="mt-4 p-4 rounded border border-slate-800 bg-[#07090E] text-xs font-mono text-slate-300 overflow-x-auto max-h-[380px] leading-relaxed">
            <code>{standaloneHtml}</code>
          </pre>
        )}
      </section>
    </div>
  );
};
