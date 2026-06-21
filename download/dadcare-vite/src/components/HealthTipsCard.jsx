import React, { useState, useEffect, useCallback } from "react";
import { Lightbulb } from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import Card from "@/components/ui/Card";
import healthTips from "@/lib/health-tips";
import { cn } from "@/lib/utils";

function getRandomIndex(exclude) {
  if (healthTips.length <= 1) return 0;
  let idx;
  do {
    idx = Math.floor(Math.random() * healthTips.length);
  } while (idx === exclude);
  return idx;
}

const fadeVariants = {
  initial: { opacity: 0, y: 8 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: -8 },
};

/**
 * Rotating health tip card. Cycles through tips every 30 seconds
 * with a fade/slide animation powered by framer-motion.
 *
 * @param {{ className?: string }} props
 */
export default function HealthTipsCard({ className }) {
  const [tipIndex, setTipIndex] = useState(() =>
    Math.floor(Math.random() * healthTips.length)
  );

  const nextTip = useCallback(() => {
    setTipIndex((prev) => getRandomIndex(prev));
  }, []);

  useEffect(() => {
    const id = setInterval(nextTip, 30000);
    return () => clearInterval(id);
  }, [nextTip]);

  const tip = healthTips[tipIndex];

  return (
    <Card className={cn("p-4", className)}>
      <div className="mb-2 flex items-center gap-2">
        <Lightbulb className="h-5 w-5 text-amber-500" />
        <h3 className="text-sm font-semibold text-foreground">Health Tip</h3>
      </div>

      <div className="relative min-h-[60px]">
        <AnimatePresence mode="wait">
          <motion.div
            key={tip.id}
            variants={fadeVariants}
            initial="initial"
            animate="animate"
            exit="exit"
            transition={{ duration: 0.3, ease: "easeInOut" }}
          >
            <p className="text-sm font-medium leading-snug text-foreground">
              {tip.title}
            </p>
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
              {tip.content}
            </p>
          </motion.div>
        </AnimatePresence>
      </div>
    </Card>
  );
}