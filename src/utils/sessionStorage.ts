import { PixelPopperConfig } from '../types';
import { DEFAULT_CONFIG } from './presets';

const SESSION_STORAGE_KEY = 'pixel_popper_saved_session_v1';

/**
 * Saves current app configuration to localStorage.
 */
export function saveSession(config: PixelPopperConfig): void {
  try {
    const serialized = JSON.stringify(config);
    localStorage.setItem(SESSION_STORAGE_KEY, serialized);
  } catch (err) {
    console.warn('Failed to save session to localStorage:', err);
  }
}

/**
 * Loads saved session from localStorage, safely merging with DEFAULT_CONFIG.
 */
export function loadSavedSession(): PixelPopperConfig | null {
  try {
    const raw = localStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object') {
      // Merge with DEFAULT_CONFIG to ensure new properties exist
      return {
        ...DEFAULT_CONFIG,
        ...parsed,
        // Ensure interactive bomb state is reset on reload for clean interaction
        interactiveBombExploded: false
      };
    }
  } catch (err) {
    console.warn('Failed to parse saved session from localStorage:', err);
  }
  return null;
}

/**
 * Clears saved session from localStorage.
 */
export function clearSavedSession(): void {
  try {
    localStorage.removeItem(SESSION_STORAGE_KEY);
  } catch (err) {
    console.warn('Failed to clear saved session:', err);
  }
}
