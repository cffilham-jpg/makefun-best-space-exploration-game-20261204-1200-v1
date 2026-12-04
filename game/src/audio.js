export class FlightAudio {
  constructor() {
    this.context = null;
    this.master = null;
    this.engine = null;
    this.muted = false;
  }

  start() {
    if (this.context) {
      this.context.resume();
      return;
    }
    const AudioContextType = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextType) return;
    this.context = new AudioContextType();
    this.master = this.context.createGain();
    this.master.gain.value = this.muted ? 0 : 0.18;
    this.master.connect(this.context.destination);
    const oscillator = this.context.createOscillator();
    const filter = this.context.createBiquadFilter();
    const volume = this.context.createGain();
    oscillator.type = "sawtooth";
    oscillator.frequency.value = 56;
    filter.type = "lowpass";
    filter.frequency.value = 180;
    volume.gain.value = 0;
    oscillator.connect(filter);
    filter.connect(volume);
    volume.connect(this.master);
    oscillator.start();
    this.engine = { oscillator, filter, volume };
  }

  setEngine(active, boost = false) {
    if (!this.context || !this.engine) return;
    const now = this.context.currentTime;
    this.engine.volume.gain.setTargetAtTime(active ? 0.07 : 0, now, 0.08);
    this.engine.oscillator.frequency.setTargetAtTime(boost ? 82 : 56, now, 0.12);
  }

  tone(frequency, duration, type = "sine", gain = 0.16, slide = 1) {
    if (!this.context || this.muted) return;
    const now = this.context.currentTime;
    const osc = this.context.createOscillator();
    const amp = this.context.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(frequency, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(30, frequency * slide), now + duration);
    amp.gain.setValueAtTime(gain, now);
    amp.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(amp);
    amp.connect(this.master);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  play(name) {
    this.start();
    const sounds = {
      scan: () => { this.tone(660, 0.34, "sine", 0.12, 2.2); this.tone(990, 0.27, "triangle", 0.07, 0.68); },
      discovery: () => { this.tone(523, 0.52, "sine", 0.13, 1.5); this.tone(659, 0.66, "sine", 0.11, 1.5); this.tone(784, 0.76, "triangle", 0.1, 1.4); },
      gather: () => this.tone(740, 0.15, "triangle", 0.09, 1.45),
      warning: () => { this.tone(110, 0.32, "sawtooth", 0.13, 0.68); this.tone(92, 0.38, "square", 0.06, 0.7); },
      dock: () => this.tone(180, 0.38, "triangle", 0.16, 0.48),
      click: () => this.tone(460, 0.08, "sine", 0.07, 0.82),
      cache: () => { this.tone(392, 0.36, "sine", 0.14, 1.8); this.tone(587, 0.42, "triangle", 0.1, 1.5); },
    };
    sounds[name]?.();
  }

  toggle() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.setTargetAtTime(this.muted ? 0 : 0.18, this.context.currentTime, 0.08);
    return this.muted;
  }
}
