"use client";

import * as React from "react";
import { ImageIcon } from "lucide-react";

import type {
  BarcodeElement,
  DataRecord,
  ImageElement,
  LabelElement,
  LabelTemplate,
  QrCodeElement,
  RectElement,
  TextElement,
} from "@/lib/types";
import { cn } from "@/lib/utils";

const PT_TO_MM = 25.4 / 72;

function round1(n: number) {
  return Math.round(n * 10) / 10;
}

function hashStr(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function resolveFieldValue(
  field: string | undefined,
  fallback: string | undefined,
  data?: DataRecord | null
): { value: string; isPlaceholder: boolean } {
  if (field) {
    if (data && data[field] != null && data[field] !== "")
      return { value: String(data[field]), isPlaceholder: false };
    return { value: `{{${field}}}`, isPlaceholder: true };
  }
  return { value: fallback ?? "", isPlaceholder: false };
}

function BarcodeGraphic({ value }: { value: string }) {
  const bars = React.useMemo(() => {
    let seed = hashStr(value || "000000") || 1;
    const out: React.ReactElement[] = [];
    let x = 0;
    let i = 0;
    while (x < 100) {
      seed = (seed * 1103515245 + 12345) & 0x7fffffff;
      const w = 1 + (seed % 3);
      const wScaled = w * 1.8;
      if (i % 2 === 0) {
        out.push(
          <rect key={i} x={x} y={0} width={wScaled} height={30} fill="#000" />
        );
      }
      x += wScaled + 1.6;
      i++;
    }
    return out;
  }, [value]);

  return (
    <svg
      viewBox="0 0 100 40"
      preserveAspectRatio="none"
      width="100%"
      height="100%"
      className="block"
    >
      {bars}
    </svg>
  );
}

function QrCodeGraphic({ value, n = 11 }: { value: string; n?: number }) {
  const cells = React.useMemo(() => {
    let x = hashStr(value || "qr") || 1;
    const arr: boolean[] = [];
    for (let i = 0; i < n * n; i++) {
      x ^= x << 13;
      x ^= x >>> 17;
      x ^= x << 5;
      x >>>= 0;
      arr.push((x & 1) === 1);
    }
    // finder patterns in three corners for a QR-ish look
    const set = (r: number, c: number, on: boolean) => {
      if (r >= 0 && r < n && c >= 0 && c < n) arr[r * n + c] = on;
    };
    const finder = (or: number, oc: number) => {
      for (let r = -1; r <= 4; r++) {
        for (let c = -1; c <= 4; c++) {
          const on = r === -1 || r === 4 || c === -1 || c === 4 ? false : r === 0 || r === 3 || c === 0 || c === 3;
          set(or + r, oc + c, on || (r >= 1 && r <= 2 && c >= 1 && c <= 2));
        }
      }
    };
    finder(0, 0);
    finder(0, n - 4);
    finder(n - 4, 0);
    return arr;
  }, [value, n]);

  return (
    <div
      className="grid h-full w-full bg-white p-[6%]"
      style={{
        gridTemplateColumns: `repeat(${n}, 1fr)`,
        gridTemplateRows: `repeat(${n}, 1fr)`,
        gap: 0,
      }}
    >
      {cells.map((on, i) => (
        <div key={i} style={{ background: on ? "#000" : "#fff" }} />
      ))}
    </div>
  );
}

interface ElementViewProps {
  el: LabelElement;
  scale: number;
  data?: DataRecord | null;
  selected: boolean;
  readonly: boolean;
  onStartDrag: (
    e: React.PointerEvent,
    el: LabelElement,
    mode: "move" | "resize"
  ) => void;
}

function ElementView({
  el,
  scale,
  data,
  selected,
  readonly,
  onStartDrag,
}: ElementViewProps) {
  const baseStyle: React.CSSProperties = {
    left: el.x * scale,
    top: el.y * scale,
    width: el.width * scale,
    height: el.height * scale,
  };

  let content: React.ReactNode = null;

  if (el.type === "text") {
    const { value: text, isPlaceholder } = resolveFieldValue(
      el.field,
      el.content,
      data
    );
    const justify =
      el.verticalAlign === "middle"
        ? "center"
        : el.verticalAlign === "bottom"
          ? "flex-end"
          : "flex-start";
    content = (
      <div
        className="absolute flex flex-col"
        style={{
          ...baseStyle,
          justifyContent: justify,
          color: el.color,
        }}
      >
        <span
          className="w-full leading-tight"
          style={{
            fontSize: el.fontSize * PT_TO_MM * scale,
            fontWeight: el.fontWeight,
            fontStyle: el.fontStyle,
            textAlign: el.align,
            whiteSpace: "pre-wrap",
            wordBreak: "break-word",
            ...(isPlaceholder
              ? { color: "#9ca3af", fontStyle: "italic" }
              : null),
          }}
        >
          {text}
        </span>
      </div>
    );
  } else if (el.type === "barcode") {
    const { value } = resolveFieldValue(el.field, el.staticValue, data);
    const valuePx = Math.max(6, el.height * scale * 0.2);
    content = (
      <div className="absolute flex flex-col" style={baseStyle}>
        <div className="min-h-0 flex-1">
          <BarcodeGraphic value={value} />
        </div>
        <div
          className="truncate text-center font-mono text-black"
          style={{ fontSize: valuePx, lineHeight: 1.1 }}
        >
          {value}
        </div>
      </div>
    );
  } else if (el.type === "qrcode") {
    const { value } = resolveFieldValue(el.field, el.staticValue, data);
    content = (
      <div className="absolute" style={baseStyle}>
        <QrCodeGraphic value={value} />
      </div>
    );
  } else if (el.type === "image") {
    const { value } = resolveFieldValue(el.field, el.src, data);
    const fitClass =
      el.fit === "cover"
        ? "object-cover"
        : el.fit === "fill"
          ? "object-fill"
          : "object-contain";
    content = (
      <div
        className="absolute flex items-center justify-center border border-dashed border-zinc-300 bg-zinc-50"
        style={baseStyle}
      >
        {value ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={value} alt="" className={`h-full w-full ${fitClass}`} />
        ) : (
          <ImageIcon className="text-zinc-300" style={{ width: "40%" }} />
        )}
      </div>
    );
  } else if (el.type === "rect") {
    content = (
      <div
        className="absolute"
        style={{
          ...baseStyle,
          border: `${el.borderWidth * scale}px solid ${el.borderColor}`,
          borderRadius: el.radius * scale,
          background: el.fill === "transparent" ? undefined : el.fill,
        }}
      />
    );
  } else if (el.type === "line") {
    content = (
      <div
        className="absolute"
        style={{
          left: el.x * scale,
          top: el.y * scale,
          width: el.width * scale,
          height: 0,
          borderTop: `${el.borderWidth * scale}px solid ${el.borderColor}`,
        }}
      />
    );
  }

  return (
    <div
      className="absolute"
      style={{ left: 0, top: 0, width: 0, height: 0 }}
      aria-hidden
    >
      <div
        onPointerDown={(e) => !readonly && onStartDrag(e, el, "move")}
        className={cn(
          "absolute touch-none select-none",
          readonly ? "cursor-default" : "cursor-move",
          selected && "outline outline-1 outline-blue-500"
        )}
        style={baseStyle}
      >
        {content}
      </div>
      {selected && !readonly && (
        <div
          onPointerDown={(e) => {
            e.stopPropagation();
            onStartDrag(e, el, "resize");
          }}
          className="absolute touch-none"
          style={{
            left: (el.x + el.width) * scale - 5,
            top: (el.y + el.height) * scale - 5,
            width: 10,
            height: 10,
            background: "#fff",
            border: "1.5px solid #2563eb",
            borderRadius: 2,
            cursor: "nwse-resize",
          }}
        />
      )}
    </div>
  );
}

