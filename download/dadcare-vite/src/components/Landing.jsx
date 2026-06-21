import React from "react";
import { motion } from "framer-motion";
import { Heart, Pill, Clock, Shield, ArrowRight } from "lucide-react";
import { BrandMark } from "@/components/Brand";
import Button from "@/components/ui/Button";

const container = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: {
      staggerChildren: 0.15,
      delayChildren: 0.1,
    },
  },
};

const fadeUp = {
  hidden: { opacity: 0, y: 30 },
  show: {
    opacity: 1,
    y: 0,
    transition: {
      duration: 0.6,
      ease: [0.22, 1, 0.36, 1],
    },
  },
};

const features = [
  {
    icon: Pill,
    title: "Medicine Management",
    description: "Organize all medicines with dosages, schedules, and reminders",
  },
  {
    icon: Clock,
    title: "Smart Reminders",
    description: "Never miss a dose with timely notifications and alerts",
  },
  {
    icon: Shield,
    title: "Health Tracking",
    description: "Track adherence history and monitor health progress",
  },
];

export default function Landing({ onGetStarted, onLogin }) {
  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-background">
      {/* Grid background pattern */}
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.03] dark:opacity-[0.05]"
        style={{
          backgroundImage: `linear-gradient(to right, currentColor 1px, transparent 1px),
                             linear-gradient(to bottom, currentColor 1px, transparent 1px)`,
          backgroundSize: "64px 64px",
        }}
      />

      {/* Gradient orbs */}
      <div className="pointer-events-none absolute -top-40 -right-40 h-96 w-96 rounded-full bg-indigo-500/10 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-40 -left-40 h-96 w-96 rounded-full bg-violet-500/10 blur-3xl" />
      <div className="pointer-events-none absolute top-1/2 left-1/2 h-64 w-64 -translate-x-1/2 -translate-y-1/2 rounded-full bg-indigo-500/5 blur-3xl" />

      {/* Content */}
      <motion.div
        variants={container}
        initial="hidden"
        animate="show"
        className="relative z-10 mx-auto max-w-4xl px-6 py-16 text-center"
      >
        {/* Brand */}
        <motion.div variants={fadeUp} className="mb-8 flex justify-center">
          <BrandMark size={80} withPulse />
        </motion.div>

        {/* Heading */}
        <motion.h1
          variants={fadeUp}
          className="mb-2 text-5xl font-extrabold tracking-tight sm:text-6xl lg:text-7xl"
        >
          <span className="bg-gradient-to-r from-indigo-500 to-violet-500 bg-clip-text text-transparent">
            Dad
          </span>
          <span className="bg-gradient-to-r from-violet-500 to-purple-500 bg-clip-text text-transparent">
            Care
          </span>
        </motion.h1>

        {/* Subtitle */}
        <motion.p
          variants={fadeUp}
          className="mb-4 text-xl font-semibold text-muted-foreground sm:text-2xl"
        >
          Smart Medicine Reminder
        </motion.p>

        {/* Description */}
        <motion.p
          variants={fadeUp}
          className="mx-auto mb-10 max-w-2xl text-base leading-relaxed text-muted-foreground sm:text-lg"
        >
          Helping Dad stay healthy, one dose at a time. Never miss a medicine
          again with smart reminders and easy tracking.
        </motion.p>

        {/* CTA Buttons */}
        <motion.div
          variants={fadeUp}
          className="flex flex-col items-center justify-center gap-4 sm:flex-row"
        >
          <Button
            onClick={onGetStarted}
            size="lg"
            className="bg-gradient-to-r from-indigo-500 to-violet-500 text-white shadow-lg shadow-indigo-500/25 hover:from-indigo-600 hover:to-violet-600 hover:shadow-xl hover:shadow-indigo-500/30 transition-all duration-300 text-base px-8 h-12 rounded-xl"
          >
            Get Started
            <ArrowRight className="h-5 w-5" />
          </Button>
          <Button
            onClick={onLogin}
            variant="outline"
            size="lg"
            className="rounded-xl text-base px-8 h-12"
          >
            Login
          </Button>
        </motion.div>

        {/* Features */}
        <motion.div
          variants={fadeUp}
          className="mt-20 grid grid-cols-1 gap-6 sm:grid-cols-3"
        >
          {features.map((feature, index) => {
            const Icon = feature.icon;
            return (
              <motion.div
                key={index}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: 0.6 + index * 0.12 }}
                className="group rounded-2xl border border-border bg-card p-6 text-left transition-all duration-300 hover:border-indigo-200 hover:shadow-lg hover:shadow-indigo-500/5 dark:hover:border-indigo-800"
              >
                <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500/10 to-violet-500/10 text-indigo-500 transition-colors duration-300 group-hover:from-indigo-500/20 group-hover:to-violet-500/20">
                  <Icon className="h-6 w-6" />
                </div>
                <h3 className="mb-2 text-base font-semibold text-foreground">
                  {feature.title}
                </h3>
                <p className="text-sm leading-relaxed text-muted-foreground">
                  {feature.description}
                </p>
              </motion.div>
            );
          })}
        </motion.div>

        {/* Footer */}
        <motion.div variants={fadeUp} className="mt-16">
          <p className="flex items-center justify-center gap-1.5 text-sm text-muted-foreground">
            Built with <Heart className="h-4 w-4 text-rose-500 fill-rose-500" /> for Dad
          </p>
        </motion.div>
      </motion.div>
    </div>
  );
}
