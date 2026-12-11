// Entry point: wire screens, home status, demo button, service worker.
import { $, go, wireNavigation, registerScreen, currentScreen } from './ui/dom.js';
import { initLive } from './ui/live.js';
import { initResult } from './ui/result.js';
import { initSetup } from './ui/setup.js';
import { initDemo } from './ui/demo.js';
import { initHistory } from './ui/history.js';
import { initSettings } from './ui/settings.js';
import { initHelp } from './ui/help.js';
import { stopDevices } from './devices.js';
import { state, refreshStored } from './state.js';
import { BALL_PROFILES } from './config.js';

function homeStatus() {
  refreshStored();
  const s = state.settings;
  const line = (ok, text) => `<div class="${ok ? 'ok' : 'warn'}">${ok ? '✓' : '•'} ${text}</div>`;
  $('#home-status').innerHTML = [
    line(true, `Ball: ${BALL_PROFILES[s.ball]?.label ?? s.ball}`),
    s.useVideo
      ? line(!!state.batZone, state.batZone ? 'Bat zone set' : 'No bat zone yet — Setup → Bat zone')
      : line(false, 'Video timing off (audio only)'),
    s.useVideo ? line(s.syncOffsetMs !== 0, s.syncOffsetMs ? `Video lag ${s.syncOffsetMs} ms` : 'Clap sync not done') : '',
    line(!!state.noiseProfile, state.noiseProfile ? 'Background noise profile saved' : 'No background noise profile'),
    line(!!state.templates, state.templates ? `Bat taught (${state.taught.edge.length} nicks)` : 'Bat not taught (optional)'),
    window.isSecureContext ? '' : line(false, 'Not https: the mic and camera will not work. See README.'),
  ].join('');
}

function init() {
  wireNavigation();
  initLive(); initResult(); initSetup(); initDemo(); initHistory(); initSettings(); initHelp();
  registerScreen('home', { enter: homeStatus });
  registerScreen('processing', {});
  $('#go-demo').addEventListener('click', () => go('demo'));
  // release the mic when the app is hidden (phone in pocket), re-acquire on Start
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stopDevices();
    else if (['live', 'setup'].includes(currentScreen())) go(currentScreen()); // re-open mic/camera
  });
  homeStatus();
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
}

init();
