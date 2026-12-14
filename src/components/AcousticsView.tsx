import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  Mic,
  MicOff,
  Radio,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  AcousticEnvironmentProfile,
  acousticMixer,
  decodeStateWatermark,
  DEFAULT_ACOUSTIC_LEDGER,
  getCarrierFrequencies,
  MixerBusLevels,
  WatermarkBandMode,
} from '../../libs/double-r-acoustics';
import { KernelMode } from '../../libs/double-r-visuals';

interface AcousticsViewProps {
  onLoadKernelInEngine: (kernel: KernelMode) => void;
}

export const AcousticsView: React.FC<AcousticsViewProps> = ({
  onLoadKernelInEngine,
}) => {
  const spectrumCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const [audioOn, setAudioOn] = useState(acousticMixer.isEnabled());
  const [micOn, setMicOn] = useState(acousticMixer.isMicActive());
  const [micError, setMicError] = useState<string | null>(null);
  const [watermarkOn, setWatermarkOn] = useState(acousticMixer.isWatermarkActive());
  const [watermarkBand, setWatermarkBand] = useState<WatermarkBandMode>(
    acousticMixer.getWatermarkBand()
  );

  const [ledger] = useState<AcousticEnvironmentProfile[]>(DEFAULT_ACOUSTIC_LEDGER);
  const [activeProfile, setActiveProfile] = useState<AcousticEnvironmentProfile>(
    acousticMixer.getProfile()
  );
  const [levels, setLevels] = useState<MixerBusLevels>(acousticMixer.getLevels());

  const [liveStats, setLiveStats] = useState({
    rms: 0,
    low: 0,
    mid: 0,
    high: 0,
    carrier: 0,
    activeBit: 0,
    frameHex: acousticMixer.getCurrentWatermarkFrame().hex,
    frameBin: acousticMixer.getCurrentWatermarkFrame().binaryString,
    crcValid: true,
  });

  // Live 60fps FFT Dual-Band Spectrum & Sub-Channel Carrier Renderer
  useEffect(() => {
    let rafId = 0;
    let lastHud = 0;

    const tick = (now: number) => {
      const snap = acousticMixer.sampleSpectrum();
      const canvas = spectrumCanvasRef.current;

      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const w = canvas.width;
          const h = canvas.height;
          ctx.fillStyle = '#07090E';
          ctx.fillRect(0, 0, w, h);

          // Audible band vs Siloed Sub-Channel Watermark divider (bin 96 / 128)
          const siloX = Math.floor((96 / 128) * w);
          ctx.fillStyle = 'rgba(99, 102, 241, 0.06)';
          ctx.fillRect(siloX, 0, w - siloX, h);

          ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
          ctx.lineWidth = 1;
          for (let g = 1; g < 4; g++) {
            const gy = (g / 4) * h;
            ctx.beginPath();
            ctx.moveTo(0, gy);
            ctx.lineTo(w, gy);
            ctx.stroke();
          }

          // Vertical silo boundary
          ctx.strokeStyle = 'rgba(129, 140, 248, 0.45)';
          ctx.setLineDash([4, 4]);
          ctx.beginPath();
          ctx.moveTo(siloX, 0);
          ctx.lineTo(siloX, h);
          ctx.stroke();
          ctx.setLineDash([]);

          // Draw 128 frequency bars
          const barW = Math.max(2, w / 128 - 1);
          for (let i = 0; i < 128; i++) {
            const val = snap.bins[i] / 255;
            const x = (i / 128) * w;
            const bh = Math.max(2, val * (h - 18));
            const isSilo = i >= 96;
            ctx.fillStyle = isSilo
              ? '#818cf8'
              : i < 12
              ? '#22d3ee'
              : i < 48
              ? '#38bdf8'
              : '#fb7185';
            ctx.fillRect(x, h - bh, barW, bh);
          }

          // Watermark beacon marker in siloed band when active
          if (acousticMixer.isWatermarkActive()) {
            const frame = acousticMixer.getCurrentWatermarkFrame();
            const bit = frame.bits[snap.activeBitIndex % 24];
            const markerX = siloX + (bit ? (w - siloX) * 0.68 : (w - siloX) * 0.34);
            ctx.fillStyle = '#c7d2fe';
            ctx.fillRect(markerX - 2, 12, 4, h - 12);
          }

          // Clean axis captions
          ctx.font = '500 10px "IBM Plex Mono", ui-monospace, monospace';
          ctx.fillStyle = '#94a3b8';
          ctx.fillText('AUDIBLE MIXER BUS (40 Hz – 14 kHz)', 10, 14);
          ctx.fillStyle = '#a5b4fc';
          ctx.fillText('SILOED STATE CARRIER', siloX + 8, 14);
        }
      }

      if (now - lastHud > 90) {
        lastHud = now;
        const frame = acousticMixer.getCurrentWatermarkFrame();
        const decoded = decodeStateWatermark(frame.bits);
        setLiveStats({
          rms: snap.rmsEnergy,
          low: snap.lowBand,
          mid: snap.midBand,
          high: snap.highBand,
          carrier: snap.watermarkCarrier,
          activeBit: snap.activeBitIndex,
          frameHex: frame.hex,
          frameBin: frame.binaryString,
          crcValid: decoded.valid,
        });
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, []);

  const handleToggleAudio = () => {
    const next = !audioOn;
    setAudioOn(next);
    acousticMixer.setEnabled(next);
  };

  const handleToggleMic = async () => {
    setMicError(null);
    const next = !micOn;
    const res = await acousticMixer.setMicEnabled(next);
    if (res.ok) {
      setMicOn(next);
    } else {
      setMicOn(false);
      setMicError(res.error || 'Unable to access microphone.');
    }
  };

  const handleToggleWatermark = () => {
    const next = !watermarkOn;
    setWatermarkOn(next);
    if (next && !audioOn) {
      setAudioOn(true);
      acousticMixer.setEnabled(true);
    }
    acousticMixer.setWatermarkActive(next);
  };

  const handleChangeBand = (mode: WatermarkBandMode) => {
    setWatermarkBand(mode);
    acousticMixer.setWatermarkBand(mode);
  };

  const handleSelectProfile = (p: AcousticEnvironmentProfile) => {
    setActiveProfile({ ...p });
    acousticMixer.applyEnvironmentProfile(p);
  };

  const updateProfileField = <K extends keyof AcousticEnvironmentProfile>(
    key: K,
    val: AcousticEnvironmentProfile[K]
  ) => {
    const next = { ...activeProfile, [key]: val };
    setActiveProfile(next);
    acousticMixer.applyEnvironmentProfile(next);
  };

  const updateBusLevel = (key: keyof MixerBusLevels, val: number) => {
    const next = { ...levels, [key]: val };
    setLevels(next);
    acousticMixer.setBusLevels({ [key]: val });
  };

  const carrierFreqs = getCarrierFrequencies(watermarkBand);

  return (
    <div className="max-w-[1360px] mx-auto px-6 py-8 space-y-8">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-slate-800 pb-6">
        <div className="max-w-2xl space-y-2">
          <div className="text-xs font-mono text-cyan-400">
            Standalone Library · libs/double-r-acoustics
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-slate-50 text-balance">
            Intelligent 3-Bus Mixer, Joker Sonography &amp; Environment Ledger
          </h1>
          <p className="text-sm text-slate-400 leading-relaxed">
            Zero-dependency Web Audio DSP engine featuring dynamic spatial throw
            routing, porpoise click-train sonography, and a siloed 24-bit FSK
            machine-state watermark carrier isolated from main speaker output.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleToggleAudio}
            className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded border transition-colors whitespace-nowrap cursor-pointer ${
              audioOn
                ? 'border-cyan-500 bg-cyan-500 text-slate-950'
                : 'border-slate-700 bg-[#111827] text-slate-100 hover:border-cyan-500'
            }`}
          >
            {audioOn ? (
              <Volume2 className="w-4 h-4" />
            ) : (
              <VolumeX className="w-4 h-4" />
            )}
            <span>{audioOn ? 'Mixer Audio Active' : 'Enable Mixer Audio'}</span>
          </button>

          <button
            type="button"
            onClick={handleToggleMic}
            className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium rounded border transition-colors whitespace-nowrap cursor-pointer ${
              micOn
                ? 'border-rose-500 bg-rose-950/60 text-rose-200'
                : 'border-slate-700 bg-[#0E131D] text-slate-200 hover:border-slate-500'
            }`}
          >
            {micOn ? (
              <Mic className="w-3.5 h-3.5" />
            ) : (
              <MicOff className="w-3.5 h-3.5" />
            )}
            <span>{micOn ? 'Mic Feed Active' : 'Live Mic FFT'}</span>
          </button>
        </div>
      </div>

      {micError && (
        <div className="p-3 rounded border border-rose-500/50 bg-rose-950/30 text-xs text-rose-200">
          {micError}
        </div>
      )}

      {/* Main 12-Column Split: Spectrum + 3-Bus Mixer (Left 7) | Environment Ledger (Right 5) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 space-y-6">
          {/* Dual-Band Spectrum & Audition Triggers */}
          <section className="rounded border border-slate-800 bg-[#0B0F17] p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-slate-100">
                Dual-Band FFT &amp; Siloed Sub-Channel Monitor
              </h2>
              <span className="text-xs font-mono tabular-nums text-slate-400">
                RMS {(liveStats.rms * 100).toFixed(0)}% · Low {(liveStats.low * 100).toFixed(0)}% · Mid {(liveStats.mid * 100).toFixed(0)}% · High {(liveStats.high * 100).toFixed(0)}%
              </span>
            </div>

            <div className="w-full h-44 rounded border border-slate-800 bg-[#07090E] overflow-hidden">
              <canvas
                ref={spectrumCanvasRef}
                width={720}
                height={176}
                className="w-full h-full block"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  if (!audioOn) {
                    setAudioOn(true);
                    acousticMixer.setEnabled(true);
                  }
                  acousticMixer.playPorpoiseSonographyPing();
                }}
                className="px-3.5 py-2 text-xs font-medium rounded border border-cyan-500/60 bg-cyan-950/40 text-cyan-200 hover:bg-cyan-900/50 transition-colors whitespace-nowrap cursor-pointer"
              >
                Porpoise / Joker Ping
              </button>

              <button
                type="button"
                onClick={() => {
                  if (!audioOn) {
                    setAudioOn(true);
                    acousticMixer.setEnabled(true);
                  }
                  acousticMixer.playSpatialThrowSweep();
                }}
                className="px-3.5 py-2 text-xs font-medium rounded border border-slate-700 bg-[#111827] text-slate-100 hover:border-cyan-500 transition-colors whitespace-nowrap cursor-pointer"
              >
                Spatial Throw Sweep
              </button>

              <button
                type="button"
                onClick={() => {
                  if (!audioOn) {
                    setAudioOn(true);
                    acousticMixer.setEnabled(true);
                  }
                  acousticMixer.emitWatermarkBurst();
                }}
                className="px-3.5 py-2 text-xs font-medium rounded border border-indigo-500/60 bg-indigo-950/40 text-indigo-200 hover:bg-indigo-900/50 transition-colors whitespace-nowrap cursor-pointer"
              >
                Emit Watermark Burst
              </button>
            </div>
          </section>

          {/* Intelligent 3-Bus Mixer */}
          <section className="rounded border border-slate-800 bg-[#0B0F17] p-5 space-y-5">
            <div className="flex items-baseline justify-between">
              <h2 className="text-sm font-semibold text-slate-100">
                Intelligent 3-Bus Gain Architecture
              </h2>
              <span className="text-xs font-mono text-slate-400">
                Auto-Compressor −14 dB · Ratio 4:1
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              {(
                [
                  { key: 'masterGain', label: 'Master Output' },
                  { key: 'mainBusGain', label: 'Bus 1 · Main Harmonic' },
                  { key: 'spatialBusGain', label: 'Bus 2 · Spatial Throw Send' },
                  { key: 'watermarkBusGain', label: 'Bus 3 · Siloed Watermark' },
                ] as const
              ).map((bus) => (
                <div key={bus.key} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <label htmlFor={`bus-${bus.key}`} className="text-slate-300">
                      {bus.label}
                    </label>
                    <span className="font-mono tabular-nums text-cyan-300">
                      {Math.round(levels[bus.key] * 100)}%
                    </span>
                  </div>
                  <input
                    id={`bus-${bus.key}`}
                    type="range"
                    min={0}
                    max={1}
                    step={0.02}
                    value={levels[bus.key]}
                    onChange={(e) =>
                      updateBusLevel(bus.key, Number(e.target.value))
                    }
                    className="w-full instrument-slider"
                  />
                </div>
              ))}
            </div>
          </section>

          {/* Siloed Sub-Channel Machine-State Watermark Carrier */}
          <section className="rounded border border-slate-800 bg-[#0B0F17] p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-0.5">
                <h2 className="text-sm font-semibold text-slate-100">
                  Siloed Sub-Channel State Watermark Beacon
                </h2>
                <p className="text-xs text-slate-400">
                  Transmits live 24-bit deterministic cube/Tesla state + CRC-5 checksum isolated above the audible voice band.
                </p>
              </div>
              <button
                type="button"
                onClick={handleToggleWatermark}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-mono rounded border transition-colors whitespace-nowrap cursor-pointer ${
                  watermarkOn
                    ? 'border-indigo-400 bg-indigo-950/60 text-indigo-200'
                    : 'border-slate-700 bg-[#111827] text-slate-300 hover:border-indigo-400'
                }`}
              >
                <Radio className="w-3.5 h-3.5" />
                <span>{watermarkOn ? 'CARRIER TX ON' : 'CARRIER STANDBY'}</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="grid grid-cols-2 gap-1 p-1 rounded border border-slate-800 bg-[#07090E]">
                <button
                  type="button"
                  onClick={() => handleChangeBand('ultrasonic-silo')}
                  className={`px-2 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                    watermarkBand === 'ultrasonic-silo'
                      ? 'bg-[#162032] text-indigo-200'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  Ultrasonic Silo
                </button>
                <button
                  type="button"
                  onClick={() => handleChangeBand('audible-monitor')}
                  className={`px-2 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                    watermarkBand === 'audible-monitor'
                      ? 'bg-[#162032] text-indigo-200'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  Audible Debug
                </button>
              </div>

              <div className="px-3 py-2 rounded border border-slate-800 bg-[#07090E] flex items-center justify-between text-xs font-mono tabular-nums">
                <span className="text-slate-400">FSK Pair</span>
                <span className="text-indigo-200">
                  {carrierFreqs.spaceHz} / {carrierFreqs.markHz} Hz
                </span>
              </div>
            </div>

            <div className="p-3 rounded border border-slate-800 bg-[#07090E] font-mono text-xs space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-slate-400">
                  State Frame: <strong className="text-slate-100">{liveStats.frameHex}</strong>
                </span>
                <span className="text-slate-400">
                  CRC-5:{' '}
                  <strong className={liveStats.crcValid ? 'text-emerald-400' : 'text-rose-400'}>
                    {liveStats.crcValid ? 'VERIFIED' : 'FAULT'}
                  </strong>
                </span>
                <span className="text-slate-400 tabular-nums">
                  TX Bit: <strong className="text-indigo-300">{liveStats.activeBit}/24</strong>
                </span>
              </div>
              <div className="flex flex-wrap gap-1 pt-1">
                {liveStats.frameBin.split('').map((bit, idx) => {
                  const isTx = watermarkOn && idx === liveStats.activeBit % 24;
                  return (
                    <span
                      key={idx}
                      className={`w-5 h-5 inline-flex items-center justify-center rounded-sm text-[11px] tabular-nums ${
                        isTx
                          ? 'bg-indigo-400 text-slate-950 font-bold'
                          : bit === '1'
                          ? 'bg-slate-800 text-cyan-300'
                          : 'bg-slate-900 text-slate-500'
                      }`}
                    >
                      {bit}
                    </span>
                  );
                })}
              </div>
            </div>
          </section>
        </div>

        {/* Right Column: Dynamic Acoustic Environment Ledger & Room Physics Editor */}
        <div className="lg:col-span-5 space-y-6">
          <section className="rounded border border-slate-800 bg-[#0B0F17] p-5 space-y-4">
            <div className="flex items-baseline justify-between">
              <h2 className="text-sm font-semibold text-slate-100">
                Dynamic Acoustic Environment Ledger
              </h2>
              <span className="text-xs font-mono text-slate-400">
                {ledger.length} Profiles
              </span>
            </div>

            <div className="space-y-2">
              {ledger.map((item) => {
                const selected = item.id === activeProfile.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelectProfile(item)}
                    className={`w-full text-left p-3.5 rounded border transition-colors cursor-pointer ${
                      selected
                        ? 'border-cyan-500/80 bg-[#111827]'
                        : 'border-slate-800 bg-[#07090E] hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-slate-100">
                        {item.name}
                      </span>
                      <span className="text-[11px] font-mono tabular-nums text-cyan-400 shrink-0">
                        RT60 {item.rt60Sec.toFixed(2)}s
                      </span>
                    </div>
                    <div className="text-[11px] font-mono text-slate-400 mt-1 tabular-nums">
                      {item.category} · Delay {item.reflectionDelayMs} ms · Azimuth {item.azimuthDeg > 0 ? `+${item.azimuthDeg}°` : `${item.azimuthDeg}°`}
                    </div>
                    <p className="text-xs text-slate-400 mt-1.5 leading-relaxed">
                      {item.notes}
                    </p>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Active Environment Spatial Parameters */}
          <section className="rounded border border-slate-800 bg-[#0B0F17] p-5 space-y-4">
            <h2 className="text-sm font-semibold text-slate-100">
              Active Space Calibration · {activeProfile.name}
            </h2>

            <div className="space-y-3">
              <div className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <label htmlFor="env-az" className="text-slate-400">
                    Spatial Throw Azimuth
                  </label>
                  <span className="font-mono tabular-nums text-slate-200">
                    {activeProfile.azimuthDeg > 0
                      ? `+${activeProfile.azimuthDeg}° R`
                      : activeProfile.azimuthDeg < 0
                      ? `${activeProfile.azimuthDeg}° L`
                      : '0° Center'}
                  </span>
                </div>
                <input
                  id="env-az"
                  type="range"
                  min={-90}
                  max={90}
                  step={2}
                  value={activeProfile.azimuthDeg}
                  onChange={(e) =>
                    updateProfileField('azimuthDeg', Number(e.target.value))
                  }
                  className="w-full instrument-slider"
                />
              </div>

              <div className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <label htmlFor="env-delay" className="text-slate-400">
                    Early Reflection Delay
                  </label>
                  <span className="font-mono tabular-nums text-slate-200">
                    {activeProfile.reflectionDelayMs} ms
                  </span>
                </div>
                <input
                  id="env-delay"
                  type="range"
                  min={8}
                  max={240}
                  step={2}
                  value={activeProfile.reflectionDelayMs}
                  onChange={(e) =>
                    updateProfileField('reflectionDelayMs', Number(e.target.value))
                  }
                  className="w-full instrument-slider"
                />
              </div>

              <div className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <label htmlFor="env-fb" className="text-slate-400">
                    Wall Reflection Feedback
                  </label>
                  <span className="font-mono tabular-nums text-slate-200">
                    {Math.round(activeProfile.reflectionFeedback * 100)}%
                  </span>
                </div>
                <input
                  id="env-fb"
                  type="range"
                  min={0}
                  max={0.72}
                  step={0.02}
                  value={activeProfile.reflectionFeedback}
                  onChange={(e) =>
                    updateProfileField('reflectionFeedback', Number(e.target.value))
                  }
                  className="w-full instrument-slider"
                />
              </div>

              <div className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <label htmlFor="env-damp" className="text-slate-400">
                    Medium Damping Cutoff
                  </label>
                  <span className="font-mono tabular-nums text-slate-200">
                    {activeProfile.dampingCutoffHz.toLocaleString()} Hz
                  </span>
                </div>
                <input
                  id="env-damp"
                  type="range"
                  min={400}
                  max={16000}
                  step={100}
                  value={activeProfile.dampingCutoffHz}
                  onChange={(e) =>
                    updateProfileField('dampingCutoffHz', Number(e.target.value))
                  }
                  className="w-full instrument-slider"
                />
              </div>
            </div>

            <div className="pt-2 border-t border-slate-800">
              <button
                type="button"
                onClick={() =>
                  onLoadKernelInEngine(activeProfile.mappedVisualKernel)
                }
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold rounded bg-cyan-500 text-slate-950 hover:bg-cyan-400 transition-colors cursor-pointer"
              >
                <span>Couple Space to Integrated Optical Engine</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};
