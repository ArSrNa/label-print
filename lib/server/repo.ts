import "server-only";
import fs from "node:fs/promises";
import path from "node:path";

import type { DataSource } from "@/lib/types";
import { decrypt, encrypt, isEncrypted } from "./crypto";

const DATA_DIR = path.resolve(process.cwd(), "data");
const STORE_FILE = path.join(DATA_DIR, "data-sources.json");
const SAMPLE_DB = path.join(DATA_DIR, "sample.db");

/** Sentinel returned to the client in place of a secret. */
export const REDACTED = "__REDACTED__";

type StoredDataSource = DataSource;

function withEncryptedSecrets(ds: DataSource): DataSource {
  if (ds.type === "database" && ds.config.password) {
    return {
      ...ds,
      config: { ...ds.config, password: encrypt(ds.config.password) },
    };
  }
  if (ds.type === "rest-api" && ds.config.secret) {
    return { ...ds, config: { ...ds.config, secret: encrypt(ds.config.secret) } };
  }
  return ds;
}

function withDecryptedSecrets(ds: DataSource): DataSource {
  if (ds.type === "database" && isEncrypted(ds.config.password)) {
    return {
      ...ds,
      config: { ...ds.config, password: decrypt(ds.config.password) },
    };
  }
  if (ds.type === "rest-api" && isEncrypted(ds.config.secret)) {
    return { ...ds, config: { ...ds.config, secret: decrypt(ds.config.secret) } };
  }
  return ds;
}

function withRedactedSecrets(ds: DataSource): DataSource {
  if (ds.type === "database" && ds.config.password) {
    return { ...ds, config: { ...ds.config, password: REDACTED } };
  }
  if (ds.type === "rest-api" && ds.config.secret) {
    return { ...ds, config: { ...ds.config, secret: REDACTED } };
  }
  return ds;
}

async function ensureDataDir() {
  await fs.mkdir(DATA_DIR, { recursive: true });
}

async function readRaw(): Promise<StoredDataSource[]> {
  try {
    const raw = await fs.readFile(STORE_FILE, "utf8");
    return JSON.parse(raw) as StoredDataSource[];
  } catch {
    return [];
  }
}

// Simple serialized write lock to avoid concurrent read-modify-write races.
let writeChain: Promise<unknown> = Promise.resolve();
function serialized<T>(fn: () => Promise<T>): Promise<T> {
  const run = writeChain.then(fn, fn);
  writeChain = run.catch(() => undefined);
  return run;
}

async function writeAll(list: StoredDataSource[]) {
  await ensureDataDir();
  await fs.writeFile(STORE_FILE, JSON.stringify(list, null, 2), "utf8");
}

