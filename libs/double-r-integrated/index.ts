// Double R Integrated — Bridges double-r-visuals + double-r-acoustics
// Synchronizes live FFT spectrum bands, Joker Sonography & Environment Ledger profiles,
// and siloed 24-bit FSK state watermarks with the 26x[16x16] systolic lattice & Tesla core.

import {
  getEngineStateSignature,
  RubiksEngineState,
} from '../double-r-visuals';
import {
  AcousticSpectrumSnapshot,
  DoubleRAcousticMixer,
} from '../double-r-acoustics';

export * from '../double-r-visuals';
export * from '../double-r-acoustics';
export * from './standaloneExport';

export interface IntegratedSyncResult {
  spectrum: AcousticSpectrumSnapshot;
  watermarkHex: string;
}

// Per-frame zero-allocation coupling bridge:
// 1. Samples real FFT spectrum from DoubleRAcousticMixer and injects into visual systolic state
// 2. Encodes current deterministic cube/Tesla-terminal state into the siloed watermark carrier
export function syncAcousticsWithVisuals(
  visualState: RubiksEngineState,
  mixer: DoubleRAcousticMixer
): IntegratedSyncResult {
  const spectrum = mixer.sampleSpectrum();

  visualState.acousticInput.rmsEnergy = spectrum.rmsEnergy;
  visualState.acousticInput.lowBand = spectrum.lowBand;
  visualState.acousticInput.midBand = spectrum.midBand;
  visualState.acousticInput.highBand = spectrum.highBand;
  visualState.acousticInput.watermarkCarrier = spectrum.watermarkCarrier;

  const sig = getEngineStateSignature(visualState);
  const frame = mixer.updateMachineState({
    terminalMask: sig.terminalMask,
    moveCount: sig.moveCount,
    kernelCode: sig.kernelCode,
  });

  return {
    spectrum,
    watermarkHex: frame.hex,
  };
}
