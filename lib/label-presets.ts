import type { Unit } from "./types";

export const MM_PER_IN = 25.4;

export interface LabelPreset {
  name: string;
  width: number;
  height: number;
}

export const LABEL_PRESETS: LabelPreset[] = [
  { name: "40 × 30 mm", width: 40, height: 30 },
  { name: "50 × 30 mm", width: 50, height: 30 },
  { name: "60 × 40 mm", width: 60, height: 40 },
  { name: "70 × 50 mm", width: 70, height: 50 },
  { name: "100 × 50 mm", width: 100, height: 50 },
  { name: "100 × 100 mm", width: 100, height: 100 },
  { name: "A4 (210 × 297 mm)", width: 210, height: 297 },
];

export const DPI_OPTIONS = [203, 300, 600];

/** Pixels per mm at a given DPI. */
export function pxPerMm(dpi: number): number {
  return dpi / MM_PER_IN;
}

export function mmToPx(mm: number, dpi: number): number {
  return (mm / MM_PER_IN) * dpi;
}

export function pxToMm(px: number, dpi: number): number {
  return (px / dpi) * MM_PER_IN;
}

/** Convert pt (font size) to px at a given DPI. 1pt = 1/72 inch. */
export function ptToPx(pt: number, dpi: number): number {
  return (pt / 72) * dpi;
}

export function convertLength(value: number, from: Unit, to: Unit): number {
  if (from === to) return value;
  return from === "mm" ? value / MM_PER_IN : value * MM_PER_IN;
}

export function formatMm(value: number): string {
  return `${value.toFixed(1)} mm`;
}

export const ELEMENT_TYPE_LABELS: Record<string, string> = {
  text: "文本",
  barcode: "条码",
  qrcode: "二维码",
  image: "图片",
  rect: "矩形",
  line: "线条",
};
