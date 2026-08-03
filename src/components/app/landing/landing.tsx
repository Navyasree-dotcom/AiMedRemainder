"use client";

import { motion } from "framer-motion";
import {
  Bell,
  CalendarClock,
  ClipboardList,
  HeartPulse,
  LayoutDashboard,
  Moon,
  ShieldCheck,
  Sparkles,
  ArrowRight,
  Activity,
  CalendarCheck,
  AlarmClock,
  RefreshCw,
  Users,
  Smartphone,
  CloudUpload,
  CheckCircle2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { BrandMark, BrandWordmark } from "@/components/app/shared/brand";
import { ThemeToggle } from "@/components/app/shared/theme-toggle";

interface LandingProps {
  onGetStarted: () => void;
  onLogin: () => void;
}

const FEATURES = [
  {
    icon: Sparkles,
    title: "AI-Powered Medicine Reminders",
    text: "Intelligent reminders that adapt to your routine and help you take every dose at the right time.",
    color: "from-blue-500 to-blue-600",
  },
  {
    icon: CalendarCheck,
    title: "Medication Scheduling",
    text: "Build personalized schedules for tablets, syrups, capsules, and injections with custom times.",
    color: "from-emerald-500 to-emerald-600",
  },
  {
    icon: RefreshCw,
    title: "Refill Reminders",
    text: "Stay ahead of empty packs with refill alerts so you never run out of essential medication.",
    color: "from-indigo-500 to-violet-600",
  },
  {
    icon: Bell,
    title: "Smart Notification System",
    text: "Browser notifications fire the moment a dose is due — no app install or backend required.",
    color: "from-amber-500 to-orange-500",
  },
  {
    icon: Activity,
    title: "Daily Medicine Tracking",
    text: "Track taken, pending, and missed doses each day with a clear visual progress snapshot.",
    color: "from-cyan-500 to-teal-600",
  },
  {
    icon: AlarmClock,
    title: "Missed Dose Alerts",
    text: "Get instantly notified when a scheduled dose is missed so you can act quickly.",
    color: "from-rose-500 to-pink-600",
  },
  {
    icon: ClipboardList,
    title: "Medication History",
    text: "Browse, search, and filter a full history of every dose with status and time taken.",
    color: "from-violet-500 to-purple-600",
  },
  {
    icon: Users,
    title: "Caregiver Support",
    text: "Set up and monitor medication schedules for family members or those you care for.",
    color: "from-fuchsia-500 to-pink-600",
  },
  {
    icon: Smartphone,
    title: "Multi-Device Access",
    text: "Access your medication schedule from any device with a responsive, mobile-first design.",
    color: "from-sky-500 to-blue-600",
  },
  {
    icon: CloudUpload,
    title: "Secure Cloud Storage",
    text: "Export and back up your data anytime. Your information stays private and under your control.",
    color: "from-emerald-500 to-teal-600",
  },
  {
    icon: LayoutDashboard,
    title: "Easy-to-Use Dashboard",
    text: "A clean, modern dashboard built for everyone — no training required, just results.",
    color: "from-indigo-500 to-blue-600",
  },
  {
    icon: HeartPulse,
    title: "Responsive Design",
    text: "A polished experience on phones, tablets, and desktops with light and dark modes.",
    color: "from-rose-500 to-red-600",
  },
];

export function Landing({ onGetStarted, onLogin }: LandingProps) {
  return (
    <div className="flex min-h-screen flex-col">
      <LandingNavbar onGetStarted={onGetStarted} onLogin={onLogin} />

      <main className="flex-1">
        <Hero onGetStarted={onGetStarted} onLearnMore={() => scrollTo("features")} />
        <Features />
        <About />
        <CTA onGetStarted={onGetStarted} />
      </main>

      <LandingFooter />
    </div>
  );
}

function LandingNavbar({
  onGetStarted,
  onLogin,
}: {
  onGetStarted: () => void;
  onLogin: () => void;
}) {
  return (
    <header className="sticky top-0 z-40 border-b border-border/60 glass">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <BrandWordmark />
        <nav className="hidden items-center gap-7 text-sm font-medium text-muted-foreground md:flex">
          <button
            onClick={() => scrollTo("features")}
            className="transition-colors hover:text-foreground"
          >
            Features
          </button>
          <button
            onClick={() => scrollTo("about")}
            className="transition-colors hover:text-foreground"
          >
            About
          </button>
          <button
            onClick={() => scrollTo("footer")}
            className="transition-colors hover:text-foreground"
          >
            Contact
          </button>
        </nav>
        <div className="flex items-center gap-2">
          <ThemeToggle />
          <Button variant="ghost" onClick={onLogin} className="hidden sm:inline-flex">
            Login
          </Button>
          <Button onClick={onGetStarted} className="gap-1.5">
            Get Started
            <ArrowRight className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </header>
  );
}

function Hero({
  onGetStarted,
  onLearnMore,
}: {
  onGetStarted: () => void;
  onLearnMore: () => void;
}) {
  return (
    <section className="relative overflow-hidden gradient-hero">
      <div className="absolute inset-0 bg-grid [mask-image:radial-gradient(ellipse_at_center,black_30%,transparent_75%)]" />
      {/* Decorative blobs */}
      <div className="pointer-events-none absolute -left-24 top-10 h-72 w-72 rounded-full bg-blue-500/20 blur-3xl animate-blob" />
      <div className="pointer-events-none absolute right-0 top-40 h-80 w-80 rounded-full bg-emerald-500/20 blur-3xl animate-blob [animation-delay:3s]" />
      <div className="pointer-events-none absolute bottom-0 left-1/3 h-72 w-72 rounded-full bg-indigo-500/20 blur-3xl animate-blob [animation-delay:6s]" />

      <div className="relative mx-auto grid max-w-7xl items-center gap-12 px-4 py-20 sm:px-6 lg:grid-cols-2 lg:px-8 lg:py-28">
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
        >
          <div className="inline-flex items-center gap-2 rounded-full border border-primary/20 bg-primary/5 px-3 py-1 text-xs font-semibold text-primary">
            <Sparkles className="h-3.5 w-3.5" />
            AI-Powered Medication Management
          </div>
          <h1 className="mt-5 text-4xl font-extrabold leading-tight tracking-tight sm:text-5xl lg:text-6xl">
            AI Medicine{" "}
            <span className="gradient-text">Reminder</span>
          </h1>
          <p className="mt-5 max-w-xl text-lg text-muted-foreground">
            Stay on track with your medications using intelligent reminders,
            personalized schedules, and AI-powered health assistance.{" "}
            <span className="font-semibold text-foreground">
              Never miss a dose.
            </span>
          </p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <Button size="lg" onClick={onGetStarted} className="gap-2 text-base">
              Get Started
              <ArrowRight className="h-4 w-4" />
            </Button>
            <Button
              size="lg"
              variant="outline"
              onClick={onLearnMore}
              className="text-base"
            >
              Learn More
            </Button>
          </div>
          <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-muted-foreground">
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="h-4 w-4 text-emerald-500" />
              100% Local & Private
            </span>
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="h-4 w-4 text-emerald-500" />
              No backend required
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Moon className="h-4 w-4 text-emerald-500" />
              Dark mode
            </span>
          </div>
        </motion.div>

        <HeroIllustration />
      </div>
    </section>
  );
}

function HeroIllustration() {
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.94 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.7, delay: 0.15 }}
      className="relative mx-auto w-full max-w-lg"
    >
      {/* Main card */}
      <Card className="relative z-10 gap-0 overflow-hidden border-primary/10 p-6 shadow-glow">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <BrandMark className="h-9 w-9" />
            <div>
              <p className="text-sm font-semibold">Today&apos;s Schedule</p>
              <p className="text-xs text-muted-foreground">3 medicines · 5 doses</p>
            </div>
          </div>
          <span className="rounded-full bg-emerald-500/15 px-2.5 py-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
            80% done
          </span>
        </div>

        <div className="mt-5 space-y-3">
          <DoseRow icon={Activity} name="Metformin" dose="500 mg" time="8:00 AM" taken />
          <DoseRow icon={RefreshCw} name="Cough Syrup" dose="10 ml" time="2:00 PM" taken />
          <DoseRow icon={Bell} name="Insulin" dose="10 IU" time="8:00 PM" pending />
        </div>

        <div className="mt-5 h-2 w-full overflow-hidden rounded-full bg-muted">
          <div className="h-full w-[80%] rounded-full gradient-primary" />
        </div>
      </Card>

      {/* Floating badges */}
      <motion.div
        animate={{ y: [0, -10, 0] }}
        transition={{ duration: 5, repeat: Infinity, ease: "easeInOut" }}
        className="absolute -left-6 top-16 z-20 rounded-2xl border border-border bg-card p-3 shadow-soft sm:-left-10"
      >
        <div className="flex items-center gap-2">
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-emerald-500/15 text-emerald-500">
            <Bell className="h-4 w-4" />
          </span>
          <div>
            <p className="text-xs font-semibold">Reminder</p>
            <p className="text-[10px] text-muted-foreground">Time for Metformin</p>
          </div>
        </div>
      </motion.div>

      <motion.div
        animate={{ y: [0, 10, 0] }}
        transition={{ duration: 6, repeat: Infinity, ease: "easeInOut", delay: 1 }}
        className="absolute -right-4 bottom-10 z-20 rounded-2xl border border-border bg-card p-3 shadow-soft sm:-right-8"
      >
        <div className="flex items-center gap-2">
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-indigo-500/15 text-indigo-500">
            <Sparkles className="h-4 w-4" />
          </span>
          <div>
            <p className="text-xs font-semibold">AI Insight</p>
            <p className="text-[10px] text-muted-foreground">Adherence up 12%</p>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}

