"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { AlertCircle, Printer, RefreshCw } from "lucide-react";

import { LabelCanvas } from "@/components/label-canvas";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useDataSources, useTemplates } from "@/lib/store";
import type { DataRecord, LabelTemplate } from "@/lib/types";

function PrintInner() {
  const searchParams = useSearchParams();
  const templates = useTemplates();
  const sources = useDataSources();

  const initialId = searchParams.get("id") ?? templates[0]?.id ?? "";
  const [templateId, setTemplateId] = useState(initialId);
  const [sourceId, setSourceId] = useState<string>("__none__");
  const [jsonText, setJsonText] = useState<string>("");
  const [copies, setCopies] = useState(1);

  useEffect(() => {
    if (!templateId && templates.length) setTemplateId(templates[0].id);
  }, [templates, templateId]);

  const template: LabelTemplate | undefined = useMemo(
    () => templates.find((t) => t.id === templateId),
    [templates, templateId]
  );

  // When a data source is selected, seed the JSON textarea with its rows.
  useEffect(() => {
    if (sourceId === "__none__") return;
    const src = sources.find((s) => s.id === sourceId);
    if (src && src.type === "manual" && src.config.rows.length > 0) {
      setJsonText(JSON.stringify(src.config.rows, null, 2));
    }
  }, [sourceId, sources]);

  const { records, error } = useMemo(() => {
    if (!jsonText.trim()) return { records: [] as DataRecord[], error: "" };
    try {
      const parsed = JSON.parse(jsonText);
      const arr = Array.isArray(parsed) ? parsed : [parsed];
      return { records: arr as DataRecord[], error: "" };
    } catch (e) {
      return { records: [] as DataRecord[], error: "JSON 格式错误，请检查" };
    }
  }, [jsonText]);

  const printRecords = useMemo(() => {
    const out: DataRecord[] = [];
    for (const r of records) {
      for (let i = 0; i < copies; i++) out.push(r);
    }
    return out;
  }, [records, copies]);

  if (templates.length === 0) {
    return (
      <div className="mx-auto w-full max-w-3xl p-8">
        <Card>
          <CardContent className="flex flex-col items-center gap-3 py-16 text-center">
            <AlertCircle className="text-muted-foreground size-8" />
            <p className="text-sm font-medium">还没有可用的标签模板</p>
            <Button asChild>
              <Link href="/designer">去创建模板</Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  const scale = Math.min(3, 240 / Math.max(template?.width ?? 50, template?.height ?? 50));

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6 p-6 print:max-w-none print:p-0 md:p-8">
      <header className="no-print flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight">打印预览</h1>
          <p className="text-muted-foreground text-sm">
            选择模板与数据，预览并打印标签。
          </p>
        </div>
        <Button onClick={() => window.print()} disabled={printRecords.length === 0}>
          <Printer /> 打印 ({printRecords.length})
        </Button>
      </header>

      <div className="no-print grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-1">
          <CardContent className="space-y-4">
            <div className="space-y-1.5">
              <Label>标签模板</Label>
              <Select value={templateId} onValueChange={setTemplateId}>
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {templates.map((t) => (
                    <SelectItem key={t.id} value={t.id}>
                      {t.name} ({t.width}×{t.height})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>数据源（可选）</Label>
              <Select value={sourceId} onValueChange={setSourceId}>
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__none__">不使用，手填 JSON</SelectItem>
                  {sources.map((s) => (
                    <SelectItem key={s.id} value={s.id}>
                      {s.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {sourceId !== "__none__" && (
                <p className="text-muted-foreground text-xs">
                  选中后会将数据源记录填入下方 JSON（当前仅「手动录入」类型有本地数据；其他类型需后端连接器）。
                </p>
              )}
            </div>
            <div className="space-y-1.5">
              <Label>每条打印份数</Label>
              <Select value={String(copies)} onValueChange={(v) => setCopies(parseInt(v, 10))}>
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {[1, 2, 3, 4, 5, 10].map((n) => (
                    <SelectItem key={n} value={String(n)}>
                      {n} 份
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardContent className="space-y-3">
            <div className="flex items-center justify-between">
              <Label>数据记录 (JSON 数组)</Label>
              <div className="flex items-center gap-2">
                {template && template.fields.length > 0 && (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-7 text-xs"
                    onClick={() =>
                      setJsonText(
                        JSON.stringify(
                          [Object.fromEntries(template.fields.map((f) => [f, ""]))],
                          null,
                          2
                        )
                      )
                    }
                  >
                    <RefreshCw /> 按字段生成示例
                  </Button>
                )}
              </div>
            </div>
            <Textarea
              value={jsonText}
              onChange={(e) => setJsonText(e.target.value)}
              placeholder={
                template
                  ? `[\n  { "${template.fields[0] ?? "field"}": "值" }\n]`
                  : "[]"
              }
              className="min-h-56 font-mono text-xs"
            />
            {error ? (
              <p className="flex items-center gap-1.5 text-destructive text-xs">
                <AlertCircle className="size-3.5" /> {error}
              </p>
            ) : (
              <p className="text-muted-foreground text-xs">
                共 {records.length} 条记录 × {copies} 份 = {printRecords.length} 个标签
                {template && template.fields.length > 0 && (
                  <>
                    {" "}· 可用字段：
                    {template.fields.map((f) => (
                      <Badge key={f} variant="outline" className="mx-0.5 font-normal">
                        {f}
                      </Badge>
                    ))}
                  </>
                )}
              </p>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="no-print">
        <h2 className="text-muted-foreground mb-3 text-xs font-semibold tracking-wide uppercase">
          预览
        </h2>
      </div>

      {printRecords.length === 0 ? (
        <div className="text-muted-foreground no-print rounded-md border border-dashed py-16 text-center text-sm">
          填入数据记录后此处显示预览
        </div>
      ) : (
        <div className="print-area flex flex-wrap gap-3">
          {printRecords.map((rec, i) => (
            <div
              key={i}
              className="break-inside-avoid rounded-sm border bg-white p-1 shadow-sm print:border-0 print:p-0 print:shadow-none"
            >
              {template && (
                <LabelCanvas template={template} scale={scale} data={rec} readonly />
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function Page() {
  return (
    <Suspense
      fallback={<div className="text-muted-foreground p-8 text-sm">加载…</div>}
    >
      <PrintInner />
    </Suspense>
  );
}
