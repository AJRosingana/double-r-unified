import React, { useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { KERNEL_MODES, KernelMode } from '../../libs/double-r-visuals';

interface LabBlueprintViewProps {
  activeKernel: KernelMode;
  onSelectKernelAndLaunch: (kernel: KernelMode) => void;
}

interface LabStation {
  id: string;
  index: string;
  title: string;
  locationNote: string;
  kernel: KernelMode;
  xPct: number;
  yPct: number;
  summary: string;
  engineMapping: string;
}

const LAB_STATIONS: LabStation[] = [
  {
    id: 'anechoic',
    index: '01',
    title: 'Anechoic Testing Chamber',
    locationNote: 'Center Test Bay · Wedge Baffle Enclosure',
    kernel: 'anechoic',
    xPct: 44,
    yPct: 47,
    summary:
      'Acoustic isolation chamber beneath the Double R Double Diamond Avionics & Aeronautics banner, emitting spherical standing-wave probes around a suspended sensor sphere.',
    engineMapping:
      'Maps directly to the hollow optical core of the 26-cubie Rubik’s lattice, radiating spherical standing waves across all 6,656 systolic cells.',
  },
  {
    id: 'joker',
    index: '02',
    title: 'Joker Sonography Console',
    locationNote: 'Left Foreground · Dynamic Acoustic Environments',
    kernel: 'joker',
    xPct: 37,
    yPct: 62,
    summary:
      'Wide-format acoustic envelope display analyzing multi-harmonic burst packets and transient phase modulation across layered cyan, violet, and crimson spectral bands.',
    engineMapping:
      'Drives harmonic burst-packet interference patterns across front-facing outer cubie matrices and modulates the live bottom oscilloscope.',
  },
  {
    id: 'pacific',
    index: '03',
    title: 'Sounds of Pacific C / Hydrophone Bay',
    locationNote: 'Right Console · Bathymetric & Syllable Matrix',
    kernel: 'pacific',
    xPct: 68,
    yPct: 59,
    summary:
      'Dual-screen ocean telemetry workstation pairing Pacific deep-water hydrophone spectrograms with a phonetic/syllable resonance grid and decay waveform monitor.',
    engineMapping:
      'Propagates low-frequency 64 Hz bathymetric sonar drift and vertical spectral waterfalls across cubie columns.',
  },
  {
    id: 'roadrunner',
    index: '04',
    title: 'Looney Tunes Equations for Wiley Road Runner',
    locationNote: 'Upper-Right Chalkboard · Ballistic Kinematics',
    kernel: 'roadrunner',
    xPct: 84,
    yPct: 26,
    summary:
      'Chalkboard derivations detailing parabolic trajectory physics, ACME thrust curves, and velocity-acceleration transforms (A = -EOT / V₀, a = V₀√(Beep / αs)).',
    engineMapping:
      'Computes parabolic phase-space trajectories and high-frequency impulse sweeps directly inside each 16×16 cubie cell grid.',
  },
  {
    id: 'crystals',
    index: '05',
    title: 'Dual Refractive Crystals',
    locationNote: 'Lower-Right Avionics Bench · Prismatic Optics',
    kernel: 'refractal',
    xPct: 81,
    yPct: 79,
    summary:
      'Twin illuminated crystalline prisms (violet and cyan-emerald) mounted on the telemetry desk, serving as the physical inspiration for dual-depth optical compute.',
    engineMapping:
      'Activates the primary Lüscher Dual-Depth Chromostereopsis + Franklin Bifocal parallax kernel with Holo-Z see-through facets.',
  },
];

const LAB_IMAGE_PATH = '/assets/aistudio/Scanned_20261210-0106_7397a437.jpg';

export const LabBlueprintView: React.FC<LabBlueprintViewProps> = ({
  activeKernel,
  onSelectKernelAndLaunch,
}) => {
  const [selectedId, setSelectedId] = useState<string>('anechoic');
  const [imageError, setImageError] = useState(false);

  const selectedStation =
    LAB_STATIONS.find((s) => s.id === selectedId) || LAB_STATIONS[0];
  const kernelMeta = KERNEL_MODES.find((k) => k.id === selectedStation.kernel);

  return (
    <div className="max-w-[1360px] mx-auto px-6 py-8 space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-slate-800 pb-6">
        <div className="max-w-2xl space-y-2">
          <div className="text-xs font-mono text-cyan-400">
            Double R Double Diamond Avionics &amp; Aeronautics · South Reno, NV
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-slate-50 text-balance">
            Annotated Lab Rendering to Optical Compute Mapping
          </h1>
          <p className="text-sm text-slate-400 leading-relaxed">
            Select any instrument station on the archived rendering to inspect how its
            acoustic, ballistic, or crystalline geometry maps into a live 26×[16×16]
            systolic compute kernel.
          </p>
        </div>
        <div className="text-xs font-mono text-slate-400 shrink-0">
          Source: Scanned_20261210-0106.jpg · 5 Mapped Stations
        </div>
      </div>

      {/* Main 2-Column Interactive Blueprint Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Annotated Photo Plate */}
        <div className="lg:col-span-8 relative rounded border border-slate-800 bg-[#0B0F17] overflow-hidden">
          {!imageError ? (
            <div className="relative w-full aspect-[16/10] bg-[#07090E]">
              <img
                src={LAB_IMAGE_PATH}
                alt="Double R Double Diamond Avionics and Aeronautics laboratory rendering in South Reno, Nevada"
                referrerPolicy="no-referrer"
                onError={() => setImageError(true)}
                className="w-full h-full object-cover"
              />
              {/* Subtle contrast vignette for marker legibility */}
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#07090E]/75 via-transparent to-[#07090E]/20" />

              {/* Interactive Calibrated Station Hotspots */}
              {LAB_STATIONS.map((station) => {
                const isSelected = station.id === selectedStation.id;
                return (
                  <button
                    key={station.id}
                    type="button"
                    onClick={() => setSelectedId(station.id)}
                    style={{
                      left: `${station.xPct}%`,
                      top: `${station.yPct}%`,
                    }}
                    aria-label={`Inspect ${station.title}`}
                    className={`absolute -translate-x-1/2 -translate-y-1/2 w-8 h-8 rounded font-mono text-xs font-semibold flex items-center justify-center transition-transform cursor-pointer focus-visible:outline-2 focus-visible:outline-cyan-400 ${
                      isSelected
                        ? 'bg-cyan-500 text-slate-950 scale-110 ring-4 ring-cyan-400/30'
                        : 'bg-[#07090E]/90 text-slate-100 border border-cyan-400/70 hover:scale-105 hover:bg-cyan-950'
                    }`}
                  >
                    {station.index}
                  </button>
                );
              })}

              {/* Caption Strip */}
              <div className="absolute bottom-3 left-4 right-4 flex items-center justify-between text-xs font-mono text-slate-200">
                <span>Station {selectedStation.index} · {selectedStation.title}</span>
                <span className="text-slate-400 hidden sm:inline">
                  Click numbered markers to inspect stations
                </span>
              </div>
            </div>
          ) : (
            <div className="w-full aspect-[16/10] flex flex-col items-center justify-center p-8 text-center bg-[#0B0F17]">
              <p className="text-sm font-medium text-slate-200">
                Double R Double Diamond Lab Rendering
              </p>
              <p className="text-xs text-slate-400 mt-1">
                Reference asset path: {LAB_IMAGE_PATH}
              </p>
            </div>
          )}
        </div>

        {/* Selected Station Inspector Panel */}
        <div className="lg:col-span-4 flex flex-col justify-between rounded border border-slate-800 bg-[#0B0F17] p-6 space-y-6">
          <div className="space-y-5">
            <div className="space-y-1.5">
              <div className="text-xs font-mono text-cyan-400">
                Station {selectedStation.index} · {selectedStation.locationNote}
              </div>
              <h2 className="font-display text-xl font-semibold text-slate-50">
                {selectedStation.title}
              </h2>
            </div>

            <p className="text-sm text-slate-300 leading-relaxed">
              {selectedStation.summary}
            </p>

            <div className="pt-4 border-t border-slate-800 space-y-2">
              <div className="text-xs font-semibold text-slate-200">
                Systolic Engine Translation
              </div>
              <p className="text-sm text-slate-400 leading-relaxed">
                {selectedStation.engineMapping}
              </p>
            </div>

            {kernelMeta && (
              <div className="pt-4 border-t border-slate-800 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-400">Mapped Kernel</span>
                  <span className="font-mono text-slate-200">{kernelMeta.name}</span>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-400">Nominal Resonance</span>
                  <span className="font-mono tabular-nums text-slate-200">
                    {kernelMeta.defaultHz} Hz
                  </span>
                </div>
                <div className="p-2.5 rounded border border-slate-800 bg-[#07090E] font-mono text-xs text-cyan-300">
                  {kernelMeta.formula}
                </div>
              </div>
            )}
          </div>

          <div className="pt-4 border-t border-slate-800 space-y-3">
            <button
              type="button"
              onClick={() => onSelectKernelAndLaunch(selectedStation.kernel)}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium rounded bg-cyan-500 text-slate-950 hover:bg-cyan-400 transition-colors cursor-pointer"
            >
              <span>
                {activeKernel === selectedStation.kernel
                  ? 'Open Active Kernel in Engine'
                  : 'Load Kernel in Engine'}
              </span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Station Index Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        {LAB_STATIONS.map((station) => {
          const isSelected = station.id === selectedStation.id;
          return (
            <button
              key={station.id}
              type="button"
              onClick={() => setSelectedId(station.id)}
              className={`text-left p-4 rounded border transition-colors cursor-pointer ${
                isSelected
                  ? 'border-cyan-500/80 bg-[#111827] text-slate-100'
                  : 'border-slate-800 bg-[#0B0F17] text-slate-300 hover:border-slate-700'
              }`}
            >
              <div className="text-xs font-mono text-cyan-400">{station.index}</div>
              <div className="text-sm font-medium text-slate-100 mt-1">
                {station.title}
              </div>
              <div className="text-xs text-slate-400 mt-1 line-clamp-2">
                {station.locationNote}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};
