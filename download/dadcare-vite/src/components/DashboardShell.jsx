import React, { useState, useCallback } from "react";
import {
  LayoutDashboard,
  Pill,
  CalendarDays,
  History,
  Settings,
  Menu,
  LogOut,
  UserCircle,
  Heart,
  Sparkles,
  X,
} from "lucide-react";
import { useDadCareStore } from "@/lib/store";
import { useHydrated } from "@/lib/store";
import { cn } from "@/lib/utils";
import useClock from "@/hooks/useClock";
import { BrandMark, BrandWordmark } from "@/components/Brand";
import ThemeToggle from "@/components/ThemeToggle";
import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import Avatar from "@/components/ui/Avatar";
import Badge from "@/components/ui/Badge";
import DropdownMenu from "@/components/ui/DropdownMenu";
import Sheet from "@/components/ui/Sheet";
import ScrollArea from "@/components/ui/ScrollArea";
import { useToast } from "@/components/ui/Toast";

const NAV_ITEMS = [
  { id: "dashboard", label: "Dashboard", description: "Overview & stats", icon: LayoutDashboard },
  { id: "medicines", label: "Medicines", description: "Manage medicines", icon: Pill },
  { id: "tracker", label: "Tracker", description: "Daily dose tracker", icon: CalendarDays },
  { id: "history", label: "History", description: "Dose history", icon: History },
  { id: "settings", label: "Settings", description: "Preferences", icon: Settings },
];

function SidebarContent({
  activePage,
  onPageChange,
  medicineCount,
  onNavigate,
  onCloseMobile,
}) {
  const handleNavClick = useCallback(
    (id) => {
      onPageChange?.(id);
      onNavigate?.(id);
      onCloseMobile?.();
    },
    [onPageChange, onNavigate, onCloseMobile]
  );

  return (
    <div className="flex h-full flex-col">
      {/* Logo area */}
      <div className="mb-6 flex items-center gap-3 px-2">
        <BrandMark size={36} />
        <BrandWordmark />
      </div>

      {/* Navigation */}
      <ScrollArea className="flex-1">
        <nav className="flex flex-col gap-1 px-2">
          {NAV_ITEMS.map((item) => {
            const isActive = activePage === item.id;
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item.id)}
                className={cn(
                  "group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all duration-200 cursor-pointer text-left w-full",
                  isActive
                    ? "bg-gradient-to-r from-indigo-500 to-violet-500 text-white shadow-lg shadow-indigo-500/20"
                    : "text-muted-foreground hover:bg-accent hover:text-foreground"
                )}
              >
                <Icon
                  className={cn(
                    "h-5 w-5 shrink-0 transition-colors",
                    isActive ? "text-white" : "text-muted-foreground group-hover:text-foreground"
                  )}
                />
                <div className="flex-1 min-w-0">
                  <div className="truncate">{item.label}</div>
                  <div
                    className={cn(
                      "text-xs truncate",
                      isActive ? "text-white/70" : "text-muted-foreground/70"
                    )}
                  >
                    {item.description}
                  </div>
                </div>
                {item.id === "medicines" && medicineCount > 0 && (
                  <Badge
                    className={cn(
                      "shrink-0 text-xs",
                      isActive
                        ? "bg-white/20 text-white border-white/30"
                        : "bg-indigo-500/10 text-indigo-500"
                    )}
                  >
                    {medicineCount}
                  </Badge>
                )}
              </button>
            );
          })}
        </nav>
      </ScrollArea>

      {/* Motivational card */}
      <Card className="mx-2 mb-2 bg-gradient-to-br from-indigo-500/10 to-violet-500/10 border-indigo-200/50 dark:border-indigo-800/50">
        <div className="flex items-start gap-3 p-4">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-indigo-500 to-violet-500 text-white shadow-md shadow-indigo-500/25">
            <Sparkles className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-foreground">
              Stay consistent
            </p>
            <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
              Taking your medicines on time every day keeps you healthy and strong.
            </p>
          </div>
        </div>
      </Card>
    </div>
  );
}

