import { DepthGradientPalette } from '../types';

// Helper to interpolate between color stops: [t, r, g, b] where t is 0..1, r,g,b in 0..1
type ColorStop = [number, number, number, number];

const GRADIENT_STOPS: Record<DepthGradientPalette, ColorStop[]> = {
  turbo: [
    [0.0, 0.188, 0.078, 0.498],
    [0.15, 0.122, 0.380, 0.882],
    [0.35, 0.106, 0.733, 0.608],
    [0.55, 0.627, 0.902, 0.157],
    [0.75, 0.980, 0.588, 0.039],
    [0.9, 0.863, 0.235, 0.039],
    [1.0, 0.478, 0.016, 0.016]
  ],
  viridis: [
    [0.0, 0.267, 0.004, 0.329],
    [0.25, 0.282, 0.255, 0.518],
    [0.5, 0.129, 0.569, 0.549],
    [0.75, 0.427, 0.796, 0.345],
    [1.0, 0.992, 0.906, 0.145]
  ],
  magma: [
    [0.0, 0.001, 0.001, 0.015],
    [0.2, 0.200, 0.078, 0.341],
    [0.45, 0.545, 0.141, 0.486],
    [0.7, 0.898, 0.306, 0.380],
    [0.88, 0.988, 0.655, 0.475],
    [1.0, 0.988, 0.996, 0.749]
  ],
  thermal: [
    [0.0, 0.02, 0.04, 0.20],
    [0.25, 0.05, 0.45, 0.80],
    [0.5, 0.10, 0.85, 0.75],
    [0.7, 0.95, 0.85, 0.10],
    [0.85, 0.95, 0.40, 0.05],
    [1.0, 1.0, 1.0, 0.95]
  ],
  cyber: [
    [0.0, 0.05, 0.02, 0.25],
    [0.25, 0.25, 0.05, 0.65],
    [0.5, 0.05, 0.85, 0.95],
    [0.75, 0.85, 0.15, 0.85],
    [1.0, 1.0, 0.95, 0.2]
  ],
  sunset: [
    [0.0, 0.08, 0.05, 0.25],
    [0.3, 0.45, 0.08, 0.45],
    [0.6, 0.92, 0.25, 0.25],
    [0.85, 0.98, 0.65, 0.15],
    [1.0, 1.0, 0.95, 0.65]
  ],
  ocean: [
    [0.0, 0.01, 0.04, 0.15],
    [0.3, 0.05, 0.25, 0.55],
    [0.6, 0.10, 0.65, 0.75],
    [0.85, 0.35, 0.88, 0.82],
    [1.0, 0.92, 0.98, 1.0]
  ],
  neon: [
    [0.0, 0.05, 0.05, 0.10],
    [0.25, 0.10, 0.95, 0.35],
    [0.55, 0.95, 0.10, 0.85],
    [0.8, 0.10, 0.85, 0.95],
    [1.0, 0.95, 0.95, 0.25]
  ]
};

export function getDepthGradientRgb(
  t: number,
  palette: DepthGradientPalette = 'turbo'
): [number, number, number] {
  // Clamp t between 0 and 1
  const clamped = Math.max(0, Math.min(1, t));
  const stops = GRADIENT_STOPS[palette] || GRADIENT_STOPS.turbo;

  if (clamped <= stops[0][0]) {
    return [stops[0][1], stops[0][2], stops[0][3]];
  }
  if (clamped >= stops[stops.length - 1][0]) {
    const last = stops[stops.length - 1];
    return [last[1], last[2], last[3]];
  }

  for (let i = 0; i < stops.length - 1; i++) {
    const s0 = stops[i];
    const s1 = stops[i + 1];
    if (clamped >= s0[0] && clamped <= s1[0]) {
      const span = s1[0] - s0[0];
      const factor = span > 0 ? (clamped - s0[0]) / span : 0;
      return [
        s0[1] + (s1[1] - s0[1]) * factor,
        s0[2] + (s1[2] - s0[2]) * factor,
        s0[3] + (s1[3] - s0[3]) * factor
      ];
    }
  }

  return [0.5, 0.5, 0.5];
}

export interface DepthGradientMeta {
  id: DepthGradientPalette;
  name: string;
  previewCss: string;
}

export const DEPTH_GRADIENT_PALETTES: DepthGradientMeta[] = [
  {
    id: 'turbo',
    name: 'Turbo (Spectral Rainbow)',
    previewCss: 'linear-gradient(to right, #30147f, #1f61e1, #1bbbaa, #a0e628, #f8960a, #dc3c0a, #7a0404)'
  },
  {
    id: 'viridis',
    name: 'Viridis (Scientific Perceptual)',
    previewCss: 'linear-gradient(to right, #440154, #484184, #21918c, #6dcb58, #fde725)'
  },
  {
    id: 'magma',
    name: 'Magma (Hot Volcanic)',
    previewCss: 'linear-gradient(to right, #000004, #331457, #8b247c, #e54e61, #fca779, #fcfdbf)'
  },
  {
    id: 'thermal',
    name: 'Thermal (Heatmap FLIR)',
    previewCss: 'linear-gradient(to right, #050a33, #0d73cc, #1ad9bf, #f2d91a, #f2660d, #ffffff)'
  },
  {
    id: 'cyber',
    name: 'Cyberpunk (Synth Neon)',
    previewCss: 'linear-gradient(to right, #0d0540, #400da6, #0dd9f2, #d926d9, #fff233)'
  },
  {
    id: 'sunset',
    name: 'Sunset (Golden Hour)',
    previewCss: 'linear-gradient(to right, #140d40, #731473, #eb4040, #faa626, #fff2a6)'
  },
  {
    id: 'ocean',
    name: 'Abyssal Ocean (Deep Marine)',
    previewCss: 'linear-gradient(to right, #030a26, #0d408c, #1aa6bf, #59e0d1, #ebfaff)'
  },
  {
    id: 'neon',
    name: 'Electric Neon (Acid Rave)',
    previewCss: 'linear-gradient(to right, #0d0d1a, #1af259, #f21ad9, #1ad9f2, #f2f240)'
  }
];
