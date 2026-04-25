/**
 * Tiny procedurally synthesised "tactile" UI sounds using WebAudio.
 * Never loads external audio files so offline usage stays instant.
 */

let ctx: AudioContext | null = null;

function ensureCtx(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!ctx) {
    try {
      const Ctor =
        (window as unknown as { AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext })
          .AudioContext ||
        (window as unknown as { AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!Ctor) return null;
      ctx = new Ctor();
    } catch {
      return null;
    }
  }
  return ctx;
}

function noiseBuffer(a: AudioContext, seconds: number): AudioBuffer {
  const len = Math.max(1, Math.floor(a.sampleRate * seconds));
  const buf = a.createBuffer(1, len, a.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i += 1) {
    data[i] = (Math.random() * 2 - 1) * 0.6;
  }
  return buf;
}

function playNoise(durationSec: number, gain: number, highpass?: number, lowpass?: number): void {
  const a = ensureCtx();
  if (!a) return;
  const src = a.createBufferSource();
  src.buffer = noiseBuffer(a, durationSec);
  const g = a.createGain();
  g.gain.setValueAtTime(gain, a.currentTime);
  g.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + durationSec);

  let node: AudioNode = src;
  if (highpass) {
    const hp = a.createBiquadFilter();
    hp.type = "highpass";
    hp.frequency.value = highpass;
    node.connect(hp);
    node = hp;
  }
  if (lowpass) {
    const lp = a.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = lowpass;
    node.connect(lp);
    node = lp;
  }
  node.connect(g);
  g.connect(a.destination);
  src.start();
  src.stop(a.currentTime + durationSec);
}

function playTone(freq: number, durationSec: number, gain = 0.2, type: OscillatorType = "sine"): void {
  const a = ensureCtx();
  if (!a) return;
  const osc = a.createOscillator();
  const g = a.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  g.gain.setValueAtTime(gain, a.currentTime);
  g.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + durationSec);
  osc.connect(g);
  g.connect(a.destination);
  osc.start();
  osc.stop(a.currentTime + durationSec);
}

export const sfx = {
  shutter(): void {
    playNoise(0.08, 0.35, 1200, 9000);
    setTimeout(() => playNoise(0.04, 0.3, 800, 6000), 90);
  },
  pageFlip(): void {
    playNoise(0.18, 0.18, 600, 5000);
  },
  pencil(): void {
    playNoise(0.16, 0.16, 1500, 7000);
  },
  rewind(): void {
    const a = ensureCtx();
    if (!a) return;
    const osc = a.createOscillator();
    const g = a.createGain();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(440, a.currentTime);
    osc.frequency.exponentialRampToValueAtTime(90, a.currentTime + 0.6);
    g.gain.setValueAtTime(0.15, a.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, a.currentTime + 0.65);
    osc.connect(g);
    g.connect(a.destination);
    osc.start();
    osc.stop(a.currentTime + 0.7);
    playNoise(0.65, 0.08, 200, 2500);
  },
  chime(): void {
    playTone(660, 0.18, 0.18, "triangle");
    setTimeout(() => playTone(880, 0.22, 0.14, "triangle"), 120);
    setTimeout(() => playTone(1320, 0.3, 0.1, "triangle"), 260);
  },
  tap(): void {
    playTone(220, 0.05, 0.12, "square");
  },
};

export function speak(text: string, lang = "en-US"): void {
  if (typeof window === "undefined") return;
  const synth = window.speechSynthesis;
  if (!synth) return;
  try {
    synth.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = lang;
    utter.rate = 0.95;
    utter.pitch = 1;
    synth.speak(utter);
  } catch {
    /* ignore */
  }
}
