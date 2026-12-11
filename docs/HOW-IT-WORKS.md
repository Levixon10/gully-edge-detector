# How the edge detector works

Plain JavaScript modules; each step below names its file.

## 1. Capture: `js/audio/*`, `js/video/*`, `js/sync/clock.js`

* `mic.js` asks for audio with `echoCancellation`, `noiseSuppression` and
  `autoGainControl` all **false**, at 48 kHz if possible.
  `processingReport()` shows what the browser actually granted (Setup → Mic check).
* `recorder.worklet.js` (AudioWorklet) forwards samples in 1024-sample batches
  stamped with `currentFrame`, so every sample has a time on the
  AudioContext clock. `ring.js` keeps the last N seconds.
* `camera.js` grabs each frame (`requestVideoFrameCallback`, using
  `captureTime` when the browser gives it) at 320 px wide, in RGBA and
  greyscale. Its time is moved onto the audio clock by `ClockMap`, which
  smooths `AudioContext.getOutputTimestamp()` pairs.
* Whatever lag is left between picture and sound (camera pipelines, often
  50–150 ms) is measured by **clap sync** (`js/sync/clap.js`). Each clap is a
  sharp sound plus a motion burst in the bat zone, and the median gap is the
  offset.

## 2. When did the ball reach the bat? `js/video/motion.js`

Mean absolute frame difference inside the bat zone, frame to frame. The
strongest peak above the clip's median (with a small floor, since a far ball is
only a few pixels) is refined with a parabola and taken as the ball-at-bat
time. Subtracting the sync offset puts it on the audio timeline. In auto mode
(`js/pipeline/auto.js`) the same peak triggers a check 0.4 s later.

## 3. Cleaning the sound: `js/dsp/*`

* `spectralGate.js`: 256-point STFT (5 ms frames, so attacks survive). It
  subtracts 2 × the learned background magnitude, with a gain floor of 0.05.
* `biquad.js`: 4th-order Butterworth high-pass at 1.5 kHz (two RBJ biquads
  with Q 0.54 / 1.31). A second copy at 4 kHz gives the "nick band".

## 4. Finding sounds: `js/dsp/onsets.js`

RMS envelope (1 ms frames, 0.5 ms hop). The noise floor is the median of
50 ms block medians over ±250 ms, so steady noise raises the bar instead of
firing. Local maxima more than *T* dB over the floor are transients:

* *T* comes from the sensitivity setting (14 dB by default), 3 dB lower in the
  nick band;
* transients closer than 25 ms are merged;
* the floor never drops below −100 dBFS.

## 5. Describing a sound: `js/dsp/features.js`

All measured relative to *what was already there*:

| Feature | How | Nick | Not a nick |
| --- | --- | --- | --- |
| attack / decay / duration | fine envelope (0.125 ms hop) | < 1 ms / few ms | pad: slow attack |
| centroid, high/low ratio | **per band** excess: now − 2 × max of 4 "before" windows | 5–8 kHz | thud ≈ 1–2 kHz |
| flatness | raw bins of the bands the sound dominates | 0.15–0.5 (noise-like) | bird/whistle ≈ 0 |
| harmonicity | normalised autocorrelation, 80–400 Hz lags, 40 ms | low | voice 0.9+ |
| pre-harmonicity | same, 45 ms *before* | (voice already running = no veto) | |
| sustain | energy 8–60 ms after, minus before | ≈ 0 | voice keeps going |
| low rise | 150–800 Hz energy vs before, dB | < 5 dB | ground/pad 20–40 dB |
| HF rise | 6–16 kHz energy vs before, dB | > 10 dB | voice wobble ≈ 0 |

The comparison uses bands, not single FFT bins, because a shouting voice
glides in pitch. Harmonic *k* moves *k* times as far as the fundamental, so
bins don't line up between windows, but bands do. "Before" is the max of
several windows because a few-ms window of a voice swings with where the
glottal pulses fall.

## 6. Deciding: `js/classify/*`, `js/pipeline/analyse.js`

* `rules.js` gives each class a score from physically motivated evidence
  terms (sharp, bright, flat, new periodicity, lingering, peaky, stale HF, low
  shake) and takes a softmax.
* `templates.js` ("teach my bat") is a Gaussian naive Bayes over the same
  features, in log space for times and frequencies. Its edge probability is
  averaged with the rules'.
* Each candidate is weighted by a Gaussian of its distance from the
  ball-at-bat time. The window is ±120 ms, widened to 1.5 frames + 30 ms.
* EDGE if the best weighted edge probability is ≥ 0.5. For NO EDGE the
  confidence is lowered by **masking**: a thud or pad at the same moment, or a
  nick band that is much louder than the clip's quiet level (shouting). Both
  could hide a faint nick.
* Confidence is reduced without video timing and capped at 98 %.

## 7. Testing: `tests/`, `js/sim/*`, `tools/benchmark.mjs`

`js/sim/sounds.js` synthesises the sounds:

* nicks per ball type: a damped bright noise burst and a couple of ringing
  modes;
* pad and ground thuds;
* formant voices with vibrato and glide;
* bird chirps, crowd, wind and hiss.

`scenes.js` mixes them into 3-second deliveries, and `video.js` renders a
matching toy video for the demo. Unit tests cover every DSP block. The
benchmark scores every scene over noise seeds, with timing jitter.
