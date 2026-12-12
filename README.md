# Gully Edge Detector

Turn a phone placed behind the stumps into a **snickometer** (an "UltraEdge"
for gully cricket). It listens for the tiny, sharp sound of ball on bat,
ignores voices, appeals and background noise, and says **EDGE / NO EDGE**
with a confidence score. The decision comes with a TV-style waveform and the
video frames of the ball passing the bat.

![Result screen](docs/result-screen.png)

It is a web app (PWA): no install, no account, no server. Everything runs on
the phone, offline once loaded.

## How it ignores extra voices

International snickometers do two things. They use a directional **stump mic**,
and they show the sound **only in a narrow window** around the frame where the
ball passes the bat. This app copies the second idea and adds signal
processing to make up for the phone's omnidirectional mic:

1. **Raw mic.** The phone's call-style echo cancellation, noise suppression
   and auto-gain are turned off. They are tuned for speech and would delete or
   squash a click.
2. **Timing gate.** The camera watches a *bat zone* you draw. The moment the
   ball passes through it (motion peak, corrected by a clap-measured
   audio/video lag) sets a ±120 ms listening window. Shouting before or after
   it does not count.
3. **High-pass at 1.5 kHz**, plus a second detector above 4 kHz.
   Voices, traffic, crowd murmur and wind live mostly below that. A nick's
   crack is centred around 5–8 kHz.
4. **Background subtraction.** A recorded noise profile is removed (spectral
   gate). Each sound is also measured only for what it *added* on top of the
   few milliseconds before it.
5. **Classification** of every sound in the window:
   * **edge**: millisecond attack, over in a few ms, bright, noise-like, with
     fresh energy above 6 kHz;
   * **voice / whistle**: periodic (autocorrelation pitch 80–400 Hz) starting
     at that moment, lasting, or a peaky (tonal) spectrum such as birds or
     whistles;
   * **pad / ground thud**: the low band (<800 Hz) jumps 20–40 dB;
   * **noise**: barely above the floor.
6. **Teach my bat** (optional). Record a few real nicks with your bat and ball.
   A small Gaussian naive-Bayes model of their features is blended in.

Nothing is stored except the last few seconds in memory. Audio is never saved
unless you press *Share clip*.

## Use it

**Open it on your phone:** <https://levixon10.github.io/gully-edge-detector/>.
Use *Add to Home Screen* and it works offline after that.

1. To run your own copy, serve it over https. Phones only give web pages the mic or camera on
   `https://` or `localhost`.
   * On your Wi-Fi: `bash scripts/serve.sh`, then open the printed
     `https://<computer-ip>:8443/` on the phone and accept the self-signed
     certificate once.
   * Or host the folder on any static https host.
2. Put the phone 1–3 m behind the batter's stumps (keeper position, or on a
   bag), in landscape, mic towards the batter, camera on the bat area. Shield
   it from wind.
3. **Setup** (once per ground):
   * Bat zone: drag a box.
   * Clap sync: clap 4–5 times in the box.
   * Noise: 5 s of background.
   * Teach my bat: optional.
4. **Start listening.** With *auto-check* on, each ball seen in the bat zone is
   judged quietly. The badge at the top shows the last ball; tap it after an
   appeal. Or press **CHECK EDGE** within ~3 s of the ball.

The result screen shows:
* the filtered waveform, with the yellow listening window and coloured markers
  for each sound;
* a frame slider synced to the waveform, and quarter-speed slow-mo audio;
* ✋ to set the ball time by hand if the video got it wrong;
* 👍 / 👎 to teach the app from real balls.

## Accuracy (synthetic benchmark)

`node tools/benchmark.mjs 10 100 30` uses 9 scenes × 10 unseen noise seeds,
with ±30 ms timing error:

| Scene | Truth | Correct |
| --- | --- | --- |
| Clear edge, quiet ground | EDGE | 10/10 |
| Faint edge + crowd + wind | EDGE | 10/10 |
| Edge then pad | EDGE | 10/10 |
| Pad only, then loud appeal | NO EDGE | 10/10 |
| Bat hits ground near the ball | NO EDGE | 10/10 (≈55 %: flagged doubtful) |
| Clean miss, fielders chatting | NO EDGE | 10/10 |
| Nick under a simultaneous shouted appeal | EDGE | 6/10 (misses are 45–70 %) |
| Bird chirps as the ball passes | NO EDGE | 10/10 |
| Leather ball, thin nick | EDGE | 10/10 |
| **Total** | | **86/90 (96 %)** |

These are synthesised sounds, not field recordings: treat the numbers as a
regression check, not a promise. A ~80 ms analysis per check runs fine on a
phone.

## Limits (be fair)

* One mic cannot tell **where** a sound came from. A bat hitting pad or
  ground at the same instant can hide a faint nick, or sound like one. The
  app lowers its confidence and says so.
* Wind on the mic is the worst enemy. Shield the phone.
* The video timing needs the bat zone in view and decent light. Phone cameras
  run at 30–60 fps (17–33 ms per frame), so the window is widened to match.
* Use it as an aid to the umpire, not a replacement.

## Develop

```
npm test                     # node --test, no dependencies
node tools/benchmark.mjs 6   # accuracy over scenes × seeds
bash scripts/serve.sh        # https on the LAN for a phone
bash scripts/gen-sw-list.sh  # refresh the offline file list before shipping
```

Plain ES modules, no build step. See [docs/HOW-IT-WORKS.md](docs/HOW-IT-WORKS.md).

MIT licence.
