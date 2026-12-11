import { DEFAULT_SETTINGS } from '../config.js';
import { load, save } from './storage.js';

export const loadSettings = () => ({ ...DEFAULT_SETTINGS, ...load('settings', {}) });
export const saveSettings = s => save('settings', s);
