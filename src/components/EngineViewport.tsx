import React, { useEffect, useRef, useState } from 'react';
import {
  Download,
  Pause,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  acousticMixer,
  BridgeRoutingMode,
  clearTerminalContacts,
  createEngineState,
  enqueueMove,
  enqueueScramble,
  KERNEL_MODES,
  KernelMode,
  MoveAxis,
  pickTerminalAtPoint,
  pulseTeslaBridge,
  recomputeTeslaCircuit,
  renderRefractalScene,
  RenderTelemetry,
  resetCubeState,
  RubiksEngineState,
  stepEngine,
  syncAcousticsWithVisuals,
  toggleTerminalContact,
  triggerBlueRayPulse,
} from '../../libs/double-r-integrated';

interface EngineViewportProps {
  activeKernel: KernelMode;
  onKernelChange: (kernel: KernelMode) => void;
  onExportHtml: () => void;
}

const LAB_IMAGE_PATH = '/assets/aistudio/Scanned_20261210-0106_7397a437.jpg';

export const EngineViewport: React.FC<EngineViewportProps> = ({
  activeKernel,
  onKernelChange,
  onExportHtml,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const waveCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<RubiksEngineState | null>(null);
  const labImgRef = useRef<HTMLImageElement | null>(null);

  const cameraRef = useRef({
    yaw: 0.68,
    pitch: 0.42,
    cursorX: 0,
    cursorY: 0,
    dragging: false,
    movedPx: 0,
    lastX: 0,
    lastY: 0,
    hoveredTerminalId: -1,
  });

  // Interactive instrument parameters
  const [autoOrbit, setAutoOrbit] = useState(true);
  const [bifocalEnabled, setBifocalEnabled] = useState(true);
  const [bayerDither, setBayerDither] = useState(false);
  const [lowComputeMode, setLowComputeMode] = useState(false);
  const [shatterActive, setShatterActive] = useState(false);
  const [shatterHz, setShatterHz] = useState(144);
  const [chromostereopsis, setChromostereopsis] = useState(0.85);
  const [seeThroughAlpha, setSeeThroughAlpha] = useState(0.11);
  const [showLabBackdrop, setShowLabBackdrop] = useState(true);
  const [labBackdropOpacity, setLabBackdropOpacity] = useState(0.22);
  const [audioEnabled, setAudioEnabled] = useState(() => acousticMixer.isEnabled());
  const [moveCount, setMoveCount] = useState(0);

  // Cryogenic Superstate Puck + Spherical Tesla Coil Circuit controls
  const [teslaEnabled, setTeslaEnabled] = useState(true);
  const [bridgeMode, setBridgeMode] = useState<BridgeRoutingMode>('auto');
  const [modulationDepth, setModulationDepth] = useState(0.82);
  const [hoveringTerminal, setHoveringTerminal] = useState(false);

  // Dynamic Occlusion & Slack-Tick Vector Expansion Scheduler controls
  const [dynamicOcclusion, setDynamicOcclusion] = useState(true);
  const [maxHoloLayers, setMaxHoloLayers] = useState(2);
  const [showOcclusionGrid, setShowOcclusionGrid] = useState(false);
  const [slackVectorExpand, setSlackVectorExpand] = useState(true);
  const [tickBudgetMs, setTickBudgetMs] = useState(10);

  const [telemetry, setTelemetry] = useState<RenderTelemetry>({
    frameMs: 0,
    coreMs: 0,
    slackUsedMs: 0,
    tickBudgetMs: 10,
    expansionTier: 'TIER 2C · ISOLINES',
    drawnFaces: 0,
    occludedFaces: 0,
    occludedPct: 0,
    renderedDownFaces: 0,
    skippedCubieMath: 0,
    activeCells: 0,
    coherence: 0.96,
    bifocalDiopter: 'FAR 0.00D / NEAR +2.10D',
    puckTempMk: 15.0,
    bridgeCount: 5,
    bridgeSummary: 'T01 → PUCK → T10, T07',
  });

  const optionsRef = useRef({
    autoOrbit,
    bifocalEnabled,
    bayerDither,
    lowComputeMode,
    chromostereopsis,
    seeThroughAlpha,
    showLabBackdrop,
    labBackdropOpacity,
    dynamicOcclusion,
    maxHoloLayers,
    showOcclusionGrid,
    slackVectorExpand,
    tickBudgetMs,
  });

  useEffect(() => {
    optionsRef.current = {
      autoOrbit,
      bifocalEnabled,
      bayerDither,
      lowComputeMode,
      chromostereopsis,
      seeThroughAlpha,
      showLabBackdrop,
      labBackdropOpacity,
      dynamicOcclusion,
      maxHoloLayers,
      showOcclusionGrid,
      slackVectorExpand,
      tickBudgetMs,
    };
    if (engineRef.current) {
      engineRef.current.dynamicOcclusion = dynamicOcclusion;
    }
  }, [
    autoOrbit,
    bifocalEnabled,
    bayerDither,
    lowComputeMode,
    chromostereopsis,
    seeThroughAlpha,
    showLabBackdrop,
    labBackdropOpacity,
    dynamicOcclusion,
    maxHoloLayers,
    showOcclusionGrid,
    slackVectorExpand,
    tickBudgetMs,
  ]);

  useEffect(() => {
    const img = new Image();
    img.src = LAB_IMAGE_PATH;
    labImgRef.current = img;
  }, []);

  useEffect(() => {
    if (!engineRef.current) return;
    engineRef.current.kernel = activeKernel;
    const meta = KERNEL_MODES.find((k) => k.id === activeKernel);
    if (meta) {
      setShatterHz(meta.defaultHz);
      engineRef.current.shatterHz = meta.defaultHz;
      recomputeTeslaCircuit(engineRef.current);
    }
  }, [activeKernel]);

  useEffect(() => {
    if (engineRef.current) {
      engineRef.current.shatterActive = shatterActive;
      engineRef.current.shatterHz = shatterHz;
      recomputeTeslaCircuit(engineRef.current);
    }
    acousticMixer.syncShatter(shatterActive, shatterHz);
  }, [shatterActive, shatterHz]);

  useEffect(() => {
    if (!engineRef.current) return;
    engineRef.current.teslaEnabled = teslaEnabled;
    engineRef.current.bridgeMode = bridgeMode;
    engineRef.current.modulationDepth = modulationDepth;
    recomputeTeslaCircuit(engineRef.current);
  }, [teslaEnabled, bridgeMode, modulationDepth]);

  useEffect(() => {
    return () => {
      acousticMixer.syncShatter(false, 144);
    };
  }, []);

  useEffect(() => {
    if (!engineRef.current) {
      engineRef.current = createEngineState();
      engineRef.current.kernel = activeKernel;
    }

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return;

    let rafId = 0;
    let prevTime = performance.now();
    let lastHudUpdate = 0;

    const handleResize = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      const rect = parent.getBoundingClientRect();
      const dpr = optionsRef.current.lowComputeMode
        ? 1
        : Math.min(window.devicePixelRatio || 1, 1.5);
      const targetW = Math.max(320, Math.floor(rect.width * dpr));
      const targetH = Math.max(240, Math.floor(rect.height * dpr));
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    handleResize();
    const ro = new ResizeObserver(handleResize);
    if (canvas.parentElement) ro.observe(canvas.parentElement);

    const drawWaveform = (state: RubiksEngineState) => {
      const wCanvas = waveCanvasRef.current;
      if (!wCanvas) return;
      const wCtx = wCanvas.getContext('2d');
      if (!wCtx) return;
      const w = wCanvas.width;
      const h = wCanvas.height;
      wCtx.clearRect(0, 0, w, h);

      wCtx.strokeStyle = 'rgba(148, 163, 184, 0.16)';
      wCtx.lineWidth = 1;
      wCtx.beginPath();
      wCtx.moveTo(0, h * 0.5);
      wCtx.lineTo(w, h * 0.5);
      wCtx.stroke();

      const hist = state.waveformHistory;
      const head = state.waveformHead;
      const len = hist.length;
      wCtx.strokeStyle =
        state.shatterAmount > 0.2
          ? '#f43f5e'
          : state.pulseEnergy > 0.15 || state.bridgePulse > 0.2
          ? '#7dd3fc'
          : '#06b6d4';
      wCtx.lineWidth = 1.5;
      wCtx.beginPath();
      for (let i = 0; i < len; i++) {
        const sample = hist[(head + i) % len];
        const x = (i / (len - 1)) * w;
        const y = h * 0.5 - sample * (h * 0.42);
        if (i === 0) wCtx.moveTo(x, y);
        else wCtx.lineTo(x, y);
      }
      wCtx.stroke();
    };

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - prevTime) / 1000);
      prevTime = now;

      const state = engineRef.current!;
      const cam = cameraRef.current;
      const opts = optionsRef.current;

      if (opts.autoOrbit && !cam.dragging) {
        cam.yaw += dt * 0.14;
      }

      syncAcousticsWithVisuals(state, acousticMixer);
      stepEngine(state, dt);

      const parent = canvas.parentElement;
      const cssW = parent ? parent.clientWidth : canvas.width;
      const cssH = parent ? parent.clientHeight : canvas.height;

      const stats = renderRefractalScene(
        ctx,
        state,
        {
          yaw: cam.yaw,
          pitch: cam.pitch,
          cursorX: cam.cursorX,
          cursorY: cam.cursorY,
          bifocalEnabled: opts.bifocalEnabled,
          chromostereopsis: opts.chromostereopsis,
          seeThroughAlpha: opts.seeThroughAlpha,
          bayerDither: opts.bayerDither,
          lowComputeMode: opts.lowComputeMode,
          showLabBackdrop: opts.showLabBackdrop,
          labBackdropOpacity: opts.labBackdropOpacity,
          labImage: labImgRef.current,
          hoveredTerminalId: cam.hoveredTerminalId,
          dynamicOcclusion: opts.dynamicOcclusion,
          maxHoloLayers: opts.maxHoloLayers,
          showOcclusionGrid: opts.showOcclusionGrid,
          slackVectorExpand: opts.slackVectorExpand,
          tickBudgetMs: opts.tickBudgetMs,
        },
        cssW,
        cssH
      );

      drawWaveform(state);

      if (now - lastHudUpdate > 100) {
        lastHudUpdate = now;
        setTelemetry(stats);
        setMoveCount(state.moveCount);
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, [activeKernel]);

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    cameraRef.current.dragging = true;
    cameraRef.current.movedPx = 0;
    cameraRef.current.lastX = e.clientX;
    cameraRef.current.lastY = e.clientY;
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const localX = e.clientX - rect.left;
    const localY = e.clientY - rect.top;
    cameraRef.current.cursorX = (localX / rect.width) * 2 - 1;
    cameraRef.current.cursorY = (localY / rect.height) * 2 - 1;

    if (!cameraRef.current.dragging) {
      const hitId = teslaEnabled ? pickTerminalAtPoint(localX, localY, 22) : -1;
      cameraRef.current.hoveredTerminalId = hitId;
      setHoveringTerminal(hitId >= 0);
      return;
    }

    const dx = e.clientX - cameraRef.current.lastX;
    const dy = e.clientY - cameraRef.current.lastY;
    cameraRef.current.movedPx += Math.hypot(dx, dy);
    cameraRef.current.yaw += dx * 0.008;
    cameraRef.current.pitch = Math.max(
      -1.35,
      Math.min(1.35, cameraRef.current.pitch + dy * 0.008)
    );
    cameraRef.current.lastX = e.clientX;
    cameraRef.current.lastY = e.clientY;
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const wasClick = cameraRef.current.dragging && cameraRef.current.movedPx < 6;
    cameraRef.current.dragging = false;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }

    if (wasClick && teslaEnabled && engineRef.current) {
      const rect = e.currentTarget.getBoundingClientRect();
      const localX = e.clientX - rect.left;
      const localY = e.clientY - rect.top;
      const hitId = pickTerminalAtPoint(localX, localY, 26);
      if (hitId >= 0) {
        const isNowActive = toggleTerminalContact(engineRef.current, hitId);
        acousticMixer.playTeslaContact(hitId, isNowActive);
      }
    }
  };

  const handleTwist = (axis: MoveAxis, dir: 1 | -1 = 1) => {
    if (!engineRef.current) return;
    enqueueMove(engineRef.current, axis, dir);
    const axisMap: Record<MoveAxis, number> = { U: 0, R: 1, F: 2, D: 3, L: 4, B: 5 };
    acousticMixer.playTwist(axisMap[axis]);
  };

  const handleScramble = () => {
    if (!engineRef.current) return;
    enqueueScramble(engineRef.current, 9);
    acousticMixer.playTwist(2);
  };

  const handleReset = () => {
    if (!engineRef.current) return;
    resetCubeState(engineRef.current);
    setShatterActive(false);
    cameraRef.current.yaw = 0.68;
    cameraRef.current.pitch = 0.42;
    acousticMixer.playBlueRayPulse();
  };

  const handleBlueRayPulse = () => {
    if (!engineRef.current) return;
    triggerBlueRayPulse(engineRef.current);
    setShatterActive(false);
    acousticMixer.playBlueRayPulse();
  };

  const handlePulseBridge = () => {
    if (!engineRef.current) return;
    pulseTeslaBridge(engineRef.current);
    acousticMixer.playTeslaContact(4, true);
  };

  const handleResetContacts = () => {
    if (!engineRef.current) return;
    clearTerminalContacts(engineRef.current);
    acousticMixer.playTeslaContact(0, false);
  };

  const handleToggleAudio = () => {
    const next = !audioEnabled;
    setAudioEnabled(next);
    acousticMixer.setEnabled(next, shatterActive, shatterHz);
  };

  const currentKernelMeta =
    KERNEL_MODES.find((k) => k.id === activeKernel) || KERNEL_MODES[0];

  const refractalStatus = shatterActive
    ? `FRACTURED · ${shatterHz} Hz`
    : engineRef.current && engineRef.current.pulseEnergy > 0.08
    ? 'BLUE-RAY PULSE'
    : 'INTACT';

  const corePct = Math.min(100, (telemetry.coreMs / Math.max(1, telemetry.tickBudgetMs)) * 100);
  const slackPct = Math.min(
    100 - corePct,
    (telemetry.slackUsedMs / Math.max(1, telemetry.tickBudgetMs)) * 100
  );

  return (
    <div className="flex flex-col lg:flex-row h-[calc(100vh-57px)] w-full overflow-hidden bg-[#07090E]">
      {/* Left Precision Control Column */}
      <aside className="w-full lg:w-[344px] shrink-0 border-b lg:border-b-0 lg:border-r border-slate-800 bg-[#0B0F17] overflow-y-auto">
        <div className="p-4 space-y-5">
          {/* Section 1: Dynamic Occlusion & Slack-Tick Vector Scheduler */}
          <section className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-semibold tracking-wide text-slate-200">
                Occlusion &amp; Tick Scheduler
              </h2>
              <span className="text-[11px] font-mono tabular-nums text-cyan-300">
                {telemetry.expansionTier}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => setDynamicOcclusion((v) => !v)}
                className={`px-2.5 py-2 text-xs font-medium rounded border transition-colors whitespace-nowrap cursor-pointer ${
                  dynamicOcclusion
                    ? 'border-cyan-500/80 bg-cyan-950/50 text-cyan-200'
                    : 'border-slate-700 bg-[#111827] text-slate-300 hover:border-slate-500'
                }`}
              >
                {dynamicOcclusion ? 'Occlusion: On' : 'Occlusion: Off'}
              </button>

              <button
                type="button"
                onClick={() => setSlackVectorExpand((v) => !v)}
                className={`px-2.5 py-2 text-xs font-medium rounded border transition-colors whitespace-nowrap cursor-pointer ${
                  slackVectorExpand
                    ? 'border-cyan-500/80 bg-cyan-950/50 text-cyan-200'
                    : 'border-slate-700 bg-[#111827] text-slate-300 hover:border-slate-500'
                }`}
              >
                {slackVectorExpand ? 'Slack Expand: On' : 'Slack Expand: Off'}
              </button>
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => setShowOcclusionGrid((v) => !v)}
                disabled={!dynamicOcclusion}
                className={`px-2.5 py-1.5 text-xs font-medium rounded border transition-colors whitespace-nowrap cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                  showOcclusionGrid && dynamicOcclusion
                    ? 'border-rose-500/80 bg-rose-950/50 text-rose-200'
                    : 'border-slate-800 bg-[#0E131D] text-slate-300 hover:border-slate-600'
                }`}
              >
                {showOcclusionGrid ? 'Hide 16×12 Grid' : 'Show 16×12 Grid'}
              </button>

              <button
                type="button"
                onClick={() => setLowComputeMode((v) => !v)}
                className={`px-2.5 py-1.5 text-xs font-medium rounded border transition-colors whitespace-nowrap cursor-pointer ${
                  lowComputeMode
                    ? 'border-amber-500/80 bg-amber-950/50 text-amber-200'
                    : 'border-slate-800 bg-[#0E131D] text-slate-300 hover:border-slate-600'
                }`}
              >
                {lowComputeMode ? 'Low-Compute: On' : 'Low-Compute Mode'}
              </button>
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <label htmlFor="tick-budget" className="text-slate-400">
                  Tick Budget Deadline
                </label>
                <span className="font-mono tabular-nums text-slate-200">
                  {tickBudgetMs.toFixed(1)} ms
                </span>
              </div>
              <input
                id="tick-budget"
                type="range"
                min={2}
                max={16}
                step={0.5}
                value={tickBudgetMs}
                onChange={(e) => setTickBudgetMs(Number(e.target.value))}
                className="w-full instrument-slider"
              />
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <label htmlFor="holo-layers" className="text-slate-400">
                  Max Occlusion Layers
                </label>
                <span className="font-mono tabular-nums text-slate-200">
                  {maxHoloLayers} {maxHoloLayers === 1 ? 'layer' : 'layers'}
                </span>
              </div>
              <input
                id="holo-layers"
                type="range"
                min={1}
                max={4}
                step={1}
                value={maxHoloLayers}
                onChange={(e) => setMaxHoloLayers(Number(e.target.value))}
                className="w-full instrument-slider"
              />
            </div>

            {/* Live Tick Budget & Cull Telemetry Bar */}
            <div className="p-2.5 rounded border border-slate-800 bg-[#07090E] space-y-2 font-mono text-[11px]">
              <div className="flex items-center justify-between text-slate-400">
                <span>Core + Slack Vector</span>
                <span className="tabular-nums text-slate-200">
                  {telemetry.coreMs.toFixed(1)} + {telemetry.slackUsedMs.toFixed(1)} / {telemetry.tickBudgetMs.toFixed(1)} ms
                </span>
              </div>
              <div className="h-2 w-full rounded-sm bg-slate-900 overflow-hidden flex">
                <div
                  className="h-full bg-cyan-500 transition-[width] duration-100"
                  style={{ width: `${corePct}%` }}
                />
                <div
                  className="h-full bg-indigo-400 transition-[width] duration-100"
                  style={{ width: `${slackPct}%` }}
                />
              </div>
              <div className="flex items-center justify-between text-slate-400 tabular-nums">
                <span>Culled: <strong className="text-cyan-300">{telemetry.occludedPct.toFixed(0)}%</strong> ({telemetry.occludedFaces})</span>
                <span>Down-Sim: <strong className="text-slate-200">{telemetry.renderedDownFaces}</strong></span>
                <span>Skip: <strong className="text-slate-200">{telemetry.skippedCubieMath}/26</strong></span>
              </div>
            </div>
          </section>

          <hr className="border-slate-800/90" />

          {/* Section 2: Cryo-Puck & Spherical Tesla Bridge Circuit */}
          <section className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-semibold tracking-wide text-slate-200">
                Tesla-Superstate Circuit
              </h2>
              <button
                type="button"
                onClick={() => setTeslaEnabled((v) => !v)}
                className={`px-2 py-0.5 text-[11px] font-mono rounded border transition-colors cursor-pointer ${
                  teslaEnabled
                    ? 'border-cyan-500/70 bg-cyan-950/50 text-cyan-200'
                    : 'border-slate-700 bg-[#111827] text-slate-400'
                }`}
              >
                {teslaEnabled ? 'ACTIVE' : 'BYPASS'}
              </button>
            </div>

            <div className="grid grid-cols-2 gap-1 p-1 rounded border border-slate-800 bg-[#07090E]">
              <button
                type="button"
                onClick={() => setBridgeMode('auto')}
                className={`px-2 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                  bridgeMode === 'auto'
                    ? 'bg-[#162032] text-cyan-200'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Auto-Bridge
              </button>
              <button
                type="button"
                onClick={() => setBridgeMode('point-to-point')}
                className={`px-2 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                  bridgeMode === 'point-to-point'
                    ? 'bg-[#162032] text-cyan-200'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Point-to-Point
              </button>
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={handlePulseBridge}
                className="px-2.5 py-2 text-xs font-medium rounded border border-cyan-500/60 bg-cyan-950/40 text-cyan-200 hover:bg-cyan-900/50 transition-colors whitespace-nowrap cursor-pointer"
              >
                Pulse Bridge
              </button>
              <button
                type="button"
                onClick={handleResetContacts}
                className="px-2.5 py-2 text-xs font-medium rounded border border-slate-800 bg-[#0E131D] text-slate-300 hover:border-slate-600 hover:text-white transition-colors whitespace-nowrap cursor-pointer"
              >
                Reset Contacts
              </button>
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <label htmlFor="mod-depth" className="text-slate-400">
                  Contact Modulation
                </label>
                <span className="font-mono tabular-nums text-slate-200">
                  {Math.round(modulationDepth * 100)}%
                </span>
              </div>
              <input
                id="mod-depth"
                type="range"
                min={0.15}
                max={1}
                step={0.05}
                value={modulationDepth}
                onChange={(e) => setModulationDepth(Number(e.target.value))}
                className="w-full instrument-slider"
              />
            </div>

            <div className="p-2.5 rounded border border-slate-800 bg-[#07090E] space-y-1 font-mono text-[11px]">
              <div className="flex items-center justify-between text-slate-400">
                <span>Cryo-Puck Core</span>
                <span className="tabular-nums text-cyan-300">
                  {telemetry.puckTempMk.toFixed(1)} mK · {telemetry.bridgeCount} arcs
                </span>
              </div>
              <div className="text-slate-200 truncate" title={telemetry.bridgeSummary}>
                {telemetry.bridgeSummary}
              </div>
            </div>
          </section>

          <hr className="border-slate-800/90" />

          {/* Section 3: Rubik's Systolic Twists */}
          <section className="space-y-2.5">
            <div className="flex items-baseline justify-between">
              <h2 className="text-xs font-semibold tracking-wide text-slate-300">
                Lattice Operations
              </h2>
              <span className="text-xs font-mono tabular-nums text-slate-400">
                Moves: {moveCount}
              </span>
            </div>

            <div className="grid grid-cols-3 gap-1.5">
              {(['U', 'R', 'F'] as MoveAxis[]).map((axis) => (
                <button
                  key={axis}
                  type="button"
                  onClick={() => handleTwist(axis, 1)}
                  className="px-3 py-2 text-xs font-mono font-medium rounded border border-slate-700/90 bg-[#111827] text-slate-100 hover:border-cyan-500 hover:text-cyan-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Twist {axis}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-3 gap-1.5">
              {(['D', 'L', 'B'] as MoveAxis[]).map((axis) => (
                <button
                  key={axis}
                  type="button"
                  onClick={() => handleTwist(axis, 1)}
                  className="px-3 py-1.5 text-xs font-mono text-slate-300 rounded border border-slate-800 bg-[#0E131D] hover:border-slate-600 hover:text-slate-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Twist {axis}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-1.5 pt-0.5">
              <button
                type="button"
                onClick={handleScramble}
                className="px-3 py-2 text-xs font-medium rounded border border-slate-700 bg-[#111827] text-slate-100 hover:border-cyan-500 hover:text-cyan-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Scramble
              </button>
              <button
                type="button"
                onClick={handleReset}
                className="px-3 py-2 text-xs font-medium rounded border border-slate-800 bg-[#0E131D] text-slate-300 hover:border-slate-600 hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Reset Cube
              </button>
            </div>
          </section>

          <hr className="border-slate-800/90" />

          {/* Section 4: Optical Pulse, Shatter Hz & Dither */}
          <section className="space-y-2.5">
            <h2 className="text-xs font-semibold tracking-wide text-slate-300">
              Optical &amp; Acoustic Modes
            </h2>

            <button
              type="button"
              onClick={handleBlueRayPulse}
              className="w-full px-3 py-2 text-xs font-medium rounded border border-cyan-500/50 bg-cyan-950/40 text-cyan-200 hover:bg-cyan-900/50 hover:border-cyan-400 transition-colors whitespace-nowrap cursor-pointer"
            >
              MIB Blue-Ray Pulse
            </button>

            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => setShatterActive((v) => !v)}
                className={`px-2.5 py-2 text-xs font-medium rounded border transition-colors whitespace-nowrap cursor-pointer ${
                  shatterActive
                    ? 'border-rose-500 bg-rose-950/60 text-rose-200'
                    : 'border-slate-700 bg-[#111827] text-slate-200 hover:border-rose-500/70'
                }`}
              >
                {shatterActive ? 'Shatter Hz: On' : 'Red Faction Shatter'}
              </button>

              <button
                type="button"
                onClick={() => setBayerDither((v) => !v)}
                className={`px-2.5 py-2 text-xs font-medium rounded border transition-colors whitespace-nowrap cursor-pointer ${
                  bayerDither
                    ? 'border-cyan-500 bg-cyan-950/60 text-cyan-200'
                    : 'border-slate-700 bg-[#111827] text-slate-200 hover:border-cyan-500/70'
                }`}
              >
                {bayerDither ? 'Bayer Dither: On' : 'Bayer Dither'}
              </button>
            </div>

            <div className="space-y-1.5 pt-1">
              <div className="flex items-center justify-between text-xs">
                <label htmlFor="shatter-hz" className="text-slate-400">
                  Resonance Frequency
                </label>
                <span className="font-mono tabular-nums text-slate-200">
                  {shatterHz} Hz
                </span>
              </div>
              <input
                id="shatter-hz"
                type="range"
                min={40}
                max={440}
                step={2}
                value={shatterHz}
                onChange={(e) => setShatterHz(Number(e.target.value))}
                className="w-full instrument-slider"
              />
            </div>

            <button
              type="button"
              onClick={handleToggleAudio}
              className={`w-full inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded border transition-colors whitespace-nowrap cursor-pointer ${
                audioEnabled
                  ? 'border-cyan-500/80 bg-cyan-950/50 text-cyan-200'
                  : 'border-slate-800 bg-[#0E131D] text-slate-300 hover:border-slate-600'
              }`}
            >
              {audioEnabled ? (
                <Volume2 className="w-3.5 h-3.5 shrink-0" />
              ) : (
                <VolumeX className="w-3.5 h-3.5 shrink-0" />
              )}
              <span>{audioEnabled ? 'Audio Synth On' : 'Audio Synth Muted'}</span>
            </button>
          </section>

          <hr className="border-slate-800/90" />

          {/* Section 5: Double R Lab Kernels */}
          <section className="space-y-2">
            <div className="flex items-baseline justify-between">
              <h2 className="text-xs font-semibold tracking-wide text-slate-300">
                Double R Compute Kernels
              </h2>
              <span className="text-[11px] text-slate-500">South Reno Lab</span>
            </div>

            <div className="space-y-1">
              {KERNEL_MODES.map((mode) => {
                const selected = mode.id === activeKernel;
                return (
                  <button
                    key={mode.id}
                    type="button"
                    onClick={() => onKernelChange(mode.id)}
                    className={`w-full text-left px-3 py-2 rounded border transition-colors cursor-pointer ${
                      selected
                        ? 'border-cyan-500/70 bg-cyan-950/35 text-slate-100'
                        : 'border-slate-800/90 bg-[#0E131D] text-slate-300 hover:border-slate-700 hover:text-slate-100'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium truncate">
                        {mode.name}
                      </span>
                      <span className="text-[11px] font-mono tabular-nums text-slate-400 shrink-0">
                        {mode.defaultHz} Hz
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-400 truncate mt-0.5">
                      {mode.station}
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          <hr className="border-slate-800/90" />

          {/* Section 6: Optical Calibration */}
          <section className="space-y-3">
            <h2 className="text-xs font-semibold tracking-wide text-slate-300">
              Optical Bench Calibration
            </h2>

            <div className="flex items-center justify-between">
              <span className="text-xs text-slate-400">Franklin Bifocal Lens</span>
              <button
                type="button"
                onClick={() => setBifocalEnabled((v) => !v)}
                className={`px-2.5 py-1 text-xs font-mono rounded border transition-colors cursor-pointer ${
                  bifocalEnabled
                    ? 'border-cyan-500/70 bg-cyan-950/50 text-cyan-200'
                    : 'border-slate-700 bg-[#111827] text-slate-400'
                }`}
              >
                {bifocalEnabled ? 'SPLIT' : 'SINGLE'}
              </button>
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <label htmlFor="stereo-shift" className="text-slate-400">
                  Lüscher Chromostereopsis
                </label>
                <span className="font-mono tabular-nums text-slate-200">
                  {Math.round(chromostereopsis * 100)}%
                </span>
              </div>
              <input
                id="stereo-shift"
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={chromostereopsis}
                onChange={(e) => setChromostereopsis(Number(e.target.value))}
                className="w-full instrument-slider"
              />
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <label htmlFor="seethrough-alpha" className="text-slate-400">
                  Holo-Z Facet Opacity
                </label>
                <span className="font-mono tabular-nums text-slate-200">
                  {Math.round(seeThroughAlpha * 100)}%
                </span>
              </div>
              <input
                id="seethrough-alpha"
                type="range"
                min={0}
                max={0.32}
                step={0.01}
                value={seeThroughAlpha}
                onChange={(e) => setSeeThroughAlpha(Number(e.target.value))}
                className="w-full instrument-slider"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-xs text-slate-400">Lab Reference Plate</span>
                <button
                  type="button"
                  onClick={() => setShowLabBackdrop((v) => !v)}
                  className={`px-2.5 py-1 text-xs font-mono rounded border transition-colors cursor-pointer ${
                    showLabBackdrop
                      ? 'border-cyan-500/70 bg-cyan-950/50 text-cyan-200'
                      : 'border-slate-700 bg-[#111827] text-slate-400'
                  }`}
                >
                  {showLabBackdrop ? 'VISIBLE' : 'HIDDEN'}
                </button>
              </div>
              {showLabBackdrop && (
                <input
                  aria-label="Lab reference plate opacity"
                  type="range"
                  min={0.06}
                  max={0.45}
                  step={0.01}
                  value={labBackdropOpacity}
                  onChange={(e) => setLabBackdropOpacity(Number(e.target.value))}
                  className="w-full instrument-slider"
                />
              )}
            </div>
          </section>
        </div>
      </aside>

      {/* Main Optical Viewport + Bottom Telemetry Strip */}
      <div className="flex-1 flex flex-col min-w-0 min-h-0">
        {/* Interactive Canvas Stage */}
        <div className="relative flex-1 min-h-[360px] w-full overflow-hidden">
          <canvas
            ref={canvasRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            className={`block w-full h-full touch-none ${
              hoveringTerminal ? 'cursor-pointer' : 'cursor-crosshair'
            }`}
          />

          {/* Top-Left Semantic DOM Overlay */}
          <div className="pointer-events-none absolute top-4 left-4 right-4 flex items-start justify-between gap-4 z-10">
            <div className="bg-[#07090E]/75 backdrop-blur-sm border border-slate-800/90 rounded px-3.5 py-2.5 max-w-lg">
              <h1 className="font-display text-base sm:text-lg font-semibold tracking-tight text-slate-50 leading-tight">
                Bifocal Rubik&apos;s Refractal Engine
              </h1>
              <p className="text-xs text-slate-400 mt-1">
                Drag to orbit · Move cursor for Franklin bifocal parallax · Click sphere nodes to bridge supercurrent
              </p>
            </div>

            {/* Viewport Camera Controls */}
            <div className="pointer-events-auto flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setAutoOrbit((v) => !v)}
                aria-label={autoOrbit ? 'Pause auto-orbit' : 'Start auto-orbit'}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded border border-slate-800 bg-[#0B0F17]/85 text-slate-200 hover:border-cyan-500/70 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {autoOrbit ? (
                  <Pause className="w-3.5 h-3.5" />
                ) : (
                  <Play className="w-3.5 h-3.5" />
                )}
                <span>{autoOrbit ? 'Pause Orbit' : 'Auto Orbit'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  cameraRef.current.yaw = 0.68;
                  cameraRef.current.pitch = 0.42;
                }}
                aria-label="Reset camera angle"
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded border border-slate-800 bg-[#0B0F17]/85 text-slate-200 hover:border-cyan-500/70 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Center</span>
              </button>
            </div>
          </div>

          {/* Bottom Spec Readout Strip Inside Viewport */}
          <div className="pointer-events-none absolute bottom-3 left-4 right-4 flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-slate-400 z-10">
            <div className="bg-[#07090E]/80 border border-slate-800/80 rounded px-3 py-1.5 flex flex-wrap items-center gap-x-3 gap-y-1">
              <span>
                MATRIX: <strong className="text-slate-100">26x [16x16] SYSTOLIC</strong>
              </span>
              <span aria-hidden="true">·</span>
              <span>
                REFRACTAL:{' '}
                <strong
                  className={
                    shatterActive ? 'text-rose-400' : 'text-cyan-300'
                  }
                >
                  {refractalStatus}
                </strong>
              </span>
              <span aria-hidden="true">·</span>
              <span>
                BRIDGE:{' '}
                <strong className="text-slate-100">{telemetry.bridgeSummary}</strong>
              </span>
            </div>

            <div className="bg-[#07090E]/80 border border-slate-800/80 rounded px-2.5 py-1.5 tabular-nums text-slate-300">
              {telemetry.bifocalDiopter}
            </div>
          </div>
        </div>

        {/* Bottom Time-Series Oscilloscope & Measured Compute Tray */}
        <div className="shrink-0 border-t border-slate-800 bg-[#0B0F17] px-4 py-3">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
            {/* Live Acoustic / Systolic Oscilloscope */}
            <div className="md:col-span-4 flex items-center gap-3">
              <div className="w-36 sm:w-44 h-12 rounded border border-slate-800 bg-[#07090E] overflow-hidden shrink-0">
                <canvas
                  ref={waveCanvasRef}
                  width={176}
                  height={48}
                  className="w-full h-full block"
                />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-medium text-slate-200 truncate">
                  {currentKernelMeta.name}
                </div>
                <div className="text-[11px] font-mono text-cyan-300/90 truncate mt-0.5">
                  {currentKernelMeta.formula}
                </div>
              </div>
            </div>

            {/* Measured Empirical Performance & Occlusion Metrics */}
            <div className="md:col-span-6 grid grid-cols-4 gap-3 border-t md:border-t-0 md:border-l border-slate-800 pt-2.5 md:pt-0 md:pl-4">
              <div>
                <div className="text-[11px] text-slate-400">Frame / Budget</div>
                <div className="text-sm font-mono font-semibold tabular-nums text-slate-100">
                  {telemetry.frameMs.toFixed(1)}
                  <span className="text-[11px] font-normal text-slate-400">
                    /{telemetry.tickBudgetMs}ms
                  </span>
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-400">Occluded</div>
                <div className="text-sm font-mono font-semibold tabular-nums text-cyan-300">
                  {telemetry.occludedPct.toFixed(0)}%
                  <span className="text-[11px] font-normal text-slate-400">
                    {' '}({telemetry.occludedFaces})
                  </span>
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-400">Slack Expand</div>
                <div className="text-sm font-mono font-semibold tabular-nums text-indigo-300 truncate">
                  {telemetry.expansionTier.split(' · ')[0]}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-400">Active Cells</div>
                <div className="text-sm font-mono font-semibold tabular-nums text-slate-100">
                  {telemetry.activeCells.toLocaleString()}
                </div>
              </div>
            </div>

            {/* Quick Single-File Export Action */}
            <div className="md:col-span-2 flex md:justify-end">
              <button
                type="button"
                onClick={onExportHtml}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded border border-slate-700 bg-[#111827] text-slate-100 hover:border-cyan-500 hover:text-cyan-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Single-File HTML5</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
