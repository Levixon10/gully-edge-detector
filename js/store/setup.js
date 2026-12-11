// What the setup screens learn: bat zone, noise profile, taught templates.
import { load, save, drop } from './storage.js';
import { learnClass } from '../classify/templates.js';

export const loadBatZone = () => load('batZone', null);
export const saveBatZone = z => save('batZone', z);

export const loadNoiseProfile = () => load('noiseProfile', null);
export const saveNoiseProfile = p => save('noiseProfile', { ...p, at: Date.now() });

/** Raw taught samples per class; models are rebuilt from them on load. */
export const loadTaught = () => load('taught', { edge: [], pad: [], thud: [] });
export const saveTaught = t => save('taught', t);
export const clearTaught = () => drop('taught');

export function templatesFrom(taught) {
  const t = {};
  for (const k of ['edge', 'pad', 'thud']) if (taught[k]?.length >= 3) t[k] = learnClass(taught[k]);
  return t.edge ? t : null;
}
export const clearNoiseProfile = () => drop('noiseProfile');
