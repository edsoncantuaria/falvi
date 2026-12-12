import type { SafeZone } from '@shared/types.ts';

export interface ZoneDef {
  name: string;
  top: number;
  bottom: number;
  right: number;
  railTop: number;
}

/** Áreas que a interface de cada app cobre, aproximadas, em % do quadro 1080×1920. */
export const ZONES: Record<SafeZone, ZoneDef> = {
  reels: { name: 'Instagram Reels', top: 11, bottom: 22, right: 15, railTop: 48 },
  tiktok: { name: 'TikTok', top: 8, bottom: 25, right: 17, railTop: 38 },
  shorts: { name: 'YouTube Shorts', top: 9, bottom: 18, right: 16, railTop: 44 },
};
