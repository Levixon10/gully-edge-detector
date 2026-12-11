// Say the decision out loud, like the third umpire.
export function announce(result, enabled = true) {
  if (!enabled || !('speechSynthesis' in window) || !result) return;
  const pct = Math.round(result.confidence * 100);
  const text = result.verdict === 'EDGE' ? `There is an edge. ${pct} percent.` : `No edge. ${pct} percent.`;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.rate = 0.95;
  speechSynthesis.speak(u);
}