function DoseRow({
  icon: Icon,
  name,
  dose,
  time,
  taken,
  pending,
}: {
  icon: typeof Bell;
  name: string;
  dose: string;
  time: string;
  taken?: boolean;
  pending?: boolean;
}) {
  return (
    <div className="flex items-center justify-between rounded-xl border border-border bg-background/60 px-3 py-2.5">
      <div className="flex items-center gap-3">
        <span
          className={`grid h-9 w-9 place-items-center rounded-lg ${
            taken
              ? "bg-emerald-500/15 text-emerald-500"
              : "bg-primary/10 text-primary"
          }`}
        >
          <Icon className="h-4 w-4" />
        </span>
        <div>
          <p className="text-sm font-semibold">{name}</p>
          <p className="text-xs text-muted-foreground">
            {dose} · {time}
          </p>
        </div>
      </div>
      {taken ? (
        <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
          Taken
        </span>
      ) : pending ? (
        <span className="rounded-full bg-amber-500/15 px-2.5 py-0.5 text-xs font-semibold text-amber-600 dark:text-amber-400">
          Pending
        </span>
      ) : null}
    </div>
  );
}

function Features() {
  return (
    <section id="features" className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8 lg:py-28">
      <div className="mx-auto max-w-2xl text-center">
        <p className="text-sm font-semibold uppercase tracking-widest text-primary">
          Features
        </p>
        <h2 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">
          Everything you need to stay on schedule
        </h2>
        <p className="mt-4 text-muted-foreground">
          A complete, professional set of tools designed to make medication
          management effortless for patients, families, and caregivers.
        </p>
      </div>

      <div className="mt-14 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {FEATURES.map((f, i) => (
          <motion.div
            key={f.title}
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-60px" }}
            transition={{ duration: 0.45, delay: (i % 3) * 0.08 }}
          >
            <Card className="group h-full p-6 transition-all hover:-translate-y-1 hover:shadow-glow">
              <span
                className={`grid h-12 w-12 place-items-center rounded-2xl bg-gradient-to-br ${f.color} text-white shadow-sm transition-transform group-hover:scale-110`}
              >
                <f.icon className="h-6 w-6" />
              </span>
              <h3 className="mt-5 text-lg font-semibold">{f.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                {f.text}
              </p>
            </Card>
          </motion.div>
        ))}
      </div>
    </section>
  );
}

