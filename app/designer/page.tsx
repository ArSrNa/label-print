"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowLeft,
  Barcode,
  Bold,
  Copy,
  Grid3x3,
  ImageIcon,
  Italic,
  Minus,
  Plus,
  Printer,
  QrCode,
  Save,
  Square,
  Trash2,
  Type,
  ZoomIn,
  ZoomOut,
} from "lucide-react";

import { LabelCanvas } from "@/components/label-canvas";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { Textarea } from "@/components/ui/textarea";
import {
  DPI_OPTIONS,
  LABEL_PRESETS,
} from "@/lib/label-presets";
import type {
  BarcodeFormat,
  ElementType,
  LabelElement,
  LabelTemplate,
  TextElement,
} from "@/lib/types";
import {
  createBlankTemplate,
  getTemplate,
  makeElement,
  saveTemplate,
  uid,
} from "@/lib/store";

const PALETTE: { type: ElementType; label: string; icon: React.ElementType }[] =
  [
    { type: "text", label: "文本", icon: Type },
    { type: "barcode", label: "条码", icon: Barcode },
    { type: "qrcode", label: "二维码", icon: QrCode },
    { type: "image", label: "图片", icon: ImageIcon },
    { type: "rect", label: "矩形", icon: Square },
    { type: "line", label: "线条", icon: Minus },
  ];

function fitZoom(t: LabelTemplate) {
  return Math.min(520 / t.width, 560 / t.height, 8);
}

