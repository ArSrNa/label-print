import "server-only";

import type { DatabaseConfig } from "@/lib/types";
import type { Connector, TestResult } from "./types";
import type { DataRecord } from "@/lib/types";

const SAFE_TABLE = /^[A-Za-z_]\w*$/;

function isSelect(sql: string): boolean {
  const s = sql.trim().toLowerCase();
  return s.startsWith("select") && !s.slice(6).includes(";");
}

function quoteIdent(name: string, dialect: DatabaseConfig["dialect"]): string {
  if (!SAFE_TABLE.test(name)) {
    throw new Error(`非法表名：${name}（仅允许字母/下划线/数字；含 schema 请用自定义 SQL）`);
  }
  return dialect === "mysql" ? `\`${name}\`` : `"${name}"`;
}

function fromClause(cfg: DatabaseConfig): string {
  if (cfg.isSql) {
    if (!isSelect(cfg.tableOrSql)) {
      throw new Error("自定义 SQL 必须以 SELECT 开头且为单条语句");
    }
    return cfg.dialect === "sqlite"
      ? `(${cfg.tableOrSql})`
      : `(${cfg.tableOrSql}) AS _t`;
  }
  if (!cfg.tableOrSql) throw new Error("请填写表名或自定义 SQL");
  return quoteIdent(cfg.tableOrSql, cfg.dialect);
}

function limitPlaceholder(dialect: DatabaseConfig["dialect"]): string {
  return dialect === "postgres" ? "$1" : "?";
}

export class DatabaseConnector implements Connector {
  constructor(private cfg: DatabaseConfig) {}

  private async withConnection<T>(
    fn: (run: (sql: string, params?: unknown[]) => Promise<DataRecord[]>) => Promise<T>
  ): Promise<T> {
    const cfg = this.cfg;
    if (cfg.dialect === "postgres") {
      const { Pool } = await import("pg");
      const pool = new Pool({
        host: cfg.host,
        port: cfg.port,
        database: cfg.database,
        user: cfg.username,
        password: cfg.password,
        connectionTimeoutMillis: 5000,
      });
      try {
        return await fn(async (sql, params) => {
          const res = await pool.query(sql, params ?? []);
          return res.rows as DataRecord[];
        });
      } finally {
        await pool.end();
      }
    }
    if (cfg.dialect === "mysql") {
      const mysql = await import("mysql2/promise");
      const conn = await mysql.createConnection({
        host: cfg.host,
        port: cfg.port,
        database: cfg.database,
        user: cfg.username,
        password: cfg.password,
        connectTimeout: 5000,
      });
      try {
        return await fn(async (sql, params) => {
          const [rows] = await conn.execute(sql, params ?? []);
          return rows as DataRecord[];
        });
      } finally {
        await conn.end();
      }
    }
    // sqlite
    const Database = (await import("better-sqlite3")).default;
    const db = new Database(cfg.database || ":memory:", { readonly: true });
    try {
      return await fn(async (sql, params) => {
        const stmt = db.prepare(sql);
        const rows = (params ? stmt.all(...params) : stmt.all()) as DataRecord[];
        return rows;
      });
    } finally {
      db.close();
    }
  }

  async test(): Promise<TestResult> {
    try {
      await this.withConnection((run) => run("SELECT 1 AS ok"));
      const fields = await this.discoverFields();
      const sample = await this.fetch(1);
      return {
        ok: true,
        message: `连接成功 · 探测到 ${fields.length} 个字段`,
        fields,
        sample,
      };
    } catch (e) {
      return { ok: false, message: errMessage(e) };
    }
  }

  async discoverFields(): Promise<string[]> {
    const from = fromClause(this.cfg);
    const rows = await this.withConnection((run) =>
      run(`SELECT * FROM ${from} LIMIT ${limitPlaceholder(this.cfg.dialect)}`, [1])
    );
    if (rows.length > 0) return Object.keys(rows[0]);

    // No rows: fall back to schema introspection (table mode only).
    if (!this.cfg.isSql && this.cfg.tableOrSql) {
      const table = quoteIdent(this.cfg.tableOrSql, this.cfg.dialect);
      if (this.cfg.dialect === "sqlite") {
        const cols = await this.withConnection((run) =>
          run(`PRAGMA table_info(${table})`)
        );
        return cols.map((c) => String(c.name)).filter(Boolean);
      }
      const cols = await this.withConnection((run) =>
        run(
          `SELECT column_name AS name FROM information_schema.columns WHERE table_name = ${limitPlaceholder(this.cfg.dialect)}`,
          [this.cfg.tableOrSql]
        )
      );
      return cols.map((c) => String(c.name)).filter(Boolean);
    }
    return [];
  }

  async fetch(limit = 100): Promise<DataRecord[]> {
    const from = fromClause(this.cfg);
    return this.withConnection((run) =>
      run(
        `SELECT * FROM ${from} LIMIT ${limitPlaceholder(this.cfg.dialect)}`,
        [limit]
      )
    );
  }
}

function errMessage(e: unknown): string {
  const msg = e instanceof Error ? e.message : String(e);
  // Trim noisy stack prefixes from drivers.
  return msg.split("\n")[0].slice(0, 300);
}
