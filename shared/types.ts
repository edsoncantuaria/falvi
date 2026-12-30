export interface Word {
  text: string;
  start: number;
  end: number;
}

export interface Cue {
  id: string;
  start: number;
  end: number;
  text: string;
  words: Word[];
}

export interface Silence {
  start: number;
  ms: number;
}

export type CutStatus = 'sugerido' | 'revisando' | 'aprovado' | 'descartado';

export interface Cut {
  id: string;
  code: string;
  title: string;
  start: number;
  end: number;
  status: CutStatus;
  /** Posição esquerda da janela 9:16 dentro do quadro 16:9, de 0 a 1 - FRAME_RATIO. */
  crop: number;
}

export type ProjectStatus = 'enviando' | 'processando' | 'sugerido' | 'revisando' | 'exportado' | 'falhou';

export interface ProjectSummary {
  id: string;
  title: string;
  client: string;
  file: string;
  durationS: number | null;
  width: number | null;
  height: number | null;
  status: ProjectStatus;
  /** 0 a 100 do pipeline de ingestão. */
  progress: number;
  errorCode: string | null;
  errorMessage: string | null;
  cutsOk: number;
  cutsTotal: number;
  /** Posições dos cortes na linha do tempo, em porcentagem. */
  marks: { at: number; ok: boolean }[];
  hasProxy: boolean;
  aiTokens: number;
  minutes: number;
}

export interface ProjectDetail extends ProjectSummary {
  cuts: Cut[];
  cues: Cue[];
  silences: Silence[];
}

export type CaptionStyle = 'caixa' | 'palavra' | 'contorno';
export type SafeZone = 'reels' | 'tiktok' | 'shorts';

export interface RenderSettings {
  style: CaptionStyle;
  fps: 30 | 60;
}

export type ClipState = 'queued' | 'rendering' | 'done' | 'failed' | 'cancelled';

export interface RenderClip {
  cutId: string;
  code: string;
  state: ClipState;
  pct: number;
  error: string | null;
}

export interface RenderJob {
  id: string;
  state: 'running' | 'done' | 'failed' | 'cancelled';
  settings: RenderSettings;
  clips: RenderClip[];
  zipReady: boolean;
}

export type MemberRole = 'Dona' | 'Editor' | 'Revisor';

export interface Member {
  id: string;
  name: string;
  email: string;
  role: MemberRole;
  space: string;
  pending: boolean;
}

export interface Me {
  id: string;
  name: string;
  email: string;
  role: MemberRole;
  space: string;
  workspace: string;
}

export interface MinutesBalance {
  free: number;
  used: number;
  usedByProject: { id: string; title: string; minutes: number }[];
}

export type PlanId = 'criador' | 'estudio' | 'agencia';
export type PayMethod = 'pix' | 'card';

export interface Receipt {
  id: string;
  code: string;
  date: string;
  what: string;
  how: string;
  cents: number;
  pending: boolean;
  /** Estornado no provedor: os minutos voltaram. */
  refunded: boolean;
  /** Cobrança ainda aberta e sem minutos creditados: dá para cancelar o pedido. */
  cancellable: boolean;
  dueDate: string | null;
  /** Partes do recibo, para o cliente escrever no idioma ativo. */
  planId: PlanId;
  minutes: number;
  kind: 'total' | 'entrada' | 'restante';
  method: PayMethod;
  installments: number;
  /** Data do recibo (pagamento, ou vencimento enquanto em aberto), em ms. */
  at: number;
  dueAt: number;
}
