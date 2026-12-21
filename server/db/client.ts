import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { SCHEMA } from './schema.ts';

export type Param = SQLInputValue;
export type Row = Record<string, unknown>;

/** Fino envoltório sobre node:sqlite com consultas tipadas pelo chamador. */
export class Db {
  private readonly raw: DatabaseSync;

  constructor(file: string) {
    if (file !== ':memory:') mkdirSync(dirname(file), { recursive: true });
    this.raw = new DatabaseSync(file);
    this.raw.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000;');
    this.raw.exec(SCHEMA);
    this.migrate();
  }

  /** Colunas acrescentadas depois da primeira versão do esquema; bancos antigos ganham por aqui. */
  private migrate(): void {
    const columns = this.all<{ name: string }>('PRAGMA table_info(payments)');
    if (!columns.some((c) => c.name === 'refunded_at'))
      this.raw.exec('ALTER TABLE payments ADD COLUMN refunded_at INTEGER');
  }

  run(sql: string, ...params: Param[]): { changes: number; id: number } {
    const info = this.raw.prepare(sql).run(...params);
    return { changes: Number(info.changes), id: Number(info.lastInsertRowid) };
  }

  get<T extends Row>(sql: string, ...params: Param[]): T | undefined {
    return this.raw.prepare(sql).get(...params) as T | undefined;
  }

  all<T extends Row>(sql: string, ...params: Param[]): T[] {
    return this.raw.prepare(sql).all(...params) as T[];
  }

  transaction<T>(work: () => T): T {
    this.raw.exec('BEGIN IMMEDIATE');
    try {
      const result = work();
      this.raw.exec('COMMIT');
      return result;
    } catch (error) {
      this.raw.exec('ROLLBACK');
      throw error;
    }
  }

  close(): void {
    this.raw.close();
  }
}
