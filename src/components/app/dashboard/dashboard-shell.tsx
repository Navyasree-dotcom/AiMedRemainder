"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { LogOut, Menu, BellRing, Plus, Settings } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { useAppStore } from "@/lib/app/store";
import type { DashboardPage } from "@/lib/app/types";
import { BrandMark, BrandWordmark } from "@/components/app/shared/brand";
import { ThemeToggle } from "@/components/app/shared/theme-toggle";
import { InstallButton } from "@/components/app/pwa/install-button";
import { NAV_ITEMS } from "./nav-config";
import { useClock } from "@/hooks/app/use-clock";
import { cn } from "@/lib/utils";

interface DashboardShellProps {
  activePage: DashboardPage;
  onPageChange: (p: DashboardPage) => void;
  children: React.ReactNode;
}

export function DashboardShell({
  activePage,
  onPageChange,
  children,
}: DashboardShellProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const currentUser = useAppStore((s) => s.currentUser);
  const logout = useAppStore((s) => s.logout);
  const clock = useClock();
  const activeItem = NAV_ITEMS.find((n) => n.id === activePage) ?? NAV_ITEMS[0];

  function go(p: DashboardPage) {
    onPageChange(p);
    setMobileOpen(false);
  }

  const initials = (currentUser?.name ?? "User")
    .split(" ")
    .map((w) => w[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  return (
    <div className="flex min-h-screen flex-col bg-background">
      {/* Top bar */}
      <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-border/60 glass px-4 sm:px-6">
        <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
          <SheetTrigger asChild>
            <Button variant="outline" size="icon" className="lg:hidden">
              <Menu className="h-4 w-4" />
              <span className="sr-only">Open menu</span>
            </Button>
          </SheetTrigger>
          <SheetContent side="left" className="w-72 p-0">
            <SheetTitle className="sr-only">Navigation</SheetTitle>
            <SidebarContent activePage={activePage} onPageChange={go} />
          </SheetContent>
        </Sheet>

        <div className="lg:hidden">
          <BrandMark className="h-9 w-9" />
        </div>

        <div className="hidden flex-col leading-none lg:flex">
          <span className="text-base font-semibold">{activeItem.label}</span>
          <span className="text-xs text-muted-foreground">
            {activeItem.description}
          </span>
        </div>

        <div className="ml-auto flex items-center gap-2 sm:gap-3">
          {clock && (
            <div className="hidden text-right sm:block">
              <div className="text-sm font-semibold tabular-nums">
                {clock.timeStr}
              </div>
              <div className="text-[11px] text-muted-foreground">
                {clock.dateStr}
              </div>
            </div>
          )}
          <InstallButton className="hidden sm:inline-flex" />
          <ThemeToggle />
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="rounded-full">
                <Avatar className="h-9 w-9">
                  <AvatarFallback className="gradient-primary text-white text-xs font-semibold">
                    {initials}
                  </AvatarFallback>
                </Avatar>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              <DropdownMenuLabel>
                <div className="flex flex-col">
                  <span className="text-sm font-medium">
                    {currentUser?.name ?? "User"}
                  </span>
                  <span className="text-xs font-normal text-muted-foreground">
                    {currentUser?.email}
                  </span>
                </div>
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={() => go("settings")}>
                <Settings className="mr-2 h-4 w-4" /> Settings
              </DropdownMenuItem>
              <DropdownMenuItem onClick={logout} className="text-rose-600 focus:text-rose-600">
                <LogOut className="mr-2 h-4 w-4" /> Logout
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </header>

      <div className="flex flex-1">
        {/* Desktop sidebar */}
        <aside className="sticky top-16 hidden h-[calc(100vh-4rem)] w-64 shrink-0 border-r border-border/60 bg-sidebar lg:block">
          <SidebarContent activePage={activePage} onPageChange={go} />
        </aside>

        {/* Main content */}
        <main className="flex-1 overflow-x-hidden">
          <div className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
            <motion.div
              key={activePage}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3 }}
            >
              {children}
            </motion.div>
          </div>
          <DashboardFooter />
        </main>
      </div>
    </div>
  );
}

function SidebarContent({
  activePage,
  onPageChange,
}: {
  activePage: DashboardPage;
  onPageChange: (p: DashboardPage) => void;
}) {
  const medicines = useAppStore((s) => s.medicines);
  return (
    <div className="flex h-full flex-col">
      <div className="flex h-16 items-center border-b border-sidebar-border px-5">
        <BrandWordmark />
      </div>
      <nav className="flex-1 space-y-1 overflow-y-auto p-3 scrollbar-app">
        {NAV_ITEMS.map((item) => {
          const active = activePage === item.id;
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              onClick={() => onPageChange(item.id)}
              className={cn(
                "group flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all",
                active
                  ? "gradient-primary text-white shadow-glow"
                  : "text-sidebar-foreground hover:bg-sidebar-accent",
              )}
            >
              <Icon
                className={cn(
                  "h-4 w-4 shrink-0",
                  active ? "text-white" : "text-muted-foreground group-hover:text-foreground",
                )}
              />
              <span className="flex-1 text-left">{item.label}</span>
              {item.id === "medicines" && medicines.length > 0 && (
                <span
                  className={cn(
                    "rounded-full px-2 py-0.5 text-xs font-semibold",
                    active
                      ? "bg-white/20 text-white"
                      : "bg-primary/10 text-primary",
                  )}
                >
                  {medicines.length}
                </span>
              )}
            </button>
          );
        })}
      </nav>
      <div className="border-t border-sidebar-border p-3">
        <div className="rounded-2xl gradient-hero p-4 text-sm">
          <div className="flex items-center gap-2 font-semibold">
            <BellRing className="h-4 w-4 text-primary" />
            Stay consistent
          </div>
          <p className="mt-1.5 text-xs text-muted-foreground">
            Mark every dose on time to build a healthy adherence streak.
          </p>
        </div>
      </div>
    </div>
  );
}

function DashboardFooter() {
  return (
    <footer className="mt-auto border-t border-border/60 px-4 py-6 text-center sm:px-6 lg:px-8">
      <p className="text-sm text-muted-foreground">
        AI Medicine Reminder · Smart Medication Reminders Powered by AI
      </p>
    </footer>
  );
}
