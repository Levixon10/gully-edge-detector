// Defaults and tunables for the edge detector.

export const DEFAULT_SETTINGS = {
  ball: 'tennis',            // 'tennis' | 'leather' | 'rubber' — changes what an edge sounds like
  highpassHz: 1500,          // below this: voices, crowd rumble, wind, footsteps
  bufferSeconds: 6,          // audio/video kept in memory
  windowMs: 120,             // +- search window around the ball passing the bat
  sensitivity: 0.5,          // 0 (strict) .. 1 (catch faint edges)
  useVideo: true,            // record video to see the ball pass the bat
  syncOffsetMs: 0,           // audio minus video delay (set by the clap sync)
  noiseGate: true,           // subtract the recorded background noise profile
  announce: true,            // speak the result
  autoCheck: true,           // check every ball the camera sees pass the bat
};

// What each ball tends to sound like when it nicks the bat.
export const BALL_PROFILES = {
  tennis:  { label: 'Tennis ball (taped or plain)', minCentroid: 1200, maxAttackMs: 3, maxDurMs: 30 },
  leather: { label: 'Leather (cricket) ball',       minCentroid: 2000, maxAttackMs: 2, maxDurMs: 20 },
  rubber:  { label: 'Rubber / plastic ball',        minCentroid: 1500, maxAttackMs: 2.5, maxDurMs: 25 },
};

export const CLASSES = {
  edge:  { label: 'Bat (edge)', colour: '#ef4444' },
  pad:   { label: 'Pad / body', colour: '#38bdf8' },
  voice: { label: 'Voice / appeal', colour: '#a855f7' },
  noise: { label: 'Background noise', colour: '#64748b' },
  thud:  { label: 'Bat on ground / thud', colour: '#f59e0b' },
};
