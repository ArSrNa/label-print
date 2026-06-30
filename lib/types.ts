// Core domain types for the label printing system.

export type Unit = "mm" | "in";

export type ElementType =
  | "text"
  | "barcode"
  | "qrcode"
  | "image"
  | "rect"
  | "line";

export interface BaseElement {
  id: string;
  type: ElementType;
  /** Position from the left edge, in mm. */
  x: number;
  /** Position from the top edge, in mm. */
  y: number;
  /** Width in mm. */
  width: number;
  /** Height in mm. */
  height: number;
  /** Rotation in degrees. */
  rotation?: number;
}

export interface TextElement extends BaseElement {
  type: "text";
  /** Static text shown when no field is bound. */
  content: string;
  /** Data field name to bind. When set, print data overrides content. */
  field?: string;
  fontSize: number; // pt
  fontWeight: "normal" | "bold";
  fontStyle: "normal" | "italic";
  align: "left" | "center" | "right";
  verticalAlign: "top" | "middle" | "bottom";
  color: string;
}

export type BarcodeFormat = "CODE128" | "EAN13" | "EAN8" | "CODE39" | "UPC";

export interface BarcodeElement extends BaseElement {
  type: "barcode";
  format: BarcodeFormat;
  field?: string;
  staticValue?: string;
}

export interface QrCodeElement extends BaseElement {
  type: "qrcode";
  field?: string;
  staticValue?: string;
}

export interface ImageElement extends BaseElement {
  type: "image";
  src?: string;
  field?: string;
  fit: "contain" | "cover" | "fill";
}

export interface RectElement extends BaseElement {
  type: "rect";
  borderWidth: number;
  borderColor: string;
  fill: string;
  radius: number;
}

export interface LineElement extends BaseElement {
  type: "line";
  borderWidth: number;
  borderColor: string;
}

export type LabelElement =
  | TextElement
  | BarcodeElement
  | QrCodeElement
  | ImageElement
  | RectElement
  | LineElement;

export interface LabelTemplate {
  id: string;
  name: string;
  width: number; // mm
  height: number; // mm
  unit: Unit;
  dpi: number;
  margin: number; // mm safe margin
  elements: LabelElement[];
  /** Declared data field names available for binding. */
  fields: string[];
  createdAt: number;
  updatedAt: number;
}

export type DataSourceType = "database" | "rest-api" | "file" | "manual";

export type DataSourceStatus = "connected" | "draft" | "error";

export interface DataSourceBase {
  id: string;
  name: string;
  type: DataSourceType;
  status: DataSourceStatus;
  fields: string[];
  rowCount?: number;
  createdAt: number;
  updatedAt: number;
}

export interface DatabaseConfig {
  dialect: "postgres" | "mysql" | "sqlite";
  host: string;
  port: number;
  database: string;
  username: string;
  /** Stored encrypted in a real implementation. */
  password: string;
  /** Table name or SQL query. */
  tableOrSql: string;
  isSql: boolean;
}

export interface RestApiConfig {
  method: "GET" | "POST";
  url: string;
  headers: string; // JSON string
  body: string; // JSON string
  /** Dot-path into the response, e.g. "data.items". */
  dataPath: string;
  authType: "none" | "bearer" | "basic" | "api-key";
  /** Token / api key / password depending on authType. */
  secret: string;
  username?: string;
}

export interface FileConfig {
  fileType: "csv" | "xlsx";
  fileName: string;
  sheet?: string;
  delimiter: string;
  hasHeader: boolean;
}

export interface ManualConfig {
  rows: Record<string, string>[];
}

export type DataSource =
  | (DataSourceBase & { type: "database"; config: DatabaseConfig })
  | (DataSourceBase & { type: "rest-api"; config: RestApiConfig })
  | (DataSourceBase & { type: "file"; config: FileConfig })
  | (DataSourceBase & { type: "manual"; config: ManualConfig });

/** A single data record used to fill a label at preview/print time. */
export type DataRecord = Record<string, string | number | null | undefined>;