function Designer() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const id = searchParams.get("id");

  const [template, setTemplate] = useState<LabelTemplate | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [zoom, setZoom] = useState(4);
  const [showGrid, setShowGrid] = useState(true);
  const [newField, setNewField] = useState("");

  useEffect(() => {
    const t = id ? getTemplate(id) : null;
    const base = t ?? createBlankTemplate();
    setTemplate(base);
    setZoom(Math.round(fitZoom(base) * 10) / 10);
    setSelectedId(null);
  }, [id]);

  const selected = useMemo(
    () => template?.elements.find((e) => e.id === selectedId) ?? null,
    [template, selectedId]
  );

  function updateElement(elId: string, patch: Partial<LabelElement>) {
    setTemplate((t) =>
      t
        ? {
            ...t,
            elements: t.elements.map((e) =>
              e.id === elId ? ({ ...e, ...patch } as LabelElement) : e
            ),
          }
        : t
    );
  }

  function addElement(type: ElementType) {
    if (!template) return;
    const el = makeElement(type, {
      width: template.width,
      height: template.height,
    });
    setTemplate({ ...template, elements: [...template.elements, el] });
    setSelectedId(el.id);
  }

  function duplicateSelected() {
    if (!template || !selected) return;
    const copy = { ...selected, id: uid("el"), x: selected.x + 2, y: selected.y + 2 } as LabelElement;
    setTemplate({ ...template, elements: [...template.elements, copy] });
    setSelectedId(copy.id);
  }

  function deleteSelected() {
    if (!template || !selectedId) return;
    setTemplate({
      ...template,
      elements: template.elements.filter((e) => e.id !== selectedId),
    });
    setSelectedId(null);
  }

  function addField() {
    const name = newField.trim();
    if (!name || !template) return;
    if (template.fields.includes(name)) {
      setNewField("");
      return;
    }
    setTemplate({ ...template, fields: [...template.fields, name] });
    setNewField("");
  }

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA") return;
      if ((e.key === "Delete" || e.key === "Backspace") && selectedId) {
        e.preventDefault();
        deleteSelected();
      }
      if (e.key === "Escape") setSelectedId(null);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId, template]);

  if (!template) {
    return (
      <div className="text-muted-foreground p-8 text-sm">加载设计器…</div>
    );
  }

  return (
    <div className="flex h-[calc(100vh-3.5rem)] flex-col md:h-screen">
      {/* Top bar */}
      <header className="flex h-14 shrink-0 items-center gap-3 border-b bg-background px-4">
        <Button asChild variant="ghost" size="icon">
          <Link href="/templates" aria-label="返回">
            <ArrowLeft />
          </Link>
        </Button>
        <Input
          value={template.name}
          onChange={(e) => setTemplate({ ...template, name: e.target.value })}
          className="h-8 max-w-64"
        />
        <Badge variant="secondary" className="hidden sm:inline-flex">
          {template.width} × {template.height} mm
        </Badge>
        <div className="ml-auto flex items-center gap-2">
          <Button asChild variant="outline" size="sm">
            <Link href={`/print?id=${template.id}`}>
              <Printer /> 打印
            </Link>
          </Button>
          <Button
            size="sm"
            onClick={() => {
              saveTemplate(template);
              router.push("/templates");
            }}
          >
            <Save /> 保存
          </Button>
        </div>
      </header>

      <div className="flex min-h-0 flex-1">
        {/* Left panel */}
        <aside className="hidden w-64 shrink-0 flex-col gap-6 overflow-y-auto border-r bg-background p-4 lg:flex">
          <section className="space-y-3">
            <SectionTitle>添加元素</SectionTitle>
            <div className="grid grid-cols-3 gap-2">
              {PALETTE.map((p) => {
                const Icon = p.icon;
                return (
                  <Button
                    key={p.type}
                    variant="outline"
                    className="flex-col h-auto py-2 text-xs"
                    onClick={() => addElement(p.type)}
                  >
                    <Icon className="size-4" />
                    {p.label}
                  </Button>
                );
              })}
            </div>
          </section>

          <Separator />

          <section className="space-y-3">
            <SectionTitle>标签设置</SectionTitle>
            <Field label="尺寸预设">
              <Select
                value={LABEL_PRESETS.find(
                  (p) => p.width === template.width && p.height === template.height
                )?.name ?? "__custom"}
                onValueChange={(v) => {
                  const p = LABEL_PRESETS.find((x) => x.name === v);
                  if (p)
                    setTemplate({ ...template, width: p.width, height: p.height });
                }}
              >
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {LABEL_PRESETS.map((p) => (
                    <SelectItem key={p.name} value={p.name}>
                      {p.name}
                    </SelectItem>
                  ))}
                  <SelectItem value="__custom">自定义</SelectItem>
                </SelectContent>
              </Select>
            </Field>
            <div className="grid grid-cols-2 gap-2">
              <Field label="宽 (mm)">
                <Input
                  type="number"
                  step="1"
                  value={template.width}
                  onChange={(e) =>
                    setTemplate({
                      ...template,
                      width: parseFloat(e.target.value) || 1,
                    })
                  }
                />
              </Field>
              <Field label="高 (mm)">
                <Input
                  type="number"
                  step="1"
                  value={template.height}
                  onChange={(e) =>
                    setTemplate({
                      ...template,
                      height: parseFloat(e.target.value) || 1,
                    })
                  }
                />
              </Field>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <Field label="DPI">
                <Select
                  value={String(template.dpi)}
                  onValueChange={(v) =>
                    setTemplate({ ...template, dpi: parseInt(v, 10) })
                  }
                >
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {DPI_OPTIONS.map((d) => (
                      <SelectItem key={d} value={String(d)}>
                        {d}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
              <Field label="边距 (mm)">
                <Input
                  type="number"
                  step="0.5"
                  value={template.margin}
                  onChange={(e) =>
                    setTemplate({
                      ...template,
                      margin: parseFloat(e.target.value) || 0,
                    })
                  }
                />
              </Field>
            </div>
          </section>

          <Separator />

          <section className="space-y-3">
            <SectionTitle>数据字段</SectionTitle>
            <p className="text-muted-foreground text-xs">
              声明可绑定到元素的字段名（来自数据源）。
            </p>
            <div className="flex gap-2">
              <Input
                value={newField}
                placeholder="例如 sku"
                onChange={(e) => setNewField(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && addField()}
              />
              <Button size="icon" onClick={addField} aria-label="添加字段">
                <Plus />
              </Button>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {template.fields.length === 0 && (
                <span className="text-muted-foreground text-xs">暂无字段</span>
              )}
              {template.fields.map((f) => (
                <Badge
                  key={f}
                  variant="secondary"
                  className="gap-1 font-normal"
                >
                  {f}
                  <button
                    onClick={() =>
                      setTemplate({
                        ...template,
                        fields: template.fields.filter((x) => x !== f),
                      })
                    }
                    className="hover:text-destructive"
                    aria-label={`删除字段 ${f}`}
                  >
                    ×
                  </button>
                </Badge>
              ))}
            </div>
          </section>
        </aside>

        {/* Canvas area */}
        <main className="bg-muted/30 flex min-w-0 flex-1 flex-col">
          <div className="flex h-10 shrink-0 items-center gap-2 border-b bg-background px-3">
            <Button
              variant="ghost"
              size="icon"
              className="size-8"
              onClick={() => setZoom((z) => Math.max(1, +(z - 0.5).toFixed(1)))}
              aria-label="缩小"
            >
              <ZoomOut />
            </Button>
            <span className="text-muted-foreground w-12 text-center text-xs tabular-nums">
              {Math.round(zoom * 25)}%
            </span>
            <Button
              variant="ghost"
              size="icon"
              className="size-8"
              onClick={() => setZoom((z) => Math.min(12, +(z + 0.5).toFixed(1)))}
              aria-label="放大"
            >
              <ZoomIn />
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className="h-8"
              onClick={() => setZoom(+(fitZoom(template).toFixed(1)))}
            >
              适应
            </Button>
            <Separator orientation="vertical" className="mx-1 h-5" />
            <Button
              variant={showGrid ? "secondary" : "ghost"}
              size="sm"
              className="h-8"
              onClick={() => setShowGrid((s) => !s)}
            >
              <Grid3x3 /> 网格
            </Button>
            <span className="text-muted-foreground ml-auto hidden text-xs md:block">
              选中元素后可拖动移动、拖动右下角缩放，Delete 删除
            </span>
          </div>
          <div className="flex min-h-0 flex-1 items-start justify-center overflow-auto p-8">
            <LabelCanvas
              template={template}
              scale={zoom}
              selectedId={selectedId}
              onSelect={setSelectedId}
              onMoveElement={(elId, x, y) => updateElement(elId, { x, y })}
              onResizeElement={(elId, width, height) =>
                updateElement(elId, { width, height })
              }
              showGrid={showGrid}
            />
          </div>
        </main>

        {/* Right panel */}
        <aside className="hidden w-72 shrink-0 overflow-y-auto border-l bg-background p-4 xl:block">
          <SectionTitle>属性</SectionTitle>
          {!selected ? (
            <div className="text-muted-foreground mt-6 rounded-md border border-dashed py-10 text-center text-sm">
              选择一个元素以编辑属性
            </div>
          ) : (
            <PropertiesPanel
              element={selected}
              fields={template.fields}
              updateElement={updateElement}
              onDuplicate={duplicateSelected}
              onDelete={deleteSelected}
            />
          )}
        </aside>
      </div>
    </div>
  );
}

function SectionTitle({ children }: { children: React.ReactNode }) {
  return (
    <h3 className="text-muted-foreground text-xs font-semibold tracking-wide uppercase">
      {children}
    </h3>
  );
}

function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <Label className="text-xs">{label}</Label>
      {children}
    </div>
  );
}

function NumberField({
  label,
  value,
  onChange,
  step = 0.1,
}: {
  label: string;
  value: number;
  onChange: (v: number) => void;
  step?: number;
}) {
  return (
    <Field label={label}>
      <Input
        type="number"
        step={step}
        value={value}
        onChange={(e) => onChange(e.target.value === "" ? 0 : parseFloat(e.target.value))}
      />
    </Field>
  );
}

function ColorField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <Field label={label}>
      <div className="flex gap-2">
        <input
          type="color"
          value={value === "transparent" ? "#ffffff" : value}
          onChange={(e) => onChange(e.target.value)}
          className="h-9 w-12 shrink-0 cursor-pointer rounded-md border bg-transparent p-1"
        />
        <Input value={value} onChange={(e) => onChange(e.target.value)} />
      </div>
    </Field>
  );
}

