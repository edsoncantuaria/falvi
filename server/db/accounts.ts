import { randomUUID } from 'node:crypto';
import type { Db } from './client.ts';
import type { Member, MemberRole } from '../../shared/types.ts';
import { ALL_SPACES, type Principal } from '../auth/policy.ts';
import { hashToken, newToken } from '../auth/crypto.ts';

const DAY = 86_400_000;
const RESET_TTL = 30 * 60_000;
const INVITE_TTL = 7 * DAY;

interface UserRow extends Record<string, unknown> {
  id: string;
  email: string;
  name: string;
  password_hash: string;
}

export function findUserByEmail(db: Db, email: string): UserRow | undefined {
  return db.get<UserRow>('SELECT * FROM users WHERE email = ?', email.toLowerCase());
}

export function createAccount(
  db: Db,
  input: { name: string; email: string; passwordHash: string; freeMinutes: number; now: number },
): string {
  return db.transaction(() => {
    const userId = randomUUID();
    const workspaceId = randomUUID();
    db.run(
      'INSERT INTO workspaces (id, name, minutes_credited, created_at) VALUES (?, ?, ?, ?)',
      workspaceId,
      input.name,
      input.freeMinutes,
      input.now,
    );
    db.run(
      'INSERT INTO users (id, email, name, password_hash, created_at) VALUES (?, ?, ?, ?, ?)',
      userId,
      input.email.toLowerCase(),
      input.name,
      input.passwordHash,
      input.now,
    );
    db.run(
      'INSERT INTO members (id, workspace_id, user_id, email, name, role, space) VALUES (?, ?, ?, ?, ?, ?, ?)',
      randomUUID(),
      workspaceId,
      userId,
      input.email.toLowerCase(),
      input.name,
      'Dona',
      ALL_SPACES,
    );
    return userId;
  });
}

export function startSession(db: Db, userId: string, ttlMs: number, now: number): string {
  const token = newToken();
  db.run(
    'INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)',
    hashToken(token),
    userId,
    now + ttlMs,
  );
  return token;
}

export function endSession(db: Db, token: string): void {
  db.run('DELETE FROM sessions WHERE token_hash = ?', hashToken(token));
}

interface PrincipalRow extends Record<string, unknown> {
  user_id: string;
  member_id: string;
  name: string;
  email: string;
  role: MemberRole;
  space: string;
  workspace_id: string;
  workspace_name: string;
}

export function principalForSession(db: Db, token: string, now: number): Principal | null {
  const row = db.get<PrincipalRow>(
    `SELECT u.id AS user_id, m.id AS member_id, u.name, u.email, m.role, m.space, w.id AS workspace_id, w.name AS workspace_name
       FROM sessions s JOIN users u ON u.id = s.user_id
       JOIN members m ON m.user_id = u.id JOIN workspaces w ON w.id = m.workspace_id
      WHERE s.token_hash = ? AND s.expires_at > ? LIMIT 1`,
    hashToken(token),
    now,
  );
  if (!row) return null;
  return {
    userId: row.user_id,
    memberId: row.member_id,
    name: row.name,
    email: row.email,
    role: row.role,
    space: row.space,
    workspaceId: row.workspace_id,
    workspaceName: row.workspace_name,
  };
}

export function createResetToken(db: Db, userId: string, now: number): string {
  const token = newToken();
  db.run('DELETE FROM reset_tokens WHERE user_id = ?', userId);
  db.run(
    'INSERT INTO reset_tokens (token_hash, user_id, expires_at) VALUES (?, ?, ?)',
    hashToken(token),
    userId,
    now + RESET_TTL,
  );
  return token;
}

/** Consome o token de redefinição (uso único) e troca a senha; encerra todas as sessões. */
export function consumeResetToken(db: Db, token: string, passwordHash: string, now: number): boolean {
  return db.transaction(() => {
    const row = db.get<{ user_id: string }>(
      'SELECT user_id FROM reset_tokens WHERE token_hash = ? AND expires_at > ?',
      hashToken(token),
      now,
    );
    if (!row) return false;
    db.run('DELETE FROM reset_tokens WHERE user_id = ?', row.user_id);
    db.run('UPDATE users SET password_hash = ? WHERE id = ?', passwordHash, row.user_id);
    db.run('DELETE FROM sessions WHERE user_id = ?', row.user_id);
    return true;
  });
}

