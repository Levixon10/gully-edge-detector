// History of decisions with tiny snicko thumbnails.
import { $, registerScreen, toast } from './dom.js';
import { loadHistory, clearHistory } from '../store/history.js';

function thumb(env) {
  const c = document.createElement('canvas');
  c.width = 120; c.height = 36;
  const ctx = c.getContext('2d');
  const peak = Math.max(1e-4, ...env);
  ctx.fillStyle = '#7dd3fc';
  env.forEach((v, i) => { const hh = (v / peak) * 16; ctx.fillRect(i, 18 - hh, 1, Math.max(1, 2 * hh)); });
  return c;
}

function render() {
  const list = $('#hist-list');
  list.textContent = '';
  const h = loadHistory();
  if (!h.length) { list.textContent = 'No decisions yet.'; return; }
  for (const e of h) {
    const row = document.createElement('div');
    row.className = 'card hist';
    const v = document.createElement('span');
    v.className = `v ${e.verdict === 'EDGE' ? 'edge' : 'noedge'}`;
    v.textContent = `${e.verdict} ${Math.round(e.confidence * 100)}%`;
    const info = document.createElement('span');
    info.className = 'muted small';
    info.textContent = `${new Date(e.at).toLocaleString()} · ${e.timing}${e.demo ? ` · demo: ${e.demo}` : ''}`;
    row.append(v, thumb(e.env || []), info);
    list.append(row);
  }
}

export function initHistory() {
  $('#hist-clear').addEventListener('click', () => { clearHistory(); render(); toast('History cleared'); });
  registerScreen('history', { enter: render });
}