function About() {
  return (
    <section id="about" className="border-y border-border/60 bg-muted/30">
      <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 py-20 sm:px-6 lg:grid-cols-2 lg:px-8 lg:py-24">
        <motion.div
          initial={{ opacity: 0, x: -24 }}
          whileInView={{ opacity: 1, x: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.5 }}
        >
          <p className="text-sm font-semibold uppercase tracking-widest text-primary">
            About
          </p>
          <h2 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">
            Intelligent medication management for everyone
          </h2>
          <p className="mt-5 text-muted-foreground">
            AI Medicine Reminder is a modern medication management platform that
            helps users organize medicines, receive timely reminders, monitor
            adherence, and improve medication routines through intelligent
            automation.
          </p>
          <p className="mt-4 text-muted-foreground">
            Whether you manage your own medication or care for a family member,
            AI Medicine Reminder gives you a reliable, private, and beautifully
            simple way to stay on track — built for patients, families, and
            caregivers alike.
          </p>
          <div className="mt-8 grid grid-cols-3 gap-4">
            <Stat value="100%" label="Private" />
            <Stat value="0$" label="Cost forever" />
            <Stat value="24/7" label="Always on" />
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, scale: 0.94 }}
          whileInView={{ opacity: 1, scale: 1 }}
          viewport={{ once: true }}
          transition={{ duration: 0.5 }}
          className="relative"
        >
          <Card className="p-8 shadow-glow">
            <div className="flex items-center gap-3">
              <span className="grid h-12 w-12 place-items-center rounded-2xl gradient-accent text-white">
                <CalendarClock className="h-6 w-6" />
              </span>
              <div>
                <p className="font-semibold">A day with AI Medicine Reminder</p>
                <p className="text-sm text-muted-foreground">
                  Reminders that actually get followed
                </p>
              </div>
            </div>
            <ul className="mt-6 space-y-4">
              {[
                "Wake up to a clear list of today's doses",
                "Get a gentle notification at each reminder time",
                "Mark doses taken in one tap — history updates instantly",
                "Review weekly progress and celebrate streaks",
              ].map((t) => (
                <li key={t} className="flex items-start gap-3">
                  <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-500" />
                  <span className="text-sm">{t}</span>
                </li>
              ))}
            </ul>
          </Card>
        </motion.div>
      </div>
    </section>
  );
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <div className="rounded-2xl border border-border bg-card p-4 text-center">
      <p className="text-2xl font-extrabold gradient-text">{value}</p>
      <p className="mt-1 text-xs text-muted-foreground">{label}</p>
    </div>
  );
}

