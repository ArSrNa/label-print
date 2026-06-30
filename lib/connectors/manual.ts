import "server-only";

import type { DataRecord, ManualConfig } from "@/lib/types";
import type { Connector, TestResult } from "./types";

export class ManualConnector implements Connector {
  constructor(private cfg: ManualConfig) {}

  private rows(): DataRecord[] {
    return this.cfg.rows ?? [];
  }

  async test(): Promise<TestResult> {
    const rows = this.rows();
    if (rows.length === 0) {
      return { ok: false, message: "无记录，请录入至少一条数据" };
    }
    const fields = Object.keys(rows[0]);
    return {
      ok: true,
      message: `成功 · ${rows.length} 条记录 · ${fields.length} 个字段`,
      fields,
      rowCount: rows.length,
      sample: rows.slice(0, 1),
    };
  }

  async discoverFields(): Promise<string[]> {
    const rows = this.rows();
    return rows[0] ? Object.keys(rows[0]) : [];
  }

  async fetch(limit = 100): Promise<DataRecord[]> {
    return this.rows().slice(0, limit);
  }
}
