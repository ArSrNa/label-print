"use client";

import { useState } from "react";
import {
  Database,
  FileSpreadsheet,
  Globe,
  MoreHorizontal,
  Pencil,
  Plus,
  Trash2,
  Wand2,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import {
  createBlankDataSource,
  deleteDataSource,
  saveDataSource,
  useDataSources,
} from "@/lib/store";
import type { DataSource, DataSourceType } from "@/lib/types";

const TYPE_META: Record<
  DataSourceType,
  { label: string; icon: React.ElementType }
> = {
  database: { label: "数据库", icon: Database },
  "rest-api": { label: "REST API", icon: Globe },
  file: { label: "文件", icon: FileSpreadsheet },
  manual: { label: "手动录入", icon: Pencil },
};

const STATUS_META: Record<
  DataSource["status"],
  { label: string; variant: "default" | "secondary" | "destructive" | "outline" }
> = {
  connected: { label: "已连接", variant: "default" },
  draft: { label: "草稿", variant: "secondary" },
  error: { label: "错误", variant: "destructive" },
};

interface TestResult {
  ok: boolean;
  message: string;
  fields?: string[];
  rowCount?: number;
}

function testConnection(ds: DataSource): TestResult {
  if (ds.type === "manual") {
    const rows = ds.config.rows;
    if (!rows.length) return { ok: false, message: "无记录，请录入至少一条数据" };
    const fields = Object.keys(rows[0]);
    return { ok: true, message: `成功 · ${rows.length} 条记录`, fields, rowCount: rows.length };
  }
  if (ds.type === "file") {
    if (!ds.config.fileName)
      return { ok: false, message: "请先选择文件（需后端连接器解析）" };
    return { ok: true, message: "文件已就绪（字段解析需后端连接器）" };
  }
  if (ds.type === "database") {
    if (!ds.config.host || !ds.config.database)
      return { ok: false, message: "请填写主机与数据库" };
    return { ok: false, message: "数据库连接需后端连接器，暂为草稿（见方案）" };
  }
  if (!ds.config.url)
    return { ok: false, message: "请填写请求 URL" };
  return { ok: false, message: "API 连接需后端连接器，暂为草稿（见方案）" };
}

export default function DataSourcesPage() {
  const sources = useDataSources();
  const [draft, setDraft] = useState<DataSource | null>(null);
  const [fieldsText, setFieldsText] = useState("");
  const [manualText, setManualText] = useState("");
  const [testMsg, setTestMsg] = useState<TestResult | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);

  function openCreate(type: DataSourceType) {
    const ds = createBlankDataSource(type);
    setDraft(ds);
    setFieldsText("");
    setManualText("[]");
    setTestMsg(null);
  }

  function openEdit(ds: DataSource) {
    setDraft(JSON.parse(JSON.stringify(ds)));
    setFieldsText(ds.fields.join(", "));
    setManualText(
      ds.type === "manual" ? JSON.stringify(ds.config.rows, null, 2) : "[]"
    );
    setTestMsg(null);
  }

  function changeType(type: DataSourceType) {
    if (!draft) return;
    const fresh = createBlankDataSource(type);
    setDraft({ ...fresh, name: draft.name });
    setFieldsText("");
    setManualText("[]");
    setTestMsg(null);
  }

  function updateConfig(patch: Record<string, unknown>) {
    setDraft((d) =>
      d ? ({ ...d, config: { ...d.config, ...patch } } as DataSource) : d
    );
  }

  function handleTest() {
    if (!draft) return;
    let ds = draft;
    if (ds.type === "manual") {
      try {
        const rows = JSON.parse(manualText || "[]");
        ds = { ...ds, config: { rows } };
      } catch {
        setTestMsg({ ok: false, message: "手动数据 JSON 解析失败" });
        return;
      }
    }
    const fields = fieldsText
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    ds = { ...ds, fields };
    setDraft(ds);
    setTestMsg(testConnection(ds));
  }

  function handleSave() {
    if (!draft) return;
    let ds = draft;
    if (ds.type === "manual") {
      try {
        ds = { ...ds, config: { rows: JSON.parse(manualText || "[]") } };
      } catch {
        setTestMsg({ ok: false, message: "手动数据 JSON 解析失败" });
        return;
      }
    }
    const fields = fieldsText
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    const result = testConnection(ds);
    const status: DataSource["status"] = result.ok
      ? "connected"
      : ds.fields.length > 0 || ds.type === "manual"
        ? "draft"
        : "draft";
    ds = {
      ...ds,
      fields: result.fields ?? fields,
      rowCount: result.rowCount ?? ds.rowCount,
      status,
    };
    saveDataSource(ds);
    setDraft(null);
  }

  const toDelete = sources.find((s) => s.id === deleteId);

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6 p-6 md:p-8">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight">数据源</h1>
          <p className="text-muted-foreground text-sm">
            管理标签数据连接。支持数据库、REST API、文件导入与手动录入。
          </p>
        </div>
        <Button onClick={() => openCreate("manual")}>
          <Plus /> 新建数据源
        </Button>
      </header>

      {sources.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-3 py-16 text-center">
            <Database className="text-muted-foreground size-8" />
            <p className="text-sm font-medium">暂无数据源</p>
            <Button onClick={() => openCreate("manual")}>
              <Plus /> 新建数据源
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {sources.map((s) => {
            const meta = TYPE_META[s.type];
            const Icon = meta.icon;
            const status = STATUS_META[s.status];
            return (
              <Card key={s.id}>
                <CardHeader className="flex-row items-start justify-between gap-2">
                  <div className="flex items-start gap-3">
                    <div className="bg-primary/10 text-primary flex size-10 items-center justify-center rounded-lg">
                      <Icon className="size-5" />
                    </div>
                    <div>
                      <CardTitle className="text-base">{s.name}</CardTitle>
                      <CardDescription className="mt-0.5">
                        {meta.label}
                        {s.rowCount != null && ` · ${s.rowCount} 条记录`}
                      </CardDescription>
                    </div>
                  </div>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="icon" className="size-8">
                        <MoreHorizontal />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem onClick={() => openEdit(s)}>
                        <Pencil /> 编辑
                      </DropdownMenuItem>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem
                        variant="destructive"
                        onClick={() => setDeleteId(s.id)}
                      >
                        <Trash2 /> 删除
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="flex items-center gap-2">
                    <Badge variant={status.variant}>{status.label}</Badge>
                    <span className="text-muted-foreground text-xs">
                      {new Date(s.updatedAt).toLocaleString()}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {s.fields.length === 0 ? (
                      <span className="text-muted-foreground text-xs">
                        暂无字段
                      </span>
                    ) : (
                      s.fields.map((f) => (
                        <Badge key={f} variant="outline" className="font-normal">
                          {f}
                        </Badge>
                      ))
                    )}
                  </div>
                  {s.type === "rest-api" && (
                    <p className="text-muted-foreground truncate text-xs">
                      {s.config.method} {s.config.url || "未配置 URL"}
                    </p>
                  )}
                  {s.type === "database" && (
                    <p className="text-muted-foreground text-xs">
                      {s.config.dialect} · {s.config.host || "未配置主机"}:
                      {s.config.port}
                    </p>
                  )}
                  {s.type === "file" && (
                    <p className="text-muted-foreground text-xs">
                      {s.config.fileType.toUpperCase()} ·{" "}
                      {s.config.fileName || "未选择文件"}
                    </p>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Wand2 className="size-4" /> 数据连接实现说明
          </CardTitle>
          <CardDescription>
            真实的连接器（建连、测试、字段探测、密钥安全存储）属于后端方案。
          </CardDescription>
        </CardHeader>
        <CardContent className="text-muted-foreground space-y-2 text-sm">
          <p>
            当前页面可完成连接配置的录入与管理（前端可用），「手动录入」类型可直接测试并用于打印；
            数据库 / REST API / 文件解析需要后端连接器接入，详见交付方案。
          </p>
        </CardContent>
      </Card>

      {/* Create / Edit dialog */}
      <Dialog open={!!draft} onOpenChange={(o) => !o && setDraft(null)}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{draft && sources.some((s) => s.id === draft.id) ? "编辑数据源" : "新建数据源"}</DialogTitle>
            <DialogDescription>
              配置连接信息。带星号的字段用于测试与字段探测。
            </DialogDescription>
          </DialogHeader>

          {draft && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label>名称</Label>
                  <Input
                    value={draft.name}
                    onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>类型</Label>
                  <Select
                    value={draft.type}
                    onValueChange={(v) => changeType(v as DataSourceType)}
                  >
                    <SelectTrigger className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {(Object.keys(TYPE_META) as DataSourceType[]).map((t) => (
                        <SelectItem key={t} value={t}>
                          {TYPE_META[t].label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {draft.type === "database" && (
                <div className="space-y-3">
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <Label>数据库类型</Label>
                      <Select
                        value={draft.config.dialect}
                        onValueChange={(v) => updateConfig({ dialect: v })}
                      >
                        <SelectTrigger className="w-full">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="postgres">PostgreSQL</SelectItem>
                          <SelectItem value="mysql">MySQL</SelectItem>
                          <SelectItem value="sqlite">SQLite</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-1.5">
                      <Label>端口</Label>
                      <Input
                        type="number"
                        value={draft.config.port}
                        onChange={(e) =>
                          updateConfig({ port: parseInt(e.target.value, 10) || 0 })
                        }
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <Label>主机</Label>
                      <Input
                        value={draft.config.host}
                        onChange={(e) => updateConfig({ host: e.target.value })}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label>数据库名</Label>
                      <Input
                        value={draft.config.database}
                        onChange={(e) => updateConfig({ database: e.target.value })}
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <Label>用户名</Label>
                      <Input
                        value={draft.config.username}
                        onChange={(e) => updateConfig({ username: e.target.value })}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label>密码</Label>
                      <Input
                        type="password"
                        value={draft.config.password}
                        onChange={(e) => updateConfig({ password: e.target.value })}
                      />
                    </div>
                  </div>
                  <div className="flex items-center justify-between rounded-md border p-3">
                    <div>
                      <Label>使用自定义 SQL</Label>
                      <p className="text-muted-foreground text-xs">
                        关闭则填写表名
                      </p>
                    </div>
                    <Switch
                      checked={draft.config.isSql}
                      onCheckedChange={(v) => updateConfig({ isSql: v })}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label>{draft.config.isSql ? "SQL 查询" : "表名"}</Label>
                    <Textarea
                      value={draft.config.tableOrSql}
                      onChange={(e) => updateConfig({ tableOrSql: e.target.value })}
                      placeholder={draft.config.isSql ? "SELECT name, sku, price FROM products" : "products"}
                      className="font-mono text-xs"
                    />
                  </div>
                </div>
              )}

              {draft.type === "rest-api" && (
                <div className="space-y-3">
                  <div className="grid grid-cols-[auto_1fr] gap-3">
                    <div className="space-y-1.5">
                      <Label>方法</Label>
                      <Select
                        value={draft.config.method}
                        onValueChange={(v) => updateConfig({ method: v })}
                      >
                        <SelectTrigger className="w-24">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="GET">GET</SelectItem>
                          <SelectItem value="POST">POST</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-1.5">
                      <Label>请求 URL</Label>
                      <Input
                        value={draft.config.url}
                        onChange={(e) => updateConfig({ url: e.target.value })}
                        placeholder="https://api.example.com/items"
                      />
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <Label>鉴权方式</Label>
                    <Select
                      value={draft.config.authType}
                      onValueChange={(v) => updateConfig({ authType: v })}
                    >
                      <SelectTrigger className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">无</SelectItem>
                        <SelectItem value="bearer">Bearer Token</SelectItem>
                        <SelectItem value="basic">Basic Auth</SelectItem>
                        <SelectItem value="api-key">API Key (Header)</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  {(draft.config.authType === "bearer" ||
                    draft.config.authType === "api-key") && (
                    <div className="space-y-1.5">
                      <Label>Token / API Key</Label>
                      <Input
                        type="password"
                        value={draft.config.secret}
                        onChange={(e) => updateConfig({ secret: e.target.value })}
                      />
                    </div>
                  )}
                  {draft.config.authType === "basic" && (
                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-1.5">
                        <Label>用户名</Label>
                        <Input
                          value={draft.config.username ?? ""}
                          onChange={(e) => updateConfig({ username: e.target.value })}
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label>密码</Label>
                        <Input
                          type="password"
                          value={draft.config.secret}
                          onChange={(e) => updateConfig({ secret: e.target.value })}
                        />
                      </div>
                    </div>
                  )}
                  <div className="space-y-1.5">
                    <Label>请求头 (JSON)</Label>
                    <Textarea
                      value={draft.config.headers}
                      onChange={(e) => updateConfig({ headers: e.target.value })}
                      className="font-mono text-xs"
                    />
                  </div>
                  {draft.config.method === "POST" && (
                    <div className="space-y-1.5">
                      <Label>请求体 (JSON)</Label>
                      <Textarea
                        value={draft.config.body}
                        onChange={(e) => updateConfig({ body: e.target.value })}
                        className="font-mono text-xs"
                      />
                    </div>
                  )}
                  <div className="space-y-1.5">
                    <Label>数据路径</Label>
                    <Input
                      value={draft.config.dataPath}
                      onChange={(e) => updateConfig({ dataPath: e.target.value })}
                      placeholder="data.items"
                    />
                    <p className="text-muted-foreground text-xs">
                      响应 JSON 中数组所在的路径，例如 data.items。
                    </p>
                  </div>
                </div>
              )}

              {draft.type === "file" && (
                <div className="space-y-3">
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <Label>文件类型</Label>
                      <Select
                        value={draft.config.fileType}
                        onValueChange={(v) => updateConfig({ fileType: v })}
                      >
                        <SelectTrigger className="w-full">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="csv">CSV</SelectItem>
                          <SelectItem value="xlsx">Excel (xlsx)</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    {draft.config.fileType === "xlsx" && (
                      <div className="space-y-1.5">
                        <Label>工作表</Label>
                        <Input
                          value={draft.config.sheet ?? ""}
                          onChange={(e) => updateConfig({ sheet: e.target.value })}
                          placeholder="Sheet1"
                        />
                      </div>
                    )}
                  </div>
                  <div className="space-y-1.5">
                    <Label>文件名</Label>
                    <div className="flex gap-2">
                      <Input
                        value={draft.config.fileName}
                        onChange={(e) => updateConfig({ fileName: e.target.value })}
                        placeholder="products.csv（解析需后端连接器）"
                      />
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => updateConfig({ fileName: "示例文件.csv" })}
                      >
                        选择
                      </Button>
                    </div>
                  </div>
                  {draft.config.fileType === "csv" && (
                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-1.5">
                        <Label>分隔符</Label>
                        <Input
                          value={draft.config.delimiter}
                          onChange={(e) => updateConfig({ delimiter: e.target.value })}
                        />
                      </div>
                      <div className="flex items-center justify-between rounded-md border p-2">
                        <Label>首行为表头</Label>
                        <Switch
                          checked={draft.config.hasHeader}
                          onCheckedChange={(v) => updateConfig({ hasHeader: v })}
                        />
                      </div>
                    </div>
                  )}
                </div>
              )}

              {draft.type === "manual" && (
                <div className="space-y-1.5">
                  <Label>数据记录 (JSON 数组)</Label>
                  <Textarea
                    value={manualText}
                    onChange={(e) => setManualText(e.target.value)}
                    className="min-h-40 font-mono text-xs"
                    placeholder='[{"name":"商品","sku":"123"}]'
                  />
                  <p className="text-muted-foreground text-xs">
                    手动录入的数据可直接测试并用于打印。
                  </p>
                </div>
              )}

              <div className="space-y-1.5">
                <Label>字段（逗号分隔）</Label>
                <Input
                  value={fieldsText}
                  onChange={(e) => setFieldsText(e.target.value)}
                  placeholder="name, sku, price"
                />
                <p className="text-muted-foreground text-xs">
                  手动录入会自动从数据推导；其他类型可先手填，后端接入后自动探测。
                </p>
              </div>

              {testMsg && (
                <div
                  className={
                    testMsg.ok
                      ? "rounded-md border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-700"
                      : "rounded-md border border-amber-200 bg-amber-50 p-3 text-sm text-amber-700"
                  }
                >
                  {testMsg.message}
                </div>
              )}
            </div>
          )}

          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={handleTest}>
              测试连接
            </Button>
            <Button onClick={handleSave}>保存</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!deleteId} onOpenChange={(o) => !o && setDeleteId(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>删除数据源</DialogTitle>
            <DialogDescription>
              确定要删除数据源「{toDelete?.name}」吗？此操作不可撤销。
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteId(null)}>
              取消
            </Button>
            <Button
              variant="destructive"
              onClick={() => {
                if (deleteId) deleteDataSource(deleteId);
                setDeleteId(null);
              }}
            >
              删除
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
