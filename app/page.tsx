"use client";

import Link from "next/link";
import {
  ArrowRight,
  Database,
  LayoutTemplate,
  Layers,
  PenLine,
  Printer,
  Plus,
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
import { useDataSources, useTemplates } from "@/lib/store";

function StatCard({
  icon: Icon,
  label,
  value,
  hint,
}: {
  icon: React.ElementType;
  label: string;
  value: number | string;
  hint?: string;
}) {
  return (
    <Card>
      <CardContent className="flex items-center gap-4">
        <div className="bg-primary/10 text-primary flex size-11 items-center justify-center rounded-lg">
          <Icon className="size-5" />
        </div>
        <div className="space-y-0.5">
          <p className="text-muted-foreground text-sm">{label}</p>
          <p className="text-2xl font-semibold tabular-nums">{value}</p>
          {hint && <p className="text-muted-foreground text-xs">{hint}</p>}
        </div>
      </CardContent>
    </Card>
  );
}

function formatDate(ts: number) {
  const d = new Date(ts);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export default function DashboardPage() {
  const templates = useTemplates();
  const sources = useDataSources();

  const totalFields = templates.reduce((sum, t) => sum + t.fields.length, 0);
  const recent = templates.slice(0, 5);

  return (
    <div className="mx-auto w-full max-w-6xl space-y-8 p-6 md:p-8">
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">工作台</h1>
        <p className="text-muted-foreground text-sm">
          设计标签模板、连接数据源并批量打印。
        </p>
      </header>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          icon={LayoutTemplate}
          label="标签模板"
          value={templates.length}
          hint="已保存的模板数量"
        />
        <StatCard
          icon={Database}
          label="数据源"
          value={sources.length}
          hint={`${sources.filter((s) => s.status === "connected").length} 个已连接`}
        />
        <StatCard
          icon={Layers}
          label="数据字段"
          value={totalFields}
          hint="模板中已声明字段"
        />
        <StatCard
          icon={Printer}
          label="打印就绪"
          value={templates.length > 0 ? "是" : "否"}
          hint={templates.length > 0 ? "可前往打印预览" : "请先创建模板"}
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Card className="sm:col-span-2">
          <CardHeader className="flex-row items-center justify-between">
            <div>
              <CardTitle>最近模板</CardTitle>
              <CardDescription>最近编辑过的标签模板</CardDescription>
            </div>
            <Button asChild variant="outline" size="sm">
              <Link href="/templates">
                全部模板 <ArrowRight />
              </Link>
            </Button>
          </CardHeader>
          <CardContent className="space-y-2">
            {recent.length === 0 && (
              <div className="text-muted-foreground rounded-md border border-dashed py-8 text-center text-sm">
                还没有模板，去设计器创建第一个吧。
              </div>
            )}
            {recent.map((t) => (
              <Link
                key={t.id}
                href={`/designer?id=${t.id}`}
                className="hover:bg-accent flex items-center justify-between rounded-md border px-3 py-2.5 transition-colors"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{t.name}</p>
                  <p className="text-muted-foreground text-xs">
                    {t.width} × {t.height} mm · {t.elements.length} 个元素
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-muted-foreground hidden text-xs sm:block">
                    {formatDate(t.updatedAt)}
                  </span>
                  <Button variant="ghost" size="sm">
                    编辑
                  </Button>
                </div>
              </Link>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>快捷操作</CardTitle>
            <CardDescription>常用入口</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            <Button asChild className="w-full justify-start">
              <Link href="/designer">
                <Plus /> 新建模板
              </Link>
            </Button>
            <Button
              asChild
              variant="outline"
              className="w-full justify-start"
            >
              <Link href="/print">
                <Printer /> 打印预览
              </Link>
            </Button>
            <Button
              asChild
              variant="outline"
              className="w-full justify-start"
            >
              <Link href="/templates">
                <LayoutTemplate /> 管理模板
              </Link>
            </Button>
            <Button
              asChild
              variant="outline"
              className="w-full justify-start"
            >
              <Link href="/data-sources">
                <Database /> 管理数据源
              </Link>
            </Button>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <PenLine className="size-4" /> 关于数据连接
          </CardTitle>
          <CardDescription>
            当前页面数据存储于浏览器本地，用于演示完整流程。
          </CardDescription>
        </CardHeader>
        <CardContent className="text-muted-foreground space-y-2 text-sm">
          <p>
            数据源页面已提供完整的管理界面，支持
            <Badge variant="secondary" className="mx-1">数据库</Badge>
            <Badge variant="secondary" className="mx-1">REST API</Badge>
            <Badge variant="secondary" className="mx-1">Excel/CSV</Badge>
            <Badge variant="secondary" className="mx-1">手动录入</Badge>
            四种类型的连接配置。
          </p>
          <p>
            真实的连接器（建连、测试、字段探测、安全存储）属于后端方案，详见交付方案说明。
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
