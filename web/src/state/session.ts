import { reactive } from 'vue';
import type { Me } from '@shared/types.ts';
import { api, ApiError } from '../api/http.ts';

export const session = reactive<{ me: Me | null; loaded: boolean }>({ me: null, loaded: false });

export async function loadMe(): Promise<void> {
  try {
    session.me = await api<Me>('GET', '/auth/me');
  } catch (error) {
    if (!(error instanceof ApiError) || error.status !== 401) throw error;
    session.me = null;
  }
  session.loaded = true;
}

export async function logout(): Promise<void> {
  await api('POST', '/auth/logout');
  session.me = null;
}

export const initials = (name: string): string =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p.charAt(0).toUpperCase())
    .join('');