interface LabelCanvasProps {
  template: LabelTemplate;
  scale: number; // px per mm
  selectedId?: string | null;
  onSelect?: (id: string | null) => void;
  onMoveElement?: (id: string, x: number, y: number) => void;
  onResizeElement?: (id: string, width: number, height: number) => void;
  data?: DataRecord | null;
  readonly?: boolean;
  showGrid?: boolean;
  className?: string;
}

export function LabelCanvas({
  template,
  scale,
  selectedId,
  onSelect,
  onMoveElement,
  onResizeElement,
  data,
  readonly = false,
  showGrid = false,
  className,
}: LabelCanvasProps) {
  const W = template.width * scale;
  const H = template.height * scale;
  const dragRef = React.useRef<{
    id: string;
    mode: "move" | "resize";
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    origW: number;
    origH: number;
    pointerId: number;
    target: Element;
  } | null>(null);

  function startDrag(
    e: React.PointerEvent,
    el: LabelElement,
    mode: "move" | "resize"
  ) {
    if (readonly) return;
    onSelect?.(el.id);
    (e.currentTarget as Element).setPointerCapture?.(e.pointerId);
    dragRef.current = {
      id: el.id,
      mode,
      startX: e.clientX,
      startY: e.clientY,
      origX: el.x,
      origY: el.y,
      origW: el.width,
      origH: el.height,
      pointerId: e.pointerId,
      target: e.currentTarget as Element,
    };
  }

  function handleMove(e: React.PointerEvent) {
    const d = dragRef.current;
    if (!d) return;
    const dxmm = (e.clientX - d.startX) / scale;
    const dymm = (e.clientY - d.startY) / scale;
    if (d.mode === "move") {
      onMoveElement?.(d.id, round1(d.origX + dxmm), round1(d.origY + dymm));
    } else {
      onResizeElement?.(
        d.id,
        Math.max(2, round1(d.origW + dxmm)),
        Math.max(1, round1(d.origH + dymm))
      );
    }
  }

  function handleUp(e: React.PointerEvent) {
    const d = dragRef.current;
    if (d) {
      try {
        d.target.releasePointerCapture?.(d.pointerId);
      } catch {
        /* noop */
      }
    }
    dragRef.current = null;
  }

  return (
    <div
      className={cn("relative bg-white shadow-sm", className)}
      style={{
        width: W,
        height: H,
        touchAction: "none",
      }}
      onPointerDown={() => {
        if (!readonly) onSelect?.(null);
      }}
      onPointerMove={handleMove}
      onPointerUp={handleUp}
      onPointerCancel={handleUp}
    >
      {showGrid && (
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            backgroundImage:
              "linear-gradient(to right, rgba(0,0,0,0.05) 1px, transparent 1px), linear-gradient(to bottom, rgba(0,0,0,0.05) 1px, transparent 1px)",
            backgroundSize: `${5 * scale}px ${5 * scale}px`,
          }}
        />
      )}
      {template.margin > 0 && (
        <div
          className="pointer-events-none absolute border border-dashed border-blue-200"
          style={{
            left: template.margin * scale,
            top: template.margin * scale,
            right: template.margin * scale,
            bottom: template.margin * scale,
          }}
        />
      )}
      {template.elements.map((el) => (
        <ElementView
          key={el.id}
          el={el}
          scale={scale}
          data={data}
          selected={el.id === selectedId}
          readonly={readonly}
          onStartDrag={startDrag}
        />
      ))}
    </div>
  );
}
