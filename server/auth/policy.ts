import type { MemberRole } from '../../shared/types.ts';

export const ALL_SPACES = 'Todos os clientes';

export interface Principal {
  userId: string;
  memberId: string;
  name: string;
  email: string;
  role: MemberRole;
  space: string;
  workspaceId: string;
  workspaceName: string;
}

export type Action = 'view' | 'review' | 'edit' | 'render' | 'upload' | 'delete-project' | 'billing' | 'team';

const ALLOWED: Record<MemberRole, Action[]> = {
  Dona: ['view', 'review', 'edit', 'render', 'upload', 'delete-project', 'billing', 'team'],
  Editor: ['view', 'review', 'edit', 'render', 'upload', 'delete-project'],
  Revisor: ['view', 'review'],
};

export function can(principal: Principal, action: Action): boolean {
  return ALLOWED[principal.role].includes(action);
}

/** Quem tem um cliente/projeto específico só enxerga os projetos desse cliente. */
export function seesClient(principal: Principal, client: string): boolean {
  return principal.role === 'Dona' || principal.space === ALL_SPACES || principal.space === client;
}
