const pad = (n: number): string => String(n).padStart(2, '0');

/** HH:MM:SS a partir de segundos. */
export function tc(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  return `${pad(Math.floor(s / 3600))}:${pad(Math.floor((s % 3600) / 60))}:${pad(s % 60)}`;
}

/** HH:MM:SS,mmm (SRT). */
export function srtTime(seconds: number): string {
  const total = Math.max(0, Math.round(seconds * 1000));
  const ms = total % 1000;
  return `${tc(total / 1000)},${String(ms).padStart(3, '0')}`;
}

/** HH:MM:SS.mmm (WebVTT). */
export function vttTime(seconds: number): string {
  return srtTime(seconds).replace(',', '.');
}

/** H:MM:SS.cc (ASS). */
export function assTime(seconds: number): string {
  const cs = Math.max(0, Math.round(seconds * 100));
  const s = Math.floor(cs / 100);
  return `${Math.floor(s / 3600)}:${pad(Math.floor((s % 3600) / 60))}:${pad(s % 60)}.${pad(cs % 100)}`;
}

export function durationLabel(seconds: number): string {
  return `${Math.round(seconds)} s`;
}

export function pauseLabel(ms: number): string {
  return `${(ms / 1000).toFixed(2).replace('.', ',')} s`;
}

export function brl(cents: number): string {
  return (cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}
