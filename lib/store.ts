"use client";

import { useSyncExternalStore } from "react";

import type {
  DataSource,
  DataSourceType,
  ElementType,
  LabelElement,
  LabelTemplate,
} from "./types";

const TEMPLATES_KEY = "label-print.templates.v1";
const SOURCES_KEY = "label-print.sources.v1";
const SEED_KEY = "label-print.seeded.v1";

const listeners = new Set<() => void>();

function emit() {
  for (const listener of listeners) listener();
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}

export function uid(prefix = "id"): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 9)}${Date.now()
    .toString(36)
    .slice(-4)}`;
}

const EMPTY_TEMPLATES: LabelTemplate[] = [];
const EMPTY_SOURCES: DataSource[] = [];

let templatesCache: LabelTemplate[] | null = null;
let sourcesCache: DataSource[] | null = null;

function isClient() {
  return typeof window !== "undefined";
}

function readTemplates(): LabelTemplate[] {
  if (!isClient()) return EMPTY_TEMPLATES;
  const raw = window.localStorage.getItem(TEMPLATES_KEY);
  return raw ? (JSON.parse(raw) as LabelTemplate[]) : [];
}

function writeTemplates(list: LabelTemplate[]) {
  window.localStorage.setItem(TEMPLATES_KEY, JSON.stringify(list));
  templatesCache = list;
  emit();
}

function readSources(): DataSource[] {
  if (!isClient()) return EMPTY_SOURCES;
  const raw = window.localStorage.getItem(SOURCES_KEY);
  return raw ? (JSON.parse(raw) as DataSource[]) : [];
}

function writeSources(list: DataSource[]) {
  window.localStorage.setItem(SOURCES_KEY, JSON.stringify(list));
  sourcesCache = list;
  emit();
}

function ensureSeeded() {
  if (!isClient()) return;
  if (window.localStorage.getItem(SEED_KEY)) return;
  window.localStorage.setItem(
    TEMPLATES_KEY,
    JSON.stringify(seedTemplates())
  );
  window.localStorage.setItem(SOURCES_KEY, JSON.stringify(seedSources()));
  window.localStorage.setItem(SEED_KEY, "1");
}

function getTemplatesSnapshot(): LabelTemplate[] {
  if (!isClient()) return EMPTY_TEMPLATES;
  if (templatesCache) return templatesCache;
  ensureSeeded();
  templatesCache = readTemplates();
  return templatesCache;
}

function getSourcesSnapshot(): DataSource[] {
  if (!isClient()) return EMPTY_SOURCES;
  if (sourcesCache) return sourcesCache;
  ensureSeeded();
  sourcesCache = readSources();
  return sourcesCache;
}

// --- Template CRUD -------------------------------------------------------

export function useTemplates(): LabelTemplate[] {
  return useSyncExternalStore(
    subscribe,
    getTemplatesSnapshot,
    () => EMPTY_TEMPLATES
  );
}

export function getTemplate(id: string): LabelTemplate | undefined {
  return readTemplates().find((t) => t.id === id);
}

export function saveTemplate(template: LabelTemplate) {
  const list = readTemplates();
  const idx = list.findIndex((t) => t.id === template.id);
  const now = Date.now();
  if (idx >= 0) {
    list[idx] = { ...template, updatedAt: now };
  } else {
    list.unshift({ ...template, createdAt: now, updatedAt: now });
  }
  writeTemplates(list);
}

export function deleteTemplate(id: string) {
  writeTemplates(readTemplates().filter((t) => t.id !== id));
}

export function duplicateTemplate(id: string): LabelTemplate | undefined {
  const src = getTemplate(id);
  if (!src) return undefined;
  const copy: LabelTemplate = {
    ...src,
    id: uid("tpl"),
    name: `${src.name} 副本`,
    elements: src.elements.map((e) => ({ ...e, id: uid("el") })),
    createdAt: Date.now(),
    updatedAt: Date.now(),
  };
  const list = readTemplates();
  list.unshift(copy);
  writeTemplates(list);
  return copy;
}

export function createBlankTemplate(): LabelTemplate {
  const now = Date.now();
  return {
    id: uid("tpl"),
    name: "未命名模板",
    width: 50,
    height: 30,
    unit: "mm",
    dpi: 203,
    margin: 2,
    elements: [],
    fields: [],
    createdAt: now,
    updatedAt: now,
  };
}

// --- Data source CRUD ----------------------------------------------------

export function useDataSources(): DataSource[] {
  return useSyncExternalStore(
    subscribe,
    getSourcesSnapshot,
    () => EMPTY_SOURCES
  );
}

export function getDataSource(id: string): DataSource | undefined {
  return readSources().find((s) => s.id === id);
}

export function saveDataSource(source: DataSource) {
  const list = readSources();
  const idx = list.findIndex((s) => s.id === source.id);
  const now = Date.now();
  if (idx >= 0) {
    list[idx] = { ...source, updatedAt: now };
  } else {
    list.unshift({ ...source, createdAt: now, updatedAt: now });
  }
  writeSources(list);
}

export function deleteDataSource(id: string) {
  writeSources(readSources().filter((s) => s.id !== id));
}

export function createBlankDataSource(type: DataSourceType): DataSource {
  const now = Date.now();
  const base = {
    id: uid("ds"),
    name: "新数据源",
    status: "draft" as const,
    fields: [] as string[],
    createdAt: now,
    updatedAt: now,
  };
  switch (type) {
    case "database":
      return {
        ...base,
        type: "database",
        config: {
          dialect: "postgres",
          host: "localhost",
          port: 5432,
          database: "",
          username: "",
          password: "",
          tableOrSql: "",
          isSql: false,
        },
      };
    case "rest-api":
      return {
        ...base,
        type: "rest-api",
        config: {
          method: "GET",
          url: "",
          headers: '{\n  "Content-Type": "application/json"\n}',
          body: "",
          dataPath: "data",
          authType: "none",
          secret: "",
          username: "",
        },
      };
    case "file":
      return {
        ...base,
        type: "file",
        config: {
          fileType: "csv",
          fileName: "",
          sheet: "",
          delimiter: ",",
          hasHeader: true,
        },
      };
    case "manual":
      return {
        ...base,
        type: "manual",
        config: { rows: [] },
      };
  }
}

// --- Element factory -----------------------------------------------------

export function makeElement(
  type: ElementType,
  label: { width: number; height: number }
): LabelElement {
  const id = uid("el");
  switch (type) {
    case "text":
      return {
        id,
        type: "text",
        x: 2,
        y: 2,
        width: Math.max(20, label.width - 4),
        height: 6,
        content: "文本",
        fontSize: 9,
        fontWeight: "normal",
        fontStyle: "normal",
        align: "left",
        verticalAlign: "top",
        color: "#000000",
      };
    case "barcode":
      return {
        id,
        type: "barcode",
        x: 2,
        y: 2,
        width: 40,
        height: 10,
        format: "CODE128",
        staticValue: "1234567890",
      };
    case "qrcode":
      return {
        id,
        type: "qrcode",
        x: 2,
        y: 2,
        width: 15,
        height: 15,
        staticValue: "https://example.com",
      };
    case "image":
      return {
        id,
        type: "image",
        x: 2,
        y: 2,
        width: 15,
        height: 15,
        fit: "contain",
      };
    case "rect":
      return {
        id,
        type: "rect",
        x: 2,
        y: 2,
        width: 20,
        height: 10,
        borderWidth: 0.3,
        borderColor: "#000000",
        fill: "transparent",
        radius: 0,
      };
    case "line":
      return {
        id,
        type: "line",
        x: 2,
        y: 2,
        width: 30,
        height: 0.3,
        borderWidth: 0.3,
        borderColor: "#000000",
      };
  }
}

// --- Seed data -----------------------------------------------------------

function seedTemplates(): LabelTemplate[] {
  const now = Date.now();
  const priceTag: LabelTemplate = {
    id: "tpl_price_tag",
    name: "商品价签 50×30",
    width: 50,
    height: 30,
    unit: "mm",
    dpi: 203,
    margin: 2,
    fields: ["store", "name", "price", "sku"],
    createdAt: now - 86400000,
    updatedAt: now - 3600000,
    elements: [
      {
        id: "el_1",
        type: "text",
        x: 2,
        y: 2,
        width: 46,
        height: 5,
        content: "示例门店",
        field: "store",
        fontSize: 7,
        fontWeight: "bold",
        fontStyle: "normal",
        align: "center",
        verticalAlign: "middle",
        color: "#000000",
      },
      {
        id: "el_2",
        type: "text",
        x: 2,
        y: 7,
        width: 46,
        height: 6,
        content: "商品名称",
        field: "name",
        fontSize: 9,
        fontWeight: "bold",
        fontStyle: "normal",
        align: "left",
        verticalAlign: "middle",
        color: "#000000",
      },
      {
        id: "el_3",
        type: "text",
        x: 2,
        y: 13,
        width: 30,
        height: 7,
        content: "¥0.00",
        field: "price",
        fontSize: 13,
        fontWeight: "bold",
        fontStyle: "normal",
        align: "left",
        verticalAlign: "middle",
        color: "#000000",
      },
      {
        id: "el_4",
        type: "barcode",
        x: 2,
        y: 22,
        width: 46,
        height: 6,
        format: "CODE128",
        field: "sku",
        staticValue: "6901234567890",
      },
    ],
  };

  const shipping: LabelTemplate = {
    id: "tpl_shipping",
    name: "物流面单 100×100",
    width: 100,
    height: 100,
    unit: "mm",
    dpi: 203,
    margin: 3,
    fields: [
      "sender",
      "senderAddr",
      "receiver",
      "receiverAddr",
      "trackingNo",
    ],
    createdAt: now - 172800000,
    updatedAt: now - 7200000,
    elements: [
      {
        id: "el_s1",
        type: "text",
        x: 3,
        y: 3,
        width: 94,
        height: 6,
        content: "物流面单",
        fontSize: 11,
        fontWeight: "bold",
        fontStyle: "normal",
        align: "center",
        verticalAlign: "middle",
        color: "#000000",
      },
      { id: "el_s2", type: "line", x: 3, y: 10, width: 94, height: 0.3, borderWidth: 0.3, borderColor: "#000000" },
      {
        id: "el_s3",
        type: "text",
        x: 3,
        y: 12,
        width: 20,
        height: 6,
        content: "寄件人",
        fontSize: 8,
        fontWeight: "bold",
        fontStyle: "normal",
        align: "left",
        verticalAlign: "middle",
        color: "#000000",
      },
      {
        id: "el_s4",
        type: "text",
        x: 22,
        y: 12,
        width: 75,
        height: 6,
        content: "张三",
        field: "sender",
        fontSize: 9,
        fontWeight: "normal",
        fontStyle: "normal",
        align: "left",
        verticalAlign: "middle",
        color: "#000000",
      },
      {
        id: "el_s5",
        type: "text",
        x: 3,
        y: 18,
        width: 94,
        height: 6,
        content: "寄件地址",
        field: "senderAddr",
        fontSize: 8,
        fontWeight: "normal",
        fontStyle: "normal",
        align: "left",
        verticalAlign: "middle",
        color: "#000000",
      },
      { id: "el_s6", type: "line", x: 3, y: 26, width: 94, height: 0.3, borderWidth: 0.3, borderColor: "#000000" },
      {
        id: "el_s7",
        type: "text",
        x: 3,
        y: 28,
        width: 20,
        height: 6,
        content: "收件人",
        fontSize: 8,
        fontWeight: "bold",
        fontStyle: "normal",
        align: "left",
        verticalAlign: "middle",
        color: "#000000",
      },
      {
        id: "el_s8",
        type: "text",
        x: 22,
        y: 28,
        width: 75,
        height: 6,
        content: "李四",
        field: "receiver",
        fontSize: 9,
        fontWeight: "normal",
        fontStyle: "normal",
        align: "left",
        verticalAlign: "middle",
        color: "#000000",
      },
      {
        id: "el_s9",
        type: "text",
        x: 3,
        y: 34,
        width: 94,
        height: 6,
        content: "收件地址",
        field: "receiverAddr",
        fontSize: 8,
        fontWeight: "normal",
        fontStyle: "normal",
        align: "left",
        verticalAlign: "middle",
        color: "#000000",
      },
      { id: "el_s10", type: "line", x: 3, y: 44, width: 94, height: 0.3, borderWidth: 0.3, borderColor: "#000000" },
      {
        id: "el_s11",
        type: "qrcode",
        x: 3,
        y: 48,
        width: 24,
        height: 24,
        field: "trackingNo",
        staticValue: "SF1234567890",
      },
      {
        id: "el_s12",
        type: "text",
        x: 30,
        y: 52,
        width: 67,
        height: 6,
        content: "运单号",
        fontSize: 8,
        fontWeight: "bold",
        fontStyle: "normal",
        align: "left",
        verticalAlign: "middle",
        color: "#000000",
      },
      {
        id: "el_s13",
        type: "text",
        x: 30,
        y: 58,
        width: 67,
        height: 7,
        content: "SF1234567890",
        field: "trackingNo",
        fontSize: 11,
        fontWeight: "bold",
        fontStyle: "normal",
        align: "left",
        verticalAlign: "middle",
        color: "#000000",
      },
      {
        id: "el_s14",
        type: "rect",
        x: 1.5,
        y: 1.5,
        width: 97,
        height: 97,
        borderWidth: 0.3,
        borderColor: "#000000",
        fill: "transparent",
        radius: 0,
      },
    ],
  };

  return [priceTag, shipping];
}

function seedSources(): DataSource[] {
  const now = Date.now();
  return [
    {
      id: "ds_products",
      name: "商品库存 (示例)",
      type: "manual",
      status: "connected",
      fields: ["name", "sku", "price", "store"],
      rowCount: 4,
      createdAt: now - 86400000,
      updatedAt: now - 3600000,
      config: {
        rows: [
          { name: "蓝牙耳机", sku: "6901234567890", price: "¥199.00", store: "数码旗舰店" },
          { name: "保温杯", sku: "6901111222233", price: "¥59.00", store: "生活馆" },
          { name: "记事本 A5", sku: "6903333444455", price: "¥18.00", store: "文具店" },
          { name: "充电器 65W", sku: "6905555666677", price: "¥89.00", store: "数码旗舰店" },
        ],
      },
    },
    {
      id: "ds_orders_api",
      name: "订单接口 (草稿)",
      type: "rest-api",
      status: "draft",
      fields: ["trackingNo", "sender", "senderAddr", "receiver", "receiverAddr"],
      createdAt: now - 172800000,
      updatedAt: now - 7200000,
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
}
