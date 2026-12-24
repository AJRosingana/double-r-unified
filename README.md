# Double R Rendery-Rastery & Acoustics Suite

**Double R Double Diamond Avionics & Aeronautics — South Reno, NV**

A modular, low-compute optical rendering and Web Audio acoustic DSP toolkit structured into **three cleanly decoupled zero-dependency libraries** ready for standalone use or full integration.

---

## Repository Architecture (3-Library Split)

```text
libs/
├── double-r-visuals/          # Standalone visual & optical compute library (0 external deps)
│   ├── index.ts               # Public API exports
│   ├── rubiksMath.ts          # 26×[16×16] systolic lattice, 15 mK Cryo-Puck, Tesla bridge solver
│   └── refractalRenderer.ts   # Franklin bifocal lens, Lüscher chromostereopsis, 16×12 dynamic occlusion,
│                              # predictive render-down & deadline-checked Tier 2 slack-tick vector expander
│
├── double-r-acoustics/        # Standalone Web Audio DSP & environment library (0 external deps)
│   ├── index.ts               # Public API exports
│   ├── environmentLedger.ts   # Dynamic Acoustic Environment Ledger (Joker Porpoise, Anechoic, Pacific C, Spatial Throw)
│   ├── intelligentMixer.ts    # 3-Bus auto-leveled Web Audio mixer (Main, Spatial Throw, Siloed Watermark) + FFT
│   └── watermarkCodec.ts      # 24-bit deterministic FSK state watermark encoder/decoder with CRC-5 verification
│
└── double-r-integrated/       # Thin integration bridge coupling Visuals + Acoustics
    ├── index.ts               # Zero-allocation per-frame FFT-to-systolic & state-watermark sync
    └── standaloneExport.ts    # Generates a self-contained <16 KB single-file HTML5 offline prototype
```

---

## Key Capabilities

- **Dynamic Occlusion & Predictive Render-Down (`double-r-visuals`):**
  - Front-to-back `16×12` coarse tile layer stamping culls hidden faces before draw calls.
  - Occluded cubies automatically skip `16×16` systolic math on off-ticks.
  - Small or steep grazing facets collapse into single closed-form analytical phase lines.
- **Slack-Tick Vector Equation Expansion (`double-r-visuals`):**
  - Measures actual frame time against a configurable millisecond deadline (`2–16 ms`) and spends only unallocated cycles expanding Tier 2A dipole magnetic field curves, Tier 2B secondary Tesla arc branches, and Tier 2C kernel-matched 3D isolines.
- **Cryogenic Superstate Puck & Spherical Tesla Coil (`double-r-visuals`):**
  - 12 clickable spherical contact terminals (`T01`–`T12`) deterministically route supercurrent through the central `15 mK` puck and Rubik's cubie waveguides.
- **Intelligent 3-Bus Mixer & Environment Ledger (`double-r-acoustics`):**
  - **Main Audible Bus** with dynamics compression, **Spatial Throw Bus** (Haas delay, azimuth pan, room damping), and an isolated **Siloed Sub-Channel Watermark Bus** transmitting 24-bit CRC-5 verified FSK state beacons (`18.45 / 19.15 kHz` ultrasonic silo or `2.42 / 2.86 kHz` audible monitor).
  - **Joker Sonography (Porpoise Array)** click-train/formant ping generator and optional opt-in live microphone FFT feed.

---

## Local Development

```bash
npm install
npm run dev
npm run build
```

## Importing Individual Libraries

```ts
// Visuals only (no audio APIs touched)
import { createEngineState, renderRefractalScene } from './libs/double-r-visuals';

// Acoustics only (no canvas/DOM rendering required)
import { DoubleRAcousticMixer, DEFAULT_ACOUSTIC_LEDGER, encodeStateWatermark } from './libs/double-r-acoustics';

// Integrated runtime
import { syncAcousticsWithVisuals, downloadStandaloneHtml } from './libs/double-r-integrated';
```


## License & Terms

Legal rights in this repository are governed by [LICENSE](./LICENSE). The author's ethos and commercial-licensing philosophy are in [TERMS_OF_SERVICE.md](./TERMS_OF_SERVICE.md). If the two differ, `LICENSE` controls.

By using, cloning, or referencing this repository, you agree to [LICENSE](./LICENSE) and [TERMS_OF_SERVICE.md](./TERMS_OF_SERVICE.md).
