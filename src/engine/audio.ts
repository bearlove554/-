export type SoundName = 'melee' | 'magic' | 'crit' | 'ultimate' | 'level' | 'drop' | 'enchant';
let context: AudioContext | undefined;
let muted = false;
let volume = 0.55;
export const setAudioOptions = (options: { muted?: boolean; volume?: number }): void => { muted = options.muted ?? muted; volume = Math.max(0, Math.min(1, options.volume ?? volume)); };
export const getAudioOptions = (): { muted: boolean; volume: number } => ({ muted, volume });
export const playSound = (sound: SoundName): void => {
  if (muted || volume <= 0 || typeof window === 'undefined') return;
  const AudioContextClass = window.AudioContext;
  if (!AudioContextClass) return;
  context ??= new AudioContextClass();
  if (context.state === 'suspended') void context.resume();
  const presets: Record<SoundName, number[]> = { melee: [110, 72], magic: [330, 520], crit: [170, 880], ultimate: [110, 220, 440], level: [440, 554, 659, 880], drop: [740, 988, 1480], enchant: [392, 523, 784] };
  presets[sound].forEach((frequency, index) => {
    const oscillator = context!.createOscillator(); const gain = context!.createGain(); const start = context!.currentTime + index * 0.075;
    oscillator.type = sound === 'melee' || sound === 'crit' ? 'triangle' : 'sine'; oscillator.frequency.setValueAtTime(frequency, start);
    gain.gain.setValueAtTime(Math.max(0.001, volume * 0.16), start); gain.gain.exponentialRampToValueAtTime(0.001, start + (sound === 'drop' || sound === 'level' ? 0.55 : 0.16));
    oscillator.connect(gain).connect(context!.destination); oscillator.start(start); oscillator.stop(start + 0.6);
  });
};
