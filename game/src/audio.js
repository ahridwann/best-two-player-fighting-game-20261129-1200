// Every sound is synthesized with WebAudio: no audio files, no network, and
// nothing borrowed. The context starts on the first key or click, as browsers
// require, and stays silent until then.

export function createAudio() {
  let context = null;
  let master = null;

  function ensure() {
    if (context) {
      if (context.state === 'suspended') void context.resume();
      return true;
    }
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return false;
      context = new AudioContext();
      master = context.createGain();
      master.gain.value = 0.35;
      master.connect(context.destination);
      return true;
    } catch {
      return false;
    }
  }

  function tone(freq, dur, type, gain, slideTo) {
    if (!context || !master) return;
    const now = context.currentTime;
    const osc = context.createOscillator();
    const amp = context.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), now + dur);
    amp.gain.setValueAtTime(gain, now);
    amp.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(amp);
    amp.connect(master);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  function noise(dur, gain, filterFreq) {
    if (!context || !master) return;
    const now = context.currentTime;
    const length = Math.max(1, Math.floor(context.sampleRate * dur));
    const buffer = context.createBuffer(1, length, context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = context.createBufferSource();
    source.buffer = buffer;
    const filter = context.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq;
    filter.Q.value = 0.9;
    const amp = context.createGain();
    amp.gain.setValueAtTime(gain, now);
    amp.gain.exponentialRampToValueAtTime(0.001, now + dur);
    source.connect(filter);
    filter.connect(amp);
    amp.connect(master);
    source.start(now);
  }

  return {
    unlock() {
      ensure();
    },
    play(name) {
      if (!ensure()) return;
      switch (name) {
        case 'swing':
          noise(0.09, 0.25, 900);
          break;
        case 'hit':
          noise(0.08, 0.5, 500);
          tone(140, 0.12, 'sine', 0.6, 60);
          break;
        case 'heavy':
          noise(0.14, 0.6, 320);
          tone(90, 0.2, 'sine', 0.7, 45);
          break;
        case 'block':
          tone(1250, 0.07, 'square', 0.18, 900);
          tone(1900, 0.05, 'square', 0.12);
          break;
        case 'special':
          tone(520, 0.22, 'sawtooth', 0.25, 1400);
          noise(0.18, 0.3, 2400);
          break;
        case 'gear':
          tone(700, 0.12, 'triangle', 0.3, 300);
          break;
        case 'jump':
          tone(300, 0.1, 'sine', 0.15, 520);
          break;
        case 'land':
          noise(0.05, 0.15, 300);
          break;
        case 'ko':
          tone(70, 0.5, 'sine', 0.7, 35);
          noise(0.3, 0.5, 200);
          break;
        case 'bell':
          tone(880, 0.5, 'triangle', 0.35);
          tone(1320, 0.4, 'triangle', 0.2);
          break;
        case 'win':
          [523, 659, 784, 1047].forEach((freq, i) => {
            setTimeout(() => tone(freq, 0.35, 'triangle', 0.3), i * 120);
          });
          break;
        default:
          break;
      }
    },
  };
}
