import { ColorPalette } from '../types';

export function rgbToHsv(r: number, g: number, b: number): [number, number, number] {
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;
  let h = 0;
  const s = max === 0 ? 0 : d / max;
  const v = max;

  if (max !== min) {
    switch (max) {
      case r:
        h = (g - b) / d + (g < b ? 6 : 0);
        break;
      case g:
        h = (b - r) / d + 2;
        break;
      case b:
        h = (r - g) / d + 4;
        break;
    }
    h /= 6;
  }

  return [h, s, v];
}

export function hsvToRgb(h: number, s: number, v: number): [number, number, number] {
  let r = 0, g = 0, b = 0;
  const i = Math.floor(h * 6);
  const f = h * 6 - i;
  const p = v * (1 - s);
  const q = v * (1 - f * s);
  const t = v * (1 - (1 - f) * s);

  switch (i % 6) {
    case 0: r = v; g = t; b = p; break;
    case 1: r = q; g = v; b = p; break;
    case 2: r = p; g = v; b = t; break;
    case 3: r = p; g = q; b = v; break;
    case 4: r = t; g = p; b = v; break;
    case 5: r = v; g = p; b = q; break;
  }

  return [r, g, b];
}

// Sample gradient color palette maps based on normalized lightness value (0 to 1)
export function getPaletteColor(palette: ColorPalette, lightness: number, origR: number, origG: number, origB: number): [number, number, number] {
  const t = Math.max(0, Math.min(1, lightness));

  switch (palette) {
    case 'cyberpunk': {
      // Deep purple -> Electric cyan -> Neon pink -> Bright yellow
      if (t < 0.33) {
        const u = t / 0.33;
        return [0.1 + 0.1 * u, 0.02 + 0.9 * u, 0.4 + 0.6 * u];
      } else if (t < 0.66) {
        const u = (t - 0.33) / 0.33;
        return [0.2 + 0.8 * u, 0.92 - 0.7 * u, 1.0 - 0.2 * u];
      } else {
        const u = (t - 0.66) / 0.34;
        return [1.0, 0.22 + 0.75 * u, 0.8 - 0.6 * u];
      }
    }
    case 'synthwave': {
      // Midnight violet -> Sunset orange -> Neon magenta -> Hot pink
      const r = Math.sin(t * Math.PI) * 0.9 + 0.1;
      const g = Math.pow(t, 2) * 0.5;
      const b = Math.cos(t * Math.PI * 0.5) * 0.8 + 0.2;
      return [r, g, b];
    }
    case 'emerald_matrix': {
      // Dark slate -> Neon Matrix Green -> Phosphor White
      if (t < 0.7) {
        return [0.0, t * 1.3, t * 0.2];
      } else {
        const u = (t - 0.7) / 0.3;
        return [u * 0.8, 1.0, u * 0.9];
      }
    }
    case 'liquid_gold': {
      // Deep obsidian -> Bronze -> Radiant 24k Gold -> Specular Cream
      const r = Math.min(1.0, 0.15 + t * 0.95);
      const g = Math.min(1.0, 0.08 + Math.pow(t, 1.2) * 0.82);
      const b = Math.min(1.0, 0.02 + Math.pow(t, 2.5) * 0.65);
      return [r, g, b];
    }
    case 'thermal': {
      // Blue -> Cyan -> Green -> Yellow -> Red -> White
      const r = Math.max(0, Math.min(1, (t - 0.4) * 3));
      const g = Math.max(0, Math.min(1, 1 - Math.abs(t - 0.5) * 3));
      const b = Math.max(0, Math.min(1, 1 - t * 2.5));
      return [r, g, b];
    }
    case 'vaporwave': {
      // Pastel sky blue -> Lilac -> Bubblegum peach
      return [
        0.55 + 0.45 * Math.sin(t * Math.PI),
        0.45 + 0.45 * Math.cos(t * Math.PI * 0.5),
        0.85 + 0.15 * Math.sin(t * 3.14 + 1.5)
      ];
    }
    case 'sunset': {
      // Violet dusk -> Crimson -> Gold -> Amber
      const r = Math.min(1.0, 0.3 + t * 0.85);
      const g = Math.min(1.0, 0.1 + Math.pow(t, 2) * 0.7);
      const b = Math.min(1.0, 0.4 - t * 0.3);
      return [r, g, b];
    }
    case 'monochrome': {
      return [t, t, t];
    }
    case 'original':
    default: {
      return [origR, origG, origB];
    }
  }
}
