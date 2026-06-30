import "server-only";

import type { DataRecord } from "@/lib/types";

export interface TestResult {
  ok: boolean;
  message: string;
  fields?: string[];
  rowCount?: number;
  sample?: DataRecord[];
}

export interface Connector {
  /** Validate the connection works. */
  test(): Promise<TestResult>;
  /** Discover available field names. */
  discoverFields(): Promise<string[]>;
  /** Fetch up to `limit` records. */
  fetch(limit?: number): Promise<DataRecord[]>;
}
