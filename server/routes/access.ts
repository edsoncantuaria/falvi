import type { Context } from 'hono';
import type { Principal } from '../auth/policy.ts';
import { seesClient } from '../auth/policy.ts';
import * as projects from '../db/projects.ts';
import type { Deps } from '../deps.ts';
import { notFound, type Env } from '../http.ts';

export type ProjectRow = NonNullable<ReturnType<typeof projects.getProject>>;

/** Projeto do workspace de quem pede e do cliente que essa pessoa pode ver; qualquer outro vira 404. */
export function loadProject(deps: Deps, principal: Principal, id: string): ProjectRow {
  const row = projects.getProject(deps.db, id);
  if (!row || row.workspace_id !== principal.workspaceId || !seesClient(principal, row.client))
    throw notFound('Projeto');
  return row;
}

export function projectOf(deps: Deps, c: Context<Env>): ProjectRow {
  return loadProject(deps, c.get('principal'), c.req.param('id') ?? '');
}
