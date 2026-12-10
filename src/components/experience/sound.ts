// An original, lightweight soundscape. No audio files, tracking, or network requests.
export class SanctuarySound {
  private context: AudioContext | null = null;
  private master: GainNode | null = null;
  private bed: AudioBufferSourceNode | null = null;
  private timer: ReturnType<typeof setInterval> | null = null;
  private enabled = false;

  async setEnabled(enabled: boolean) {
    this.enabled = enabled;
    if (!enabled) {
      if (this.master && this.context) this.master.gain.setTargetAtTime(0, this.context.currentTime, .15);
      return;
    }
    if (!this.context) {
      this.context = new AudioContext();
      this.master = this.context.createGain();
      this.master.gain.value = 0;
      this.master.connect(this.context.destination);
      const buffer = this.context.createBuffer(1, this.context.sampleRate * 4, this.context.sampleRate);
      const data = buffer.getChannelData(0);
      let brown = 0;
      for (let i = 0; i < data.length; i++) {
        brown = (brown + (Math.random() * 2 - 1) * .02) / 1.02;
        data[i] = brown * 1.2;
      }
      this.bed = this.context.createBufferSource();
      this.bed.buffer = buffer;
      this.bed.loop = true;
      const filter = this.context.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = 550;
      this.bed.connect(filter).connect(this.master);
      this.bed.start();
      this.timer = setInterval(() => {
        if (this.enabled && document.visibilityState === "visible") {
          this.tone([220, 277.18, 329.63, 440, 554.37][Math.floor(Math.random() * 5)], 3.5, .035);
        }
      }, 4500);
    }
    await this.context.resume();
    this.master!.gain.setTargetAtTime(.42, this.context.currentTime, .4);
  }

  private tone(frequency: number, duration: number, volume: number, delay = 0) {
    if (!this.context || !this.master || !this.enabled) return;
    const time = this.context.currentTime + delay;
    const osc = this.context.createOscillator();
    const gain = this.context.createGain();
    osc.type = "sine";
    osc.frequency.value = frequency;
    gain.gain.setValueAtTime(0, time);
    gain.gain.linearRampToValueAtTime(volume, time + .025);
    gain.gain.exponentialRampToValueAtTime(.0001, time + duration);
    osc.connect(gain).connect(this.master);
    osc.start(time);
    osc.stop(time + duration + .05);
    osc.onended = () => { osc.disconnect(); gain.disconnect(); };
  }

  play(kind: "enter" | "open" | "close" | "move") {
    if (kind === "enter") [220, 329.63, 440, 554.37, 659.25].forEach((f, i) => this.tone(f, 2.2, .14, i * .12));
    if (kind === "open") [440, 659.25].forEach((f, i) => this.tone(f, .7, .12, i * .065));
    if (kind === "close") this.tone(277.18, .45, .1);
    if (kind === "move") this.tone(880, .18, .035);
  }

  discover(place: string) {
    const notes: Record<string, number[]> = {
      orbit: [329.63, 493.88, 659.25],
      elysium: [220, 277.18, 440],
      mothership: [164.81, 246.94, 329.63],
      philosophy: [277.18, 369.99, 554.37],
      about: [220, 329.63],
    };
    (notes[place] || notes.about).forEach((frequency, index) => {
      this.tone(frequency, 1.3, .11, index * .085);
      this.tone(frequency * 2.003, .65, .025, index * .085);
    });
  }

  async visibility(hidden: boolean) {
    if (!this.context) return;
    if (hidden) await this.context.suspend();
    else if (this.enabled) await this.context.resume();
  }

  dispose() {
    if (this.timer) clearInterval(this.timer);
    this.bed?.stop();
    void this.context?.close();
  }
}
