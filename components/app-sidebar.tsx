"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Database,
  LayoutDashboard,
  LayoutTemplate,
  PenLine,
  Printer,
  Tags,
} from "lucide-react";

import { cn } from "@/lib/utils";

const NAV = [
  { href: "/", label: "工作台", icon: LayoutDashboard },
  { href: "/templates", label: "模板管理", icon: LayoutTemplate },
  { href: "/designer", label: "模板设计器", icon: PenLine },
  { href: "/print", label: "打印预览", icon: Printer },
  { href: "/data-sources", label: "数据源", icon: Database },
];

export function AppSidebar() {
  const pathname = usePathname();

  return (
    <aside className="bg-sidebar text-sidebar-foreground hidden w-60 shrink-0 flex-col border-r print:hidden md:flex">
      <div className="flex h-14 items-center gap-2.5 border-b px-5">
        <div className="bg-primary text-primary-foreground flex size-8 items-center justify-center rounded-md">
          <Tags className="size-4" />
        </div>
        <div className="flex flex-col leading-tight">
          <span className="text-sm font-semibold">标签打印</span>
          <span className="text-muted-foreground text-xs">Label Print</span>
        </div>
      </div>
      <nav className="flex-1 space-y-1 p-3">
        {NAV.map((item) => {
          const active =
            item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors",
                active
                  ? "bg-sidebar-accent text-sidebar-accent-foreground"
                  : "text-muted-foreground hover:bg-sidebar-accent/60 hover:text-sidebar-foreground"
              )}
            >
              <Icon className="size-4" />
              {item.label}
            </Link>
          );
        })}
      </nav>
      <div className="text-muted-foreground border-t p-4 text-xs">
        <p>v0.1 · 数据本地存储</p>
        <p className="mt-1">数据连接后端为方案阶段</p>
      </div>
    </aside>
  );
}

export function MobileNav() {
  const pathname = usePathname();
  return (
    <div className="bg-background sticky top-0 z-30 flex items-center gap-1 overflow-x-auto border-b px-2 py-2 print:hidden md:hidden">
      {NAV.map((item) => {
        const active =
          item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
        const Icon = item.icon;
        return (
          <Link
            key={item.href}
            href={item.href}
            className={cn(
              "flex shrink-0 items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium",
              active
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground"
            )}
          >
            <Icon className="size-3.5" />
            {item.label}
          </Link>
        );
      })}
    </div>
  );
}
