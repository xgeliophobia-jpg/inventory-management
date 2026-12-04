"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Package,
  Boxes,
  NotebookPen,
  History,
  Bell,
  Factory,
  Users,
  ShoppingCart,
  BarChart3,
  Settings,
  LogOut,
  Menu,
  X,
  Building2,
  Repeat,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { signOutAction } from "@/app/(app)/actions";

type NavItem = {
  href: string;
  label: string;
  icon: LucideIcon;
  exact?: boolean;
  adminOnly?: boolean;
  /** Parked feature: shown greyed and non-clickable with a "Soon" tag. */
  disabled?: boolean;
};

const sections: { label: string | null; items: NavItem[] }[] = [
  {
    label: null,
    items: [
      { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
    ],
  },
  {
    label: "Inventory",
    items: [
      { href: "/items", label: "Items", icon: Package },
      { href: "/stock", label: "Stock", icon: Boxes, exact: true },
      { href: "/stock/journal", label: "Stock Journal", icon: NotebookPen },
      { href: "/stock/movements", label: "Movements", icon: History },
      { href: "/alerts", label: "Alerts", icon: Bell, disabled: true },
    ],
  },
  {
    label: "Production",
    items: [{ href: "/production", label: "Production", icon: Factory }],
  },
  {
    label: "Sales",
    items: [
      { href: "/customers", label: "Customers", icon: Users },
      { href: "/sales-orders", label: "Sales Orders", icon: ShoppingCart },
    ],
  },
  {
    label: "Insights",
    items: [{ href: "/reports", label: "Reports", icon: BarChart3 }],
  },
  {
    label: "Settings",
    items: [
      { href: "/admin", label: "Admin", icon: Settings, adminOnly: true },
    ],
  },
];

function isActive(pathname: string, item: NavItem) {
  if (item.exact) return pathname === item.href;
  return pathname === item.href || pathname.startsWith(item.href + "/");
}

export function AppShell({
  user,
  children,
}: {
  user: {
    name?: string | null;
    email?: string | null;
    role: "ADMIN" | "MANAGER" | "STAFF" | "VIEWER";
    company?: { slug: string; name: string };
  };
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  const nav = (
    <nav className="flex flex-1 flex-col gap-5 overflow-y-auto px-3 py-4">
      {sections.map((section, i) => {
        const items = section.items.filter(
          (it) => !it.adminOnly || user.role === "ADMIN",
        );
        if (items.length === 0) return null;
        return (
          <div key={i} className="flex flex-col gap-1">
            {section.label && (
              <p className="px-3 pb-1 text-[11px] font-semibold uppercase tracking-wider text-sidebar-muted">
                {section.label}
              </p>
            )}
            {items.map((item) => {
              const Icon = item.icon;
              if (item.disabled) {
                return (
                  <div
                    key={item.href}
                    aria-disabled="true"
                    title="Not in use yet"
                    className="flex cursor-not-allowed items-center gap-3 rounded-md px-3 py-2 text-sm text-sidebar-muted/60"
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    {item.label}
                    <span className="ml-auto rounded bg-sidebar-accent px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide text-sidebar-muted">
                      Soon
                    </span>
                  </div>
                );
              }
              const active = isActive(pathname, item);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className={cn(
                    "flex items-center gap-3 rounded-md px-3 py-2 text-sm transition-colors",
                    active
                      ? "bg-primary text-primary-foreground"
                      : "text-sidebar-foreground hover:bg-sidebar-accent",
                  )}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  {item.label}
                </Link>
              );
            })}
          </div>
        );
      })}
    </nav>
  );

  const brand = (
    <div className="flex h-14 items-center gap-2 border-b border-sidebar-accent px-4">
      <div className="flex h-8 w-8 items-center justify-center rounded-md bg-primary text-primary-foreground">
        <Boxes className="h-5 w-5" />
      </div>
      <div className="flex min-w-0 flex-col leading-tight">
        <span className="font-semibold text-sidebar-foreground">Inventory</span>
        {user.company && (
          <span className="flex items-center gap-1 truncate text-xs text-sidebar-muted">
            <Building2 className="h-3 w-3 shrink-0" />
            {user.company.name}
          </span>
        )}
      </div>
    </div>
  );

  const footer = (
    <div className="border-t border-sidebar-accent p-3">
      <div className="mb-2 px-1">
        <p className="truncate text-sm font-medium text-sidebar-foreground">
          {user.name ?? user.email}
        </p>
        <p className="truncate text-xs text-sidebar-muted">{user.email}</p>
      </div>
      {user.company && (
        <form action={signOutAction}>
          <button
            type="submit"
            title="Sign out and choose a different company"
            className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-sm text-sidebar-foreground transition-colors hover:bg-sidebar-accent"
          >
            <Repeat className="h-4 w-4" />
            Switch company
          </button>
        </form>
      )}
      <form action={signOutAction}>
        <button
          type="submit"
          className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-sm text-sidebar-foreground transition-colors hover:bg-sidebar-accent"
        >
          <LogOut className="h-4 w-4" />
          Sign out
        </button>
      </form>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-background">
      {/* Desktop sidebar */}
      <aside className="hidden w-60 shrink-0 flex-col bg-sidebar md:flex">
        {brand}
        {nav}
        {footer}
      </aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 md:hidden">
          <div
            className="absolute inset-0 bg-black/50"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="absolute left-0 top-0 flex h-full w-64 flex-col bg-sidebar">
            <div className="flex items-center justify-between border-b border-sidebar-accent pr-2">
              {brand}
              <button
                onClick={() => setMobileOpen(false)}
                className="rounded-md p-2 text-sidebar-foreground hover:bg-sidebar-accent"
                aria-label="Close menu"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            {nav}
            {footer}
          </aside>
        </div>
      )}

      {/* Main column */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 items-center gap-3 border-b border-border bg-card px-4 md:px-6">
          <button
            onClick={() => setMobileOpen(true)}
            className="rounded-md p-2 hover:bg-accent md:hidden"
            aria-label="Open menu"
          >
            <Menu className="h-5 w-5" />
          </button>
          <div className="ml-auto flex items-center gap-3">
            <Badge variant={user.role === "ADMIN" ? "default" : "secondary"}>
              {user.role}
            </Badge>
          </div>
        </header>
        <main className="flex-1 p-4 md:p-6">
          <div className="mx-auto w-full max-w-6xl">{children}</div>
        </main>
      </div>
    </div>
  );
}