export function deleteWorkspace(db: Db, workspaceId: string): void {
  db.transaction(() => {
    const users = db.all<{ user_id: string }>(
      'SELECT user_id FROM members WHERE workspace_id = ? AND user_id IS NOT NULL',
      workspaceId,
    );
    db.run('DELETE FROM workspaces WHERE id = ?', workspaceId);
    for (const u of users) db.run('DELETE FROM users WHERE id = ?', u.user_id);
  });
}

interface MemberRow extends Record<string, unknown> {
  id: string;
  email: string;
  name: string;
  role: MemberRole;
  space: string;
  user_id: string | null;
}

const toMember = (r: MemberRow): Member => ({
  id: r.id,
  name: r.name,
  email: r.email,
  role: r.role,
  space: r.space,
  pending: r.user_id === null,
});

export function listMembers(db: Db, workspaceId: string): Member[] {
  return db
    .all<MemberRow>(
      "SELECT * FROM members WHERE workspace_id = ? ORDER BY CASE role WHEN 'Dona' THEN 0 ELSE 1 END, name",
      workspaceId,
    )
    .map(toMember);
}

export function inviteMember(
  db: Db,
  input: { workspaceId: string; email: string; role: MemberRole; space: string; now: number },
): { token: string; member: Member } | 'exists' {
  const email = input.email.toLowerCase();
  if (db.get('SELECT 1 AS x FROM members WHERE workspace_id = ? AND email = ?', input.workspaceId, email))
    return 'exists';
  if (findUserByEmail(db, email)) return 'exists';
  const token = newToken();
  const id = randomUUID();
  db.run(
    'INSERT INTO members (id, workspace_id, user_id, email, name, role, space, invite_hash, invite_expires) VALUES (?, ?, NULL, ?, ?, ?, ?, ?, ?)',
    id,
    input.workspaceId,
    email,
    email.split('@')[0] ?? email,
    input.role,
    input.space,
    hashToken(token),
    input.now + INVITE_TTL,
  );
  const row = db.get<MemberRow>('SELECT * FROM members WHERE id = ?', id);
  return { token, member: toMember(row as MemberRow) };
}

export function inviteInfo(db: Db, token: string, now: number): { email: string; workspace: string } | null {
  const row = db.get<{ email: string; workspace: string }>(
    `SELECT m.email, w.name AS workspace FROM members m JOIN workspaces w ON w.id = m.workspace_id
      WHERE m.invite_hash = ? AND m.invite_expires > ? AND m.user_id IS NULL`,
    hashToken(token),
    now,
  );
  return row ?? null;
}

export function acceptInvite(
  db: Db,
  token: string,
  input: { name: string; passwordHash: string; now: number },
): string | null {
  return db.transaction(() => {
    const row = db.get<MemberRow>(
      'SELECT * FROM members WHERE invite_hash = ? AND invite_expires > ? AND user_id IS NULL',
      hashToken(token),
      input.now,
    );
    if (!row) return null;
    const userId = randomUUID();
    db.run(
      'INSERT INTO users (id, email, name, password_hash, created_at) VALUES (?, ?, ?, ?, ?)',
      userId,
      row.email,
      input.name,
      input.passwordHash,
      input.now,
    );
    db.run(
      'UPDATE members SET user_id = ?, name = ?, invite_hash = NULL, invite_expires = NULL WHERE id = ?',
      userId,
      input.name,
      row.id,
    );
    return userId;
  });
}

export function setMemberRole(db: Db, workspaceId: string, memberId: string, role: MemberRole): boolean {
  return (
    db.run(
      "UPDATE members SET role = ? WHERE id = ? AND workspace_id = ? AND role != 'Dona'",
      role,
      memberId,
      workspaceId,
    ).changes > 0
  );
}

export function removeMember(db: Db, workspaceId: string, memberId: string): boolean {
  return db.transaction(() => {
    const row = db.get<MemberRow>(
      "SELECT * FROM members WHERE id = ? AND workspace_id = ? AND role != 'Dona'",
      memberId,
      workspaceId,
    );
    if (!row) return false;
    db.run('DELETE FROM members WHERE id = ?', row.id);
    if (row.user_id) db.run('DELETE FROM users WHERE id = ?', row.user_id);
    return true;
  });
}