function uid(prefix = "ds"): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 9)}${Date.now()
    .toString(36)
    .slice(-4)}`;
}

async function ensureSeeded() {
  const existing = await readRaw();
  if (existing.length > 0) return;
  await ensureDataDir();

  // Create a sample SQLite database so the DB connector can be tested live.
  try {
    const Database = (await import("better-sqlite3")).default;
    const db = new Database(SAMPLE_DB);
    db.exec(
      `CREATE TABLE IF NOT EXISTS products (
        sku TEXT PRIMARY KEY,
        name TEXT,
        price REAL,
        store TEXT
      );`
    );
    const insert = db.prepare(
      "INSERT OR REPLACE INTO products (sku, name, price, store) VALUES (?, ?, ?, ?)"
    );
    const rows = [
      ["6901234567890", "蓝牙耳机", 199.0, "数码旗舰店"],
      ["6901111222233", "保温杯", 59.0, "生活馆"],
      ["6903333444455", "记事本 A5", 18.0, "文具店"],
      ["6905555666677", "充电器 65W", 89.0, "数码旗舰店"],
    ];
    const tx = db.transaction(() => rows.forEach((r) => insert.run(...r)));
    tx();
    db.close();
  } catch {
    // If native sqlite is unavailable, skip sample creation.
  }

  const now = Date.now();
  const seeded: StoredDataSource[] = [
    {
      id: "ds_sample_sqlite",
      name: "示例 SQLite (products)",
      type: "database",
      status: "connected",
      fields: ["sku", "name", "price", "store"],
      rowCount: 4,
      createdAt: now,
      updatedAt: now,
      config: {
        dialect: "sqlite",
        host: "",
        port: 0,
        database: SAMPLE_DB,
        username: "",
        password: "",
        tableOrSql: "products",
        isSql: false,
      },
    },
    {
      id: "ds_products",
      name: "商品库存 (手动)",
      type: "manual",
      status: "connected",
      fields: ["name", "sku", "price", "store"],
      rowCount: 4,
      createdAt: now,
      updatedAt: now,
      config: {
        rows: [
          { name: "蓝牙耳机", sku: "6901234567890", price: "¥199.00", store: "数码旗舰店" },
          { name: "保温杯", sku: "6901111222233", price: "¥59.00", store: "生活馆" },
        ],
      },
    },
    {
      id: "ds_orders_api",
      name: "订单接口 (草稿)",
      type: "rest-api",
      status: "draft",
      fields: ["trackingNo", "sender", "receiver"],
      createdAt: now,
      updatedAt: now,
      config: {
        method: "GET",
        url: "https://api.example.com/orders",
        headers: '{\n  "Content-Type": "application/json"\n}',
        body: "",
        dataPath: "data.items",
        authType: "bearer",
        secret: "",
        username: "",
      },
    },
  ];
  await writeAll(seeded.map(withEncryptedSecrets));
}

// --- Public API (secrets redacted) ---------------------------------------

export async function listDataSources(): Promise<DataSource[]> {
  await ensureSeeded();
  const list = await readRaw();
  return list.map(withRedactedSecrets);
}

export async function getDataSource(id: string): Promise<DataSource | undefined> {
  await ensureSeeded();
  const list = await readRaw();
  return list.find((d) => d.id === id) ? withRedactedSecrets(list.find((d) => d.id === id)!) : undefined;
}

// --- Internal API (secrets decrypted, for connectors) --------------------

async function getInternal(id: string): Promise<DataSource | undefined> {
  await ensureSeeded();
  const list = await readRaw();
  const ds = list.find((d) => d.id === id);
  return ds ? withDecryptedSecrets(ds) : undefined;
}

export async function getConnectorSource(id: string): Promise<DataSource | undefined> {
  return getInternal(id);
}

// --- Mutations ------------------------------------------------------------

export async function createDataSource(
  ds: DataSource
): Promise<DataSource> {
  return serialized(async () => {
    await ensureSeeded();
    const list = await readRaw();
    const now = Date.now();
    const record: StoredDataSource = {
      ...ds,
      id: ds.id || uid("ds"),
      createdAt: now,
      updatedAt: now,
    };
    list.unshift(record);
    await writeAll([withEncryptedSecrets(record), ...list.filter((d) => d.id !== record.id)]);
    return withRedactedSecrets(record);
  });
}

export async function updateDataSource(
  id: string,
  incoming: DataSource
): Promise<DataSource | undefined> {
  return serialized(async () => {
    await ensureSeeded();
    const list = await readRaw();
    const idx = list.findIndex((d) => d.id === id);
    if (idx < 0) return undefined;
    const existing = list[idx];

    // Preserve existing secret when the client sent the redacted sentinel.
    let merged: StoredDataSource = {
      ...existing,
      ...incoming,
      id,
      createdAt: existing.createdAt,
      updatedAt: Date.now(),
    };

    if (merged.type === "database") {
      const incomingPw = incoming.type === "database" ? incoming.config.password : "";
      if (!incomingPw || incomingPw === REDACTED) {
        merged = {
          ...merged,
          config: { ...merged.config, password: existing.type === "database" ? existing.config.password : "" },
        };
      }
    } else if (merged.type === "rest-api") {
      const incomingSecret = incoming.type === "rest-api" ? incoming.config.secret : "";
      if (!incomingSecret || incomingSecret === REDACTED) {
        merged = {
          ...merged,
          config: { ...merged.config, secret: existing.type === "rest-api" ? existing.config.secret : "" },
        };
      }
    }

    list[idx] = withEncryptedSecrets(merged);
    await writeAll(list);
    return withRedactedSecrets(merged);
  });
}

export async function deleteDataSource(id: string): Promise<boolean> {
  return serialized(async () => {
    await ensureSeeded();
    const list = await readRaw();
    const next = list.filter((d) => d.id !== id);
    if (next.length === list.length) return false;
    await writeAll(next);
    return true;
  });
}
