// Settings form generated from a schema.
import { $, registerScreen, toast } from './dom.js';
import { saveSettings } from '../store/settings.js';
import { BALL_PROFILES } from '../config.js';
import { state, refreshStored } from '../state.js';
import { stopDevices } from '../devices.js';

const FIELDS = [
  { key: 'ball', label: 'Ball', type: 'select', options: Object.entries(BALL_PROFILES).map(([v, d]) => [v, d.label]),
    hint: 'A leather ball nicks with a higher, shorter crack than a tennis ball.' },
  { key: 'sensitivity', label: 'Sensitivity', type: 'range', min: 0, max: 1, step: 0.05,
    hint: 'Right = catch fainter nicks (more false edges in noisy places).' },
  { key: 'highpassHz', label: 'Ignore sound below (Hz)', type: 'number', min: 500, max: 4000, step: 100,
    hint: 'Voices, appeals, traffic and wind live below ~1.5 kHz. Raise it on a very noisy ground.' },
  { key: 'windowMs', label: 'Listen ± this many ms around the ball at the bat', type: 'number', min: 30, max: 400, step: 10 },
  { key: 'useVideo', label: 'Use the camera to time the ball', type: 'checkbox',
    hint: 'Strongly recommended: only sounds at the moment the ball passes the bat count.' },
  { key: 'autoCheck', label: 'Check every ball automatically', type: 'checkbox',
    hint: 'Needs video and a bat zone. A badge shows the last ball; tap it after an appeal.' },
  { key: 'syncOffsetMs', label: 'Video lag behind sound (ms)', type: 'number', min: -300, max: 500, step: 5, hint: 'Measured by Setup → Clap sync.' },
  { key: 'noiseGate', label: 'Subtract recorded background noise', type: 'checkbox' },
  { key: 'bufferSeconds', label: 'Seconds kept in memory', type: 'number', min: 3, max: 10, step: 1 },
  { key: 'announce', label: 'Say the decision out loud', type: 'checkbox' },
];

function build() {
  const form = $('#settings-form');
  form.textContent = '';
  const s = state.settings;
  for (const f of FIELDS) {
    const wrap = document.createElement('div');
    wrap.className = `field${f.type === 'checkbox' ? ' check' : ''}`;
    const id = `set-${f.key}`;
    const label = document.createElement('label');
    label.htmlFor = id; label.textContent = f.label;
    let input;
    if (f.type === 'select') {
      input = document.createElement('select');
      for (const [v, text] of f.options) input.append(new Option(text, v, false, s[f.key] === v));
    } else {
      input = document.createElement('input');
      input.type = f.type;
      if (f.type === 'checkbox') input.checked = !!s[f.key];
      else Object.assign(input, { min: f.min, max: f.max, step: f.step, value: s[f.key] });
    }
    input.id = id;
    if (f.type === 'checkbox') wrap.append(input, label); else wrap.append(label, input);
    if (f.hint) { const h = document.createElement('div'); h.className = 'hint'; h.textContent = f.hint; wrap.append(h); }
    form.append(wrap);
  }
  const row = document.createElement('div');
  row.className = 'row';
  const save = document.createElement('button'); save.type = 'submit'; save.className = 'pill primary'; save.textContent = 'Save';
  const reset = document.createElement('button'); reset.type = 'button'; reset.className = 'pill'; reset.textContent = 'Reset to defaults';
  reset.addEventListener('click', () => { saveSettings({}); refreshStored(); build(); toast('Defaults restored'); });
  row.append(save, reset);
  form.append(row);
}

export function initSettings() {
  $('#settings-form').addEventListener('submit', async e => {
    e.preventDefault();
    const prev = state.settings, next = { ...prev };
    for (const f of FIELDS) {
      const el = $(`#set-${f.key}`);
      if (f.type === 'checkbox') next[f.key] = el.checked;
      else if (f.type === 'select') next[f.key] = el.value;
      else { const v = parseFloat(el.value); if (Number.isFinite(v)) next[f.key] = v; }
    }
    saveSettings(next); refreshStored();
    // device-level changes need a restart of mic/camera
    if (prev.useVideo !== next.useVideo || prev.bufferSeconds !== next.bufferSeconds) await stopDevices();
    toast('Saved');
  });
  registerScreen('settings', { enter: build });
}
