export interface RulerSegment {
  key: 'm1' | 'm2' | 'm3' | 'free' | 'new';
  label: string;
  minutes: number;
  width: number;
}

export interface RulerTick {
  at: number;
  left: number;
  kind: 'plain' | 'now' | 'end';
  label: string;
}

export interface RulerLayout {
  total: number;
  cycle: number;
  segments: RulerSegment[];
  ticks: RulerTick[];
}

import { t, tn } from './i18n/index.ts';

const STEPS = [50, 100, 150, 200, 300];
const MAX_TICKS = 8;
/** Distância mínima, em % da régua, entre o texto de uma marca e o de "hoje" ou do fim. */
const MIN_TICK_GAP = 7;

/** Os três primeiros projetos ocupam um segmento cada, os demais somam no terceiro. */
function groupUsed(used: { title: string; minutes: number }[]): { label: string; minutes: number }[] {
  const [a, b, ...rest] = used;
  const groups = [a, b]
    .filter((g): g is { title: string; minutes: number } => g !== undefined)
    .map((g) => ({ label: g.title, minutes: g.minutes }));
  if (rest.length)
    groups.push({
      label: rest.length === 1 ? (rest[0]?.title ?? '') : tn('ruler.others', rest.length),
      minutes: rest.reduce((n, r) => n + r.minutes, 0),
    });
  return groups;
}

/** Uma só régua em escala real: usado + livre + bloco novo, com o eixo indo até o novo total. */
export function rulerLayout(
  used: { title: string; minutes: number }[],
  free: number,
  add: number,
): RulerLayout {
  const cycle = used.reduce((n, u) => n + u.minutes, 0) + free;
  const total = cycle + add;
  const share = (n: number): number => (total ? (n / total) * 100 : 0);
  const keys = ['m1', 'm2', 'm3'] as const;
  const segments: RulerSegment[] = groupUsed(used).map((g, i) => ({
    key: keys[i] ?? 'm3',
    label: g.label,
    minutes: g.minutes,
    width: share(g.minutes),
  }));
  segments.push({ key: 'free', label: t('ruler.free'), minutes: free, width: share(free) });
  segments.push({ key: 'new', label: t('ruler.new'), minutes: add, width: share(add) });

  const step = STEPS.find((s) => total / s <= MAX_TICKS) ?? 300;
  const ticks: RulerTick[] = [];
  // marca comum que encostaria no rótulo de "hoje" ou do fim some, para os textos não se sobreporem
  const crowded = (at: number): boolean =>
    Math.abs(share(at) - share(cycle)) < MIN_TICK_GAP || Math.abs(share(at) - 100) < MIN_TICK_GAP;
  for (let at = 0; at < total; at += step)
    if (at === 0 || !crowded(at)) ticks.push({ at, left: share(at), kind: 'plain', label: String(at) });
  ticks.push({ at: cycle, left: share(cycle), kind: 'now', label: t('ruler.today', { n: cycle }) });
  ticks.push({ at: total, left: 100, kind: 'end', label: `${total} min` });
  return { total, cycle, segments, ticks };
}
