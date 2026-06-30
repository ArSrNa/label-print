"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  Copy,
  LayoutTemplate,
  MoreHorizontal,
  Pencil,
  Printer,
  Trash2,
} from "lucide-react";

import { LabelCanvas } from "@/components/label-canvas";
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
import { deleteTemplate, duplicateTemplate, useTemplates } from "@/lib/store";

function formatDate(ts: number) {
  const d = new Date(ts);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export default function TemplatesPage() {
  const templates = useTemplates();
  const router = useRouter();
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const toDelete = templates.find((t) => t.id === deleteId);

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6 p-6 md:p-8">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight">模板管理</h1>
          <p className="text-muted-foreground text-sm">
            管理所有标签模板，可编辑、复制或删除。
          </p>
        </div>
        <Button onClick={() => router.push("/designer")}>
          <LayoutTemplate /> 新建模板
        </Button>
      </header>

      {templates.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-3 py-16 text-center">
            <div className="bg-muted text-muted-foreground flex size-12 items-center justify-center rounded-full">
              <LayoutTemplate className="size-6" />
            </div>
            <p className="text-sm font-medium">暂无模板</p>
            <p className="text-muted-foreground text-sm">
              创建第一个标签模板开始使用。
            </p>
            <Button className="mt-2" onClick={() => router.push("/designer")}>
              新建模板
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {templates.map((t) => (
            <Card key={t.id} className="overflow-hidden py-0">
              <div className="bg-muted/40 flex items-center justify-center p-4">
                <div className="overflow-hidden rounded-sm border bg-white shadow-sm">
                  <LabelCanvas
                    template={t}
                    scale={Math.min(2.2, 260 / Math.max(t.width, t.height))}
                    readonly
                  />
                </div>
              </div>
              <CardHeader className="gap-1.5">
                <div className="flex items-start justify-between gap-2">
                  <CardTitle className="truncate text-base">
                    {t.name}
                  </CardTitle>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="icon" className="size-7">
                        <MoreHorizontal className="size-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem onClick={() => router.push(`/designer?id=${t.id}`)}>
                        <Pencil /> 编辑
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        onClick={() => {
                          const copy = duplicateTemplate(t.id);
                          if (copy) router.push(`/designer?id=${copy.id}`);
                        }}
                      >
                        <Copy /> 复制
                      </DropdownMenuItem>
                      <DropdownMenuItem onClick={() => router.push(`/print?id=${t.id}`)}>
                        <Printer /> 打印
                      </DropdownMenuItem>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem
                        variant="destructive"
                        onClick={() => setDeleteId(t.id)}
                      >
                        <Trash2 /> 删除
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
                <CardDescription>
                  {t.width} × {t.height} mm · {t.dpi} DPI
                </CardDescription>
              </CardHeader>
              <CardContent className="flex items-center justify-between pb-4">
                <div className="flex flex-wrap gap-1">
                  {t.fields.slice(0, 3).map((f) => (
                    <Badge key={f} variant="outline" className="font-normal">
                      {f}
                    </Badge>
                  ))}
                  {t.fields.length > 3 && (
                    <Badge variant="outline" className="font-normal">
                      +{t.fields.length - 3}
                    </Badge>
                  )}
                </div>
                <span className="text-muted-foreground text-xs">
                  {formatDate(t.updatedAt)}
                </span>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={!!deleteId} onOpenChange={(o) => !o && setDeleteId(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>删除模板</DialogTitle>
            <DialogDescription>
              确定要删除模板「{toDelete?.name}」吗？此操作不可撤销。
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteId(null)}>
              取消
            </Button>
            <Button
              variant="destructive"
              onClick={() => {
                if (deleteId) deleteTemplate(deleteId);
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
