// Every sound in Neon Kickoff is synthesised with WebAudio — no audio files, nothing to load.
// A kick is a pitched-down thump, a goal is a whistle over a swell of crowd noise, the final
// whistle is three long blasts. The context is created lazily on the first user gesture, and
// every call is safe before that (it simply stays silent), which keeps screenshot runs quiet.

let ctx = null;
let master = null;

function ensure() {
  if (ctx !== null) return ctx;
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain();
    master.gain.value = 0.5;
    master.connect(ctx.destination);
  } catch {
    ctx = null;
  }
  return ctx;
}

/** Call from any click or key press: browsers only allow sound after a gesture. */
export function unlockAudio() {
  const ac = ensure();
  if (ac && ac.state === 'suspended') ac.resume().catch(() => {});
}

/** A short sine burst whose pitch falls — the shape of every kick and bounce. */
function thump(freqStart, freqEnd, seconds, gain) {
  const ac = ensure();
  if (!ac) return;
  const t = ac.currentTime;
  const osc = ac.createOscillator();
  const g = ac.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(freqStart, t);
  osc.frequency.exponentialRampToValueAtTime(Math.max(30, freqEnd), t + seconds);
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + seconds);
  osc.connect(g).connect(master);
  osc.start(t);
  osc.stop(t + seconds + 0.02);
}

/** Filtered noise for a given span — crowd, whooshes, the referee's whistle bed. */
function noise(seconds, gain, filterFreq, type = 'bandpass') {
  const ac = ensure();
  if (!ac) return;
  const t = ac.currentTime;
  const length = Math.max(1, Math.floor(ac.sampleRate * seconds));
  const buffer = ac.createBuffer(1, length, ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
  const src = ac.createBufferSource();
  src.buffer = buffer;
  const filter = ac.createBiquadFilter();
  filter.type = type;
  filter.frequency.value = filterFreq;
  filter.Q.value = 0.8;
  const g = ac.createGain();
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + seconds);
  src.connect(filter).connect(g).connect(master);
  src.start(t);
}

/** The referee's whistle: a shrill tone with a fast tremble, for `seconds`. */
function whistle(seconds, gain = 0.16) {
  const ac = ensure();
  if (!ac) return;
  const t = ac.currentTime;
  const osc = ac.createOscillator();
  const trem = ac.createOscillator();
  const tremGain = ac.createGain();
  const g = ac.createGain();
  osc.type = 'square';
  osc.frequency.value = 2350;
  trem.frequency.value = 34;
  tremGain.gain.value = 260;
  trem.connect(tremGain).connect(osc.frequency);
  g.gain.setValueAtTime(gain, t);
  g.gain.setValueAtTime(gain, t + seconds - 0.05);
  g.gain.exponentialRampToValueAtTime(0.001, t + seconds);
  osc.connect(g).connect(master);
  osc.start(t);
  trem.start(t);
  osc.stop(t + seconds + 0.02);
  trem.stop(t + seconds + 0.02);
}

export const sfx = {
  kick(power = 0.5) {
    thump(160 + power * 120, 55, 0.12, 0.25 + power * 0.3);
  },
  bounce() {
    thump(220, 90, 0.06, 0.1);
  },
  whistleShort() {
    whistle(0.28);
  },
  whistleLong() {
    whistle(0.9, 0.2);
    setTimeout(() => whistle(0.9, 0.2), 350);
    setTimeout(() => whistle(1.4, 0.22), 700);
  },
  goal() {
    whistle(0.5, 0.18);
    noise(1.8, 0.5, 900, 'bandpass');
    noise(2.6, 0.3, 500, 'lowpass');
    thump(90, 40, 0.5, 0.4);
  },
  click() {
    thump(660, 440, 0.05, 0.12);
  },
  post() {
    thump(1250, 1180, 0.3, 0.2);
  },
};
