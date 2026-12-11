// Shared app state.
import { loadSettings } from './store/settings.js';
import { loadBatZone, loadNoiseProfile, loadTaught, templatesFrom } from './store/setup.js';

export const state = {
  settings: loadSettings(),
  batZone: loadBatZone(),
  noiseProfile: loadNoiseProfile(),
  taught: loadTaught(),
  templates: null,
  // live devices
  mic: null, camera: null, clock: null,
  // the decision being shown
  check: null, // { result, audio, frames, demo, scene }
};
state.templates = templatesFrom(state.taught);

export function refreshStored() {
  state.settings = loadSettings();
  state.batZone = loadBatZone();
  state.noiseProfile = loadNoiseProfile();
  state.taught = loadTaught();
  state.templates = templatesFrom(state.taught);
}
