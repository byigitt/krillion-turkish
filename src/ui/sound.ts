import type { TierId } from "../data/types.ts";

const KEY = "hamsilyon:muted";

/** Sentezlenmiş 8-bit efektler; ses dosyası yok. İlk kullanıcı etkileşiminden sonra açılır. */
class Sound {
  private ctx: AudioContext | null = null;
  muted = localStorage.getItem(KEY) === "1";

  toggle(): boolean {
    this.muted = !this.muted;
    localStorage.setItem(KEY, this.muted ? "1" : "0");
    return this.muted;
  }

  private tone(freq: number, start: number, dur: number, type: OscillatorType, gain = 0.06, slideTo?: number): void {
    if (this.muted) return;
    this.ctx ??= new AudioContext();
    const ctx = this.ctx;
    const t = ctx.currentTime + start;
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    amp.gain.setValueAtTime(gain, t);
    amp.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(amp).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + dur);
  }

  blub(): void {
    this.tone(520, 0, 0.12, "sine", 0.08, 180);
    this.tone(420, 0.09, 0.12, "sine", 0.06, 150);
  }

  miss(): void {
    this.tone(160, 0, 0.18, "square", 0.04, 110);
  }

  tick(): void {
    this.tone(880, 0, 0.04, "square", 0.025);
  }

  tier(id: TierId | null): void {
    const notes: Record<TierId, number[]> = {
      plankton: [330],
      cokbilmis: [392, 330],
      suru: [392, 523],
      nadir: [392, 523, 659],
      dipavi: [392, 523, 659, 784],
      hamsilyon: [523, 659, 784, 1046, 1318],
    };
    if (!id) return this.miss();
    notes[id].forEach((f, i) => this.tone(f, i * 0.09, 0.22, "triangle", 0.07));
  }
}

export const sound = new Sound();
