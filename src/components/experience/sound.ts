// Self-hosted organic electronic soundtrack, normalized and crossfaded for looping.
// Audio starts only after a gesture and suspends when the page is hidden.
export class SanctuarySound {
  private context: AudioContext | null = null;
  private master: GainNode | null = null;
  private sources: AudioBufferSourceNode[] = [];
  private loading: Promise<void> | null = null;
  private enabled = false;
  private disposed = false;
  private volume = .65;
  private lastInteraction = 0;

  setVolume(volume: number) {
    this.volume = Math.max(0, Math.min(1, volume));
    this.updateGain(.15);
  }

  private updateGain(fade: number) {
    if (!this.context || !this.master) return;
    const now = this.context.currentTime;
    this.master.gain.cancelScheduledValues(now);
    this.master.gain.setTargetAtTime(this.enabled ? this.volume : 0, now, fade);
  }

  async setEnabled(enabled: boolean) {
    this.enabled = enabled;
    if (!enabled) { this.updateGain(.12); return; }
    if (this.disposed) return;
    if (!this.context) {
      this.context = new AudioContext();
      this.master = this.context.createGain();
      this.master.gain.value = 0;
      this.master.connect(this.context.destination);
    }
    // Resume synchronously within the click's activation before fetching assets.
    await this.context.resume();
    if (!this.loading) {
      const context = this.context;
      this.loading = (async () => {
        const buffers = await Promise.all([
          "/audio/sanctuary/lounge-v2.mp3",
        ].map(async url => {
          const response = await fetch(url);
          if (!response.ok) throw new Error("Soundtrack unavailable");
          return context.decodeAudioData(await response.arrayBuffer());
        }));
        if (this.disposed) return;
        buffers.forEach((buffer) => {
          const source = context.createBufferSource();
          const level = context.createGain();
          source.buffer = buffer;
          source.loop = true;
          level.gain.value = 1;
          source.connect(level).connect(this.master!);
          source.start();
          this.sources.push(source);
        });
      })().catch(error => { this.loading = null; throw error; });
    }
    await this.loading;
    this.updateGain(.9);
  }

  play(kind: "enter" | "open" | "close" | "move") {
    // The soundtrack itself welcomes you. Camera movements stay silent.
    if (kind === "enter" || kind === "move" || kind === "open") return;
    this.touch(.035, 700, 0);
  }

  discover(place: string) {
    const pan: Record<string, number> = { orbit: .12, elysium: -.12, mothership: .2, philosophy: -.2, about: 0 };
    this.touch(.055, place === "mothership" ? 550 : 950, pan[place] || 0);
  }

  private touch(volume: number, frequency: number, pan: number) {
    const context = this.context;
    if (!context || !this.master || !this.enabled || context.state !== "running") return;
    const now = context.currentTime;
    if (now - this.lastInteraction < .2) return;
    this.lastInteraction = now;
    const buffer = context.createBuffer(1, context.sampleRate * .24, context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const source = context.createBufferSource();
    source.buffer = buffer;
    const filter = context.createBiquadFilter();
    filter.type = "lowpass"; filter.frequency.value = frequency;
    const gain = context.createGain();
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(volume, now + .012);
    gain.gain.exponentialRampToValueAtTime(.0001, now + .22);
    const spatial = context.createStereoPanner(); spatial.pan.value = pan;
    source.connect(filter).connect(gain).connect(spatial).connect(this.master);
    source.start();
    source.onended = () => { source.disconnect(); filter.disconnect(); gain.disconnect(); spatial.disconnect(); };
  }

  async visibility(hidden: boolean) {
    if (!this.context || this.disposed) return;
    if (hidden) await this.context.suspend();
    else if (this.enabled) await this.context.resume();
  }

  dispose() {
    this.disposed = true;
    this.sources.forEach(source => source.stop());
    void this.context?.close();
  }
}
