"use client";

import {
  LayoutDashboard,
  Pill,
  Activity,
  ClipboardList,
  Settings,
  type LucideIcon,
} from "lucide-react";
import type { DashboardPage } from "@/lib/dadcare/types";

export interface NavItem {
  id: DashboardPage;
  label: string;
  icon: LucideIcon;
  description: string;
}

export const NAV_ITEMS: NavItem[] = [
  {
    id: "dashboard",
    label: "Dashboard",
    icon: LayoutDashboard,
    description: "Overview & today's snapshot",
  },
  {
    id: "medicines",
    label: "Medicines",
    icon: Pill,
    description: "Manage medicine reminders",
  },
  {
    id: "tracker",
    label: "Daily Tracker",
    icon: Activity,
    description: "Track today's doses",
  },
  {
    id: "history",
    label: "History",
    icon: ClipboardList,
    description: "Search & filter past doses",
  },
  {
    id: "settings",
    label: "Settings",
    icon: Settings,
    description: "Preferences & data",
  },
];
