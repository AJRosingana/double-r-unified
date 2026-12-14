// Dynamic Acoustic Environment Ledger
// Catalogs physical & synthetic acoustic room signatures, reflection models,
// and spatial throw profiles for Double R Acoustics.

export interface AcousticEnvironmentProfile {
  id: string;
  name: string;
  category: 'Chamber' | 'Sonography' | 'Hydrophone' | 'Spatial Throw' | 'Cryo-Resonance';
  rt60Sec: number; // Reverberation decay estimate
  reflectionDelayMs: number; // Primary early reflection delay (12..260 ms)
  reflectionFeedback: number; // 0..0.72
  dampingCutoffHz: number; // Wall/medium absorption low-pass filter
  azimuthDeg: number; // -90 (Left) .. 0 (Center) .. +90 (Right) spatial throw angle
  haasOffsetMs: number; // Interaural Haas throw offset (0..28 ms)
  porpoiseClickRateHz: number; // Click-train / harmonic modulation rate
  mappedVisualKernel: 'tesla' | 'refractal' | 'anechoic' | 'joker' | 'pacific' | 'roadrunner';
  notes: string;
}

export const DEFAULT_ACOUSTIC_LEDGER: AcousticEnvironmentProfile[] = [
  {
    id: 'joker-porpoise',
    name: 'Joker Sonography · Porpoise Array',
    category: 'Sonography',
    rt60Sec: 0.42,
    reflectionDelayMs: 46,
    reflectionFeedback: 0.34,
    dampingCutoffHz: 5400,
    azimuthDeg: -18,
    haasOffsetMs: 11,
    porpoiseClickRateHz: 24,
    mappedVisualKernel: 'joker',
    notes:
      'Modulated click-train and dual-formant burst packets inspired by cetacean echolocation and dynamic acoustic sonography.',
  },
  {
    id: 'anechoic-bay',
    name: 'South Reno Anechoic Bay',
    category: 'Chamber',
    rt60Sec: 0.04,
    reflectionDelayMs: 12,
    reflectionFeedback: 0.05,
    dampingCutoffHz: 14000,
    azimuthDeg: 0,
    haasOffsetMs: 0,
    porpoiseClickRateHz: 12,
    mappedVisualKernel: 'anechoic',
    notes:
      'Near-zero wall reflection wedge-foam test enclosure for clean standing-wave and probe calibration.',
  },
  {
    id: 'spatial-throw',
    name: 'Spatial Acoustic Throw Stage',
    category: 'Spatial Throw',
    rt60Sec: 0.68,
    reflectionDelayMs: 84,
    reflectionFeedback: 0.44,
    dampingCutoffHz: 3600,
    azimuthDeg: 58,
    haasOffsetMs: 22,
    porpoiseClickRateHz: 16,
    mappedVisualKernel: 'roadrunner',
    notes:
      'Haas-effect interaural offset and asymmetric wall bounce designed to localize perceived sound sources away from the emitter.',
  },
  {
    id: 'pacific-hydrophone',
    name: 'Pacific C Deep Hydrophone Trench',
    category: 'Hydrophone',
    rt60Sec: 1.85,
    reflectionDelayMs: 195,
    reflectionFeedback: 0.62,
    dampingCutoffHz: 960,
    azimuthDeg: -42,
    haasOffsetMs: 16,
    porpoiseClickRateHz: 6,
    mappedVisualKernel: 'pacific',
    notes:
      'High-absorption underwater SOFAR sound channel with slow low-frequency bathymetric echoes.',
  },
  {
    id: 'cryo-tesla-cavity',
    name: '15 mK Cryo-Tesla Resonance Cavity',
    category: 'Cryo-Resonance',
    rt60Sec: 0.92,
    reflectionDelayMs: 28,
    reflectionFeedback: 0.56,
    dampingCutoffHz: 8200,
    azimuthDeg: 0,
    haasOffsetMs: 4,
    porpoiseClickRateHz: 36,
    mappedVisualKernel: 'tesla',
    notes:
      'Tight metallic spherical cavity tuned to reinforce superstate bridge harmonics and contact-modulation transients.',
  },
];