function CTA({ onGetStarted }: { onGetStarted: () => void }) {
  return (
    <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
      <div className="relative overflow-hidden rounded-3xl gradient-primary px-6 py-14 text-center text-white shadow-glow sm:px-12">
        <div className="pointer-events-none absolute inset-0 bg-grid opacity-20" />
        <div className="relative">
          <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">
            Take control of your medication routine
          </h2>
          <p className="mx-auto mt-4 max-w-xl text-white/90">
            Start in under a minute. No credit card, no setup — just a healthier
            routine with intelligent reminders that keep you on track.
          </p>
          <Button
            size="lg"
            variant="secondary"
            onClick={onGetStarted}
            className="mt-8 gap-2 bg-white text-primary hover:bg-white/90"
          >
            Get Started Free
            <ArrowRight className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </section>
  );
}

function LandingFooter() {
  return (
    <footer id="footer" className="border-t border-border/60 bg-card">
      <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-4 py-8 sm:px-6 md:flex-row lg:px-8">
        <BrandWordmark />
        <p className="max-w-md text-center text-sm text-muted-foreground md:text-right">
          Helping people manage medications with intelligent reminders and
          AI-powered assistance.
        </p>
        <p className="text-xs text-muted-foreground">
          © {new Date().getFullYear()} AI Medicine Reminder
        </p>
      </div>
    </footer>
  );
}

function scrollTo(id: string) {
  if (typeof document === "undefined") return;
  document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
}
