// How-to text (kept in JS so it is cached with the app).
import { $, registerScreen } from './dom.js';

const HTML = `
<h3>Where to put the phone</h3>
<p>Behind the batter's stumps, 1–3 m back (where the keeper would stand, or on a bag/brick if there is no keeper), mic end
pointing at the batter. Landscape, camera looking down the pitch so the batter and bat are in view. Closer = louder nick.</p>

<h3>Once per ground (Setup)</h3>
<p><b>Bat zone</b>: drag a box around where bat meets ball. <b>Clap sync</b>: clap 4–5 times inside the box.
<b>Noise</b>: 5 s of normal background. <b>Teach my bat</b> (optional): tap the ball on your bat's edge a few times.</p>

<h3>During the match</h3>
<p>Open <b>Start listening</b>. After a caught-behind or LBW appeal, press <b>CHECK EDGE</b> within ~3 seconds.
The app looks back at the last few seconds, finds the moment the ball passed the bat on video, and listens only around it.</p>

<h3>Why it ignores appeals and chatter</h3>
<p>Like the TV snickometer, it listens only to a narrow window (±120 ms) when the ball is at the bat, so shouting before or after
does not count. On top of that: the phone's call-style audio processing is switched off; everything below ~1.5 kHz (voices,
traffic, wind) is filtered out; your recorded background is subtracted; and each sound is checked for being a short, bright,
noise-like crack (bat) rather than a voiced, lasting sound (person) or a dull thud (pad, bat on ground).</p>

<h3>Reading the result</h3>
<p>The waveform is the filtered sound. The yellow band is the listening window. Coloured markers show what each sound was taken
to be. Drag the frame slider to see the ball and bat at that instant; press Slow-mo to hear it at quarter speed.
If the video timing is wrong, tap <b>✋</b> and then the waveform where the ball reached the bat.</p>

<h3>Limits — be fair</h3>
<p>One phone mic cannot tell <i>where</i> a sound came from. A bat hitting the pad or ground at the same instant can hide or mimic a
faint nick (the result says so). Wind on the mic is the worst enemy: shield the phone. Use it as an aid to the umpire, not a replacement.</p>
`;

export function initHelp() {
  registerScreen('help', { enter() { $('#help-body').innerHTML = HTML; } });
}
