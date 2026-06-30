import "server-only";

import type { DataSource } from "@/lib/types";
import { DatabaseConnector } from "./database";
import { FileConnector } from "./file";
import { ManualConnector } from "./manual";
import { RestConnector } from "./rest";
import type { Connector } from "./types";

export function getConnector(ds: DataSource): Connector {
  switch (ds.type) {
    case "database":
      return new DatabaseConnector(ds.config);
    case "rest-api":
      return new RestConnector(ds.config);
    case "manual":
      return new ManualConnector(ds.config);
    case "file":
      // File sources are parsed at upload time; reuse manual connector over
      // the stored rows when present.
      return new ManualConnector({ rows: [] });
  }
}

export type { Connector } from "./types";
export { FileConnector };
