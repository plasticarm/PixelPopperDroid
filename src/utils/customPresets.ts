import { PixelPopperConfig } from '../types';

export interface CustomPreset {
  id: string;
  name: string;
  timestamp: number;
  thumbnail: string; // base64 preview image
  config: Partial<PixelPopperConfig>;
}

const STORAGE_KEY = 'pixel_popper_3d_custom_presets_v1';

export function loadCustomPresets(): CustomPreset[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch (err) {
    console.error('Failed to load custom presets from storage:', err);
    return [];
  }
}

export function saveCustomPreset(
  name: string,
  config: PixelPopperConfig,
  thumbnail: string
): CustomPreset {
  const current = loadCustomPresets();
  const newPreset: CustomPreset = {
    id: `custom_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
    name: name.trim() || `Custom Preset ${current.length + 1}`,
    timestamp: Date.now(),
    thumbnail,
    config: { ...config }
  };

  const updated = [newPreset, ...current];
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
  } catch (err) {
    console.warn('Storage quota limit reached, pruning oldest custom presets', err);
    if (updated.length > 5) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(updated.slice(0, 5)));
    }
  }
  return newPreset;
}

export function deleteCustomPreset(id: string): boolean {
  try {
    const current = loadCustomPresets();
    const filtered = current.filter((p) => p.id !== id);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(filtered));
    return true;
  } catch (err) {
    console.error('Failed to delete custom preset:', err);
    return false;
  }
}
