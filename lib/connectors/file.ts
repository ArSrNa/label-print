import "server-only";

import type { TestResult } from "./types";

/**
 * File connector (CSV/Excel) — parsing is performed at upload time.
 * The uploaded, parsed records are stored alongside the data source and
 * served by ManualConnector-like logic. This stub is kept so the factory
 * has a concrete return for the `file` type until upload parsing lands.
 */
export class FileConnector {
  async test(): Promise<TestResult> {
    return {
      ok: false,
      message: "文件类型在上传时解析；请通过上传接口提交文件（见方案）。",
    };
  }
}
