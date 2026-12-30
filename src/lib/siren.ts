// A loud rising-and-falling alarm (Web Audio), so rescuers can find you. Keeps the screen awake while it plays.

let ctx: AudioContext | null = null;
let lock: { release(): Promise<void> } | null = null;

export function sirenOn(): boolean {
  return ctx !== null;
}

export async function startSiren(): Promise<void> {
  if (ctx) return;
  const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) throw new Error('unsupported');
  ctx = new Ctx();
  const osc = ctx.createOscillator();
  osc.type = 'sawtooth';
  osc.frequency.value = 1000;
  const lfo = ctx.createOscillator();
  lfo.type = 'triangle';
  lfo.frequency.value = 0.8;
  const depth = ctx.createGain();
  depth.gain.value = 420;
  lfo.connect(depth).connect(osc.frequency);
  const gain = ctx.createGain();
  gain.gain.value = 0.7;
  osc.connect(gain).connect(ctx.destination);
  osc.start();
  lfo.start();
  if (ctx.state === 'suspended') await ctx.resume();
  try {
    const wl = (navigator as Navigator & { wakeLock?: { request(type: 'screen'): Promise<{ release(): Promise<void> }> } }).wakeLock;
    lock = (await wl?.request('screen')) ?? null;
  } catch {
    lock = null;
  }
}

export function stopSiren(): void {
  void ctx?.close();
  ctx = null;
  void lock?.release().catch(() => {});
  lock = null;
}