export default function DashboardShell({
  activePage,
  onPageChange,
  children,
  onNavigate,
}) {
  const [mobileSheetOpen, setMobileSheetOpen] = useState(false);
  const { timeStr, dateStr } = useClock();

  const currentUser = useDadCareStore((s) => s.currentUser);
  const medicines = useDadCareStore((s) => s.medicines);
  const logout = useDadCareStore((s) => s.logout);
  const { toast } = useToast();

  const medicineCount = medicines.length;

  const activeNavItem = NAV_ITEMS.find((item) => item.id === activePage);

  const handleLogout = useCallback(() => {
    logout();
    toast({
      title: "Logged out",
      description: "You have been logged out successfully.",
    });
  }, [logout, toast]);

  const userName = currentUser?.name || "User";
  const userEmail = currentUser?.email || "";

  return (
    <div className="flex min-h-screen flex-col bg-background">
      {/* ── Sticky Header ────────────────────────────────────────── */}
      <header className="sticky top-0 z-40 flex h-16 items-center justify-between border-b border-border px-4 backdrop-blur-xl bg-background/80 sm:px-6">
        {/* Left side */}
        <div className="flex items-center gap-3">
          {/* Mobile hamburger */}
          <button
            type="button"
            onClick={() => setMobileSheetOpen(true)}
            className="flex h-9 w-9 items-center justify-center rounded-lg text-muted-foreground hover:bg-accent hover:text-foreground transition-colors lg:hidden cursor-pointer"
          >
            <Menu className="h-5 w-5" />
          </button>

          {/* Mobile brand */}
          <div className="flex items-center gap-2 lg:hidden">
            <BrandMark size={32} />
          </div>

          {/* Desktop title */}
          <div className="hidden lg:block">
            <h1 className="text-base font-semibold text-foreground">
              {activeNavItem?.label || "Dashboard"}
            </h1>
            <p className="text-xs text-muted-foreground">
              {activeNavItem?.description || ""}
            </p>
          </div>
        </div>

        {/* Right side */}
        <div className="flex items-center gap-3">
          {/* Clock */}
          <div className="hidden sm:flex flex-col items-end">
            <span className="text-sm font-semibold tabular-nums text-foreground">
              {timeStr}
            </span>
            <span className="text-xs text-muted-foreground">{dateStr}</span>
          </div>

          {/* Divider */}
          <div className="hidden sm:block h-8 w-px bg-border" />

          {/* Theme toggle */}
          <ThemeToggle />

          {/* Avatar dropdown */}
          <DropdownMenu
            trigger={
              <button className="flex h-9 w-9 items-center justify-center rounded-full hover:ring-2 hover:ring-ring transition-all cursor-pointer">
                <Avatar
                  fallback={userName}
                  alt={userName}
                  className="h-9 w-9"
                />
              </button>
            }
            items={[
              {
                label: userName,
                disabled: true,
                className: "opacity-60 cursor-default",
              },
              {
                label: userEmail,
                disabled: true,
                className: "opacity-40 text-xs cursor-default",
              },
              { label: "", disabled: true, className: "h-px my-1 bg-border cursor-default" },
              {
                label: "Settings",
                icon: <Settings className="h-4 w-4" />,
                onClick: () => onPageChange?.("settings"),
              },
              {
                label: "Logout",
                icon: <LogOut className="h-4 w-4" />,
                destructive: true,
                onClick: handleLogout,
              },
            ]}
          />
        </div>
      </header>

      {/* ── Body ─────────────────────────────────────────────────── */}
      <div className="flex flex-1">
        {/* Desktop sidebar */}
        <aside className="hidden lg:flex w-64 shrink-0 flex-col border-r border-border bg-card p-4">
          <SidebarContent
            activePage={activePage}
            onPageChange={onPageChange}
            medicineCount={medicineCount}
            onNavigate={onNavigate}
          />
        </aside>

        {/* Main content */}
        <main className="flex-1 overflow-y-auto">
          <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:px-8">
            {children}
          </div>

          {/* Footer */}
          <footer className="border-t border-border px-4 py-6 text-center sm:px-6 lg:px-8">
            <p className="text-xs text-muted-foreground">
              Built with ❤️ for Dad · DadCare · Father&apos;s Day Initiative
            </p>
          </footer>
        </main>
      </div>

      {/* ── Mobile Sheet Sidebar ─────────────────────────────────── */}
      <Sheet open={mobileSheetOpen} onOpenChange={setMobileSheetOpen}>
        <div className="min-h-[50vh]">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-lg font-semibold text-foreground">Menu</h2>
            <button
              type="button"
              onClick={() => setMobileSheetOpen(false)}
              className="flex h-8 w-8 items-center justify-center rounded-full hover:bg-accent transition-colors cursor-pointer"
            >
              <X className="h-5 w-5 text-muted-foreground" />
            </button>
          </div>
          <SidebarContent
            activePage={activePage}
            onPageChange={onPageChange}
            medicineCount={medicineCount}
            onNavigate={onNavigate}
            onCloseMobile={() => setMobileSheetOpen(false)}
          />
        </div>
      </Sheet>
    </div>
  );
}
