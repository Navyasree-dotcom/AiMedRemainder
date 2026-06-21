"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Apple,
  Droplet,
  Footprints,
  Heart,
  Moon,
  Pill,
  Smile,
  Sun,
  type LucideIcon,
  Lightbulb,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { HEALTH_TIPS } from "@/lib/dadcare/health-tips";
import { cn } from "@/lib/utils";

const ICONS: Record<string, LucideIcon> = {
  droplet: Droplet,
  pill: Pill,
  footprints: Footprints,
  apple: Apple,
  moon: Moon,
  heart: Heart,
  sun: Sun,
  smile: Smile,
};

const ROTATE_MS = 6000;

export function HealthTipsCard({ className }: { className?: string }) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const count = HEALTH_TIPS.length;

  useEffect(() => {
    if (paused) return;
    const id = setInterval(() => {
      setIndex((i) => (i + 1) % count);
    }, ROTATE_MS);
    return () => clearInterval(id);
  }, [paused, count]);

  const tip = HEALTH_TIPS[index];
  const Icon = ICONS[tip.icon] ?? Lightbulb;

  return (
    <Card
      className={cn(
        "relative overflow-hidden border-primary/10 p-0",
        className,
      )}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      <div className="relative flex h-full flex-col">
        <div className="gradient-primary px-6 py-5 text-white">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="grid h-9 w-9 place-items-center rounded-xl bg-white/20">
                <Lightbulb className="h-5 w-5" />
              </span>
              <div>
                <p className="text-sm font-semibold">Health Tip</p>
                <p className="text-[11px] text-white/80">
                  Rotating advice · {index + 1}/{count}
                </p>
              </div>
            </div>
            <div className="flex gap-1">
              <Button
                size="icon"
                variant="ghost"
                className="h-8 w-8 text-white hover:bg-white/20"
                onClick={() => setIndex((i) => (i - 1 + count) % count)}
                aria-label="Previous tip"
              >
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <Button
                size="icon"
                variant="ghost"
                className="h-8 w-8 text-white hover:bg-white/20"
                onClick={() => setIndex((i) => (i + 1) % count)}
                aria-label="Next tip"
              >
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </div>

        <div className="relative flex-1 px-6 py-6">
          <AnimatePresence mode="wait">
            <motion.div
              key={index}
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -14 }}
              transition={{ duration: 0.35 }}
              className="flex items-start gap-4"
            >
              <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-primary/10 text-primary">
                <Icon className="h-6 w-6" />
              </span>
              <div>
                <h4 className="text-base font-semibold">{tip.title}</h4>
                <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                  {tip.text}
                </p>
              </div>
            </motion.div>
          </AnimatePresence>

          <div className="mt-6 flex gap-1.5">
            {HEALTH_TIPS.map((_, i) => (
              <button
                key={i}
                onClick={() => setIndex(i)}
                aria-label={`Go to tip ${i + 1}`}
                className={cn(
                  "h-1.5 rounded-full transition-all",
                  i === index
                    ? "w-6 bg-primary"
                    : "w-1.5 bg-muted-foreground/30 hover:bg-muted-foreground/50",
                )}
              />
            ))}
          </div>
        </div>
      </div>
    </Card>
  );
}