function FieldBindingSelect({
  value,
  fields,
  onChange,
}: {
  value: string | undefined;
  fields: string[];
  onChange: (v: string | undefined) => void;
}) {
  return (
    <Select
      value={value ?? "__static__"}
      onValueChange={(v) => onChange(v === "__static__" ? undefined : v)}
    >
      <SelectTrigger className="w-full">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="__static__">静态值（不绑定）</SelectItem>
        {fields.map((f) => (
          <SelectItem key={f} value={f}>
            {f}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

function PropertiesPanel({
  element: el,
  fields,
  updateElement,
  onDuplicate,
  onDelete,
}: {
  element: LabelElement;
  fields: string[];
  updateElement: (id: string, patch: Partial<LabelElement>) => void;
  onDuplicate: () => void;
  onDelete: () => void;
}) {
  return (
    <div className="mt-3 space-y-5">
      <div className="flex items-center justify-between">
        <Badge variant="outline" className="capitalize">
          {el.type === "qrcode" ? "二维码" : el.type === "barcode" ? "条码" : el.type}
        </Badge>
        <div className="flex gap-1">
          <Button variant="ghost" size="icon" className="size-8" onClick={onDuplicate}>
            <Copy />
          </Button>
          <Button variant="ghost" size="icon" className="size-8 text-destructive" onClick={onDelete}>
            <Trash2 />
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <NumberField label="X (mm)" value={el.x} onChange={(v) => updateElement(el.id, { x: v })} />
        <NumberField label="Y (mm)" value={el.y} onChange={(v) => updateElement(el.id, { y: v })} />
        <NumberField label="宽 (mm)" value={el.width} onChange={(v) => updateElement(el.id, { width: v })} />
        <NumberField label="高 (mm)" value={el.height} onChange={(v) => updateElement(el.id, { height: v })} />
      </div>

      <Separator />

      {el.type === "text" && (
        <div className="space-y-4">
          <Field label="绑定字段">
            <FieldBindingSelect value={el.field} fields={fields} onChange={(v) => updateElement(el.id, { field: v })} />
          </Field>
          <Field label="文本内容（静态/回退）">
            <Textarea
              value={el.content}
              onChange={(e) => updateElement(el.id, { content: e.target.value })}
              className="min-h-20"
            />
          </Field>
          <NumberField label="字号 (pt)" value={el.fontSize} step={0.5} onChange={(v) => updateElement(el.id, { fontSize: v })} />
          <Field label="样式">
            <div className="flex gap-2">
              <Button
                variant={el.fontWeight === "bold" ? "default" : "outline"}
                size="icon"
                className="size-9"
                onClick={() =>
                  updateElement(el.id, {
                    fontWeight: el.fontWeight === "bold" ? "normal" : "bold",
                  })
                }
              >
                <Bold />
              </Button>
              <Button
                variant={el.fontStyle === "italic" ? "default" : "outline"}
                size="icon"
                className="size-9"
                onClick={() =>
                  updateElement(el.id, {
                    fontStyle: el.fontStyle === "italic" ? "normal" : "italic",
                  })
                }
              >
                <Italic />
              </Button>
            </div>
          </Field>
          <Field label="水平对齐">
            <div className="grid grid-cols-3 gap-1">
              {(["left", "center", "right"] as const).map((a) => {
                const Icon = a === "left" ? AlignLeft : a === "center" ? AlignCenter : AlignRight;
                return (
                  <Button
                    key={a}
                    variant={el.align === a ? "default" : "outline"}
                    size="icon"
                    className="h-9"
                    onClick={() => updateElement(el.id, { align: a })}
                  >
                    <Icon />
                  </Button>
                );
              })}
            </div>
          </Field>
          <Field label="垂直对齐">
            <Select
              value={el.verticalAlign}
              onValueChange={(v) => updateElement(el.id, { verticalAlign: v as TextElement["verticalAlign"] })}
            >
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="top">顶部</SelectItem>
                <SelectItem value="middle">居中</SelectItem>
                <SelectItem value="bottom">底部</SelectItem>
              </SelectContent>
            </Select>
          </Field>
          <ColorField label="颜色" value={el.color} onChange={(v) => updateElement(el.id, { color: v })} />
        </div>
      )}

      {el.type === "barcode" && (
        <div className="space-y-4">
          <Field label="绑定字段">
            <FieldBindingSelect value={el.field} fields={fields} onChange={(v) => updateElement(el.id, { field: v })} />
          </Field>
          <Field label="静态值（回退）">
            <Input value={el.staticValue ?? ""} onChange={(e) => updateElement(el.id, { staticValue: e.target.value })} />
          </Field>
          <Field label="条码格式">
            <Select value={el.format} onValueChange={(v) => updateElement(el.id, { format: v as BarcodeFormat })}>
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {(["CODE128", "EAN13", "EAN8", "CODE39", "UPC"] as BarcodeFormat[]).map((f) => (
                  <SelectItem key={f} value={f}>{f}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
        </div>
      )}

      {el.type === "qrcode" && (
        <div className="space-y-4">
          <Field label="绑定字段">
            <FieldBindingSelect value={el.field} fields={fields} onChange={(v) => updateElement(el.id, { field: v })} />
          </Field>
          <Field label="静态值（回退）">
            <Input value={el.staticValue ?? ""} onChange={(e) => updateElement(el.id, { staticValue: e.target.value })} />
          </Field>
        </div>
      )}

      {el.type === "image" && (
        <div className="space-y-4">
          <Field label="绑定字段（图片地址）">
            <FieldBindingSelect value={el.field} fields={fields} onChange={(v) => updateElement(el.id, { field: v })} />
          </Field>
          <Field label="图片地址（静态）">
            <Input value={el.src ?? ""} onChange={(e) => updateElement(el.id, { src: e.target.value })} placeholder="https://..." />
          </Field>
          <Field label="适配方式">
            <Select value={el.fit} onValueChange={(v) => updateElement(el.id, { fit: v as "contain" | "cover" | "fill" })}>
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="contain">包含</SelectItem>
                <SelectItem value="cover">填充</SelectItem>
                <SelectItem value="fill">拉伸</SelectItem>
              </SelectContent>
            </Select>
          </Field>
        </div>
      )}

      {el.type === "rect" && (
        <div className="space-y-4">
          <NumberField label="边框宽度 (mm)" value={el.borderWidth} step={0.1} onChange={(v) => updateElement(el.id, { borderWidth: v })} />
          <ColorField label="边框颜色" value={el.borderColor} onChange={(v) => updateElement(el.id, { borderColor: v })} />
          <ColorField label="填充颜色" value={el.fill} onChange={(v) => updateElement(el.id, { fill: v })} />
          <NumberField label="圆角 (mm)" value={el.radius} step={0.5} onChange={(v) => updateElement(el.id, { radius: v })} />
        </div>
      )}

      {el.type === "line" && (
        <div className="space-y-4">
          <NumberField label="线宽 (mm)" value={el.borderWidth} step={0.1} onChange={(v) => updateElement(el.id, { borderWidth: v })} />
          <ColorField label="颜色" value={el.borderColor} onChange={(v) => updateElement(el.id, { borderColor: v })} />
        </div>
      )}
    </div>
  );
}

export default function Page() {
  return (
    <Suspense
      fallback={
        <div className="text-muted-foreground p-8 text-sm">加载设计器…</div>
      }
    >
      <Designer />
    </Suspense>
  );
}
