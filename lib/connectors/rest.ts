import "server-only";

import type { DataRecord, RestApiConfig } from "@/lib/types";
import type { Connector, TestResult } from "./types";

function getPath(obj: unknown, path: string): unknown {
  if (!path) return obj;
  let cur: unknown = obj;
  for (const key of path.split(".").filter(Boolean)) {
    if (cur && typeof cur === "object" && key in (cur as Record<string, unknown>)) {
      cur = (cur as Record<string, unknown>)[key];
    } else {
      return undefined;
    }
  }
  return cur;
}

function authHeaders(cfg: RestApiConfig): Record<string, string> {
  const h: Record<string, string> = {};
  if (cfg.authType === "bearer" && cfg.secret) {
    h["Authorization"] = `Bearer ${cfg.secret}`;
  } else if (cfg.authType === "basic") {
    const token = Buffer.from(`${cfg.username ?? ""}:${cfg.secret ?? ""}`).toString(
      "base64"
    );
    h["Authorization"] = `Basic ${token}`;
  } else if (cfg.authType === "api-key" && cfg.secret) {
    h["X-API-Key"] = cfg.secret;
  }
  return h;
}

export class RestConnector implements Connector {
  constructor(private cfg: RestApiConfig) {}

  private async request(): Promise<DataRecord[]> {
    if (!this.cfg.url) throw new Error("请填写请求 URL");

    let headers: Record<string, string> = {};
    if (this.cfg.headers?.trim()) {
      headers = JSON.parse(this.cfg.headers) as Record<string, string>;
    }
    Object.assign(headers, authHeaders(this.cfg));

    const init: RequestInit & { signal?: AbortSignal } = {
      method: this.cfg.method,
      headers,
    };
    if (this.cfg.method === "POST" && this.cfg.body?.trim()) {
      init.body = this.cfg.body;
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10000);
    try {
      const res = await fetch(this.cfg.url, { ...init, signal: controller.signal });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status} ${res.statusText}`);
      }
      const json = await res.json();
      const data = getPath(json, this.cfg.dataPath);
      if (!Array.isArray(data)) {
        throw new Error(
          `数据路径 "${this.cfg.dataPath}" 未指向数组（实际类型：${typeof data}）`
        );
      }
      return data as DataRecord[];
    } finally {
      clearTimeout(timeout);
    }
  }

  async test(): Promise<TestResult> {
    try {
      const rows = await this.request();
      const fields = rows[0] ? Object.keys(rows[0]) : [];
      return {
        ok: true,
        message: `连接成功 · ${rows.length} 条记录 · ${fields.length} 个字段`,
        fields,
        rowCount: rows.length,
        sample: rows.slice(0, 1),
      };
    } catch (e) {
      return { ok: false, message: e instanceof Error ? e.message : String(e) };
    }
  }

  async discoverFields(): Promise<string[]> {
    const rows = await this.request();
    return rows[0] ? Object.keys(rows[0]) : [];
  }

  async fetch(limit = 100): Promise<DataRecord[]> {
    const rows = await this.request();
    return rows.slice(0, limit);
  }
}
