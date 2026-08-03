"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  ArrowLeft,
  ArrowRight,
  Heart,
  Mail,
  Lock,
  User as UserIcon,
  ShieldCheck,
  Bell,
  Activity,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { useAppStore } from "@/lib/app/store";
import type { AuthView } from "@/lib/app/types";
import { BrandMark, BrandWordmark } from "@/components/app/shared/brand";
import { ThemeToggle } from "@/components/app/shared/theme-toggle";

interface AuthPageProps {
  initialView?: AuthView;
  onBack: () => void;
  onAuthed: () => void;
}

export function AuthPage({ initialView = "login", onBack, onAuthed }: AuthPageProps) {
  const [view, setView] = useState<AuthView>(initialView);
  const { toast } = useToast();

  return (
    <div className="flex min-h-screen flex-col">
      <header className="flex h-16 items-center justify-between px-4 sm:px-6 lg:px-8">
        <Button variant="ghost" size="sm" onClick={onBack} className="gap-1.5">
          <ArrowLeft className="h-4 w-4" />
          Back home
        </Button>
        <div className="flex items-center gap-2">
          <ThemeToggle />
        </div>
      </header>

      <main className="mx-auto grid w-full max-w-6xl flex-1 items-center gap-10 px-4 py-8 sm:px-6 lg:grid-cols-2 lg:px-8">
        {/* Branded side panel */}
        <div className="relative hidden overflow-hidden rounded-3xl gradient-primary p-10 text-white shadow-glow lg:block">
          <div className="pointer-events-none absolute inset-0 bg-grid opacity-20" />
          <div className="pointer-events-none absolute -bottom-16 -right-16 h-64 w-64 rounded-full bg-white/10 blur-2xl" />
          <div className="relative flex h-full flex-col">
            <BrandWordmark className="[&_span]:text-white [&_.gradient-text]:text-white" />
            <div className="mt-auto">
              <h2 className="text-3xl font-bold leading-tight">
                A healthier routine,
                <br /> built around you.
              </h2>
              <p className="mt-4 max-w-sm text-white/90">
                Join AI Medicine Reminder to set medicine reminders, track daily
                progress, and never miss a dose again — all stored privately on
                your device.
              </p>
              <ul className="mt-8 space-y-3 text-sm">
                <Feature icon={Bell} text="Timely browser notifications for every dose" />
                <Feature icon={Activity} text="Daily tracker with live progress" />
                <Feature icon={ShieldCheck} text="Your data never leaves this device" />
              </ul>
            </div>
            <p className="mt-8 text-sm text-white/80">
              Never miss a dose. Smart reminders powered by AI.
            </p>
          </div>
        </div>

        {/* Form side */}
        <div className="mx-auto w-full max-w-md">
          <div className="mb-8 flex items-center gap-3 lg:hidden">
            <BrandMark className="h-11 w-11" />
            <div>
              <p className="text-xl font-bold">
                AI Medicine <span className="gradient-text">Reminder</span>
              </p>
              <p className="text-xs text-muted-foreground">
                Smart Medication Reminders
              </p>
            </div>
          </div>

          <AnimatePresence mode="wait">
            {view === "login" ? (
              <motion.div
                key="login"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -12 }}
                transition={{ duration: 0.25 }}
              >
                <LoginForm
                  onSwitch={() => setView("signup")}
                  onAuthed={onAuthed}
                />
              </motion.div>
            ) : (
              <motion.div
                key="signup"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -12 }}
                transition={{ duration: 0.25 }}
              >
                <SignupForm
                  onSwitch={() => setView("login")}
                  onAuthed={onAuthed}
                />
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </main>
    </div>
  );
}

function Feature({ icon: Icon, text }: { icon: typeof Bell; text: string }) {
  return (
    <li className="flex items-center gap-3">
      <span className="grid h-8 w-8 place-items-center rounded-lg bg-white/15">
        <Icon className="h-4 w-4" />
      </span>
      {text}
    </li>
  );
}

function AuthCard({ children }: { children: React.ReactNode }) {
  return (
    <Card className="p-6 shadow-soft sm:p-8">
      <div className="flex items-center gap-2 text-primary">
        <Heart className="h-5 w-5" />
        <span className="text-sm font-semibold uppercase tracking-wider">
          AI Medicine Reminder
        </span>
      </div>
      {children}
    </Card>
  );
}

function LoginForm({
  onSwitch,
  onAuthed,
}: {
  onSwitch: () => void;
  onAuthed: () => void;
}) {
  const { toast } = useToast();
  const login = useAppStore((s) => s.login);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    const res = login(email, password);
    setLoading(false);
    if (!res.ok) {
      toast({
        title: "Login failed",
        description: res.error,
        variant: "destructive",
      });
      return;
    }
    toast({ title: "Welcome back!", description: "You're logged in to AI Medicine Reminder." });
    onAuthed();
  }

  return (
    <AuthCard>
      <h1 className="mt-4 text-2xl font-bold">Welcome back to AI Medicine Reminder</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        Log in to manage your medication schedule.
      </p>
      <form onSubmit={handleSubmit} className="mt-6 space-y-4">
        <Field label="Email" htmlFor="email">
          <div className="relative">
            <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              id="email"
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              className="pl-9"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>
        </Field>
        <Field label="Password" htmlFor="password">
          <div className="relative">
            <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              id="password"
              type="password"
              autoComplete="current-password"
              placeholder="••••••••"
              className="pl-9"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>
        </Field>
        <Button type="submit" className="w-full gap-1.5" disabled={loading}>
          {loading ? "Logging in…" : "Login"}
          {!loading && <ArrowRight className="h-4 w-4" />}
        </Button>
      </form>
      <p className="mt-6 text-center text-sm text-muted-foreground">
        Don&apos;t have an account?{" "}
        <button
          onClick={onSwitch}
          className="font-semibold text-primary hover:underline"
        >
          Create Account
        </button>
      </p>
    </AuthCard>
  );
}

function SignupForm({
  onSwitch,
  onAuthed,
}: {
  onSwitch: () => void;
  onAuthed: () => void;
}) {
  const { toast } = useToast();
  const signup = useAppStore((s) => s.signup);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    const res = signup(name, email, password);
    setLoading(false);
    if (!res.ok) {
      toast({
        title: "Sign up failed",
        description: res.error,
        variant: "destructive",
      });
      return;
    }
    toast({
      title: "Account created 🎉",
      description: "Welcome to AI Medicine Reminder. Let's stay on track together!",
    });
    onAuthed();
  }

  return (
    <AuthCard>
      <h1 className="mt-4 text-2xl font-bold">Create your account</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        It&apos;s free and stays entirely on your device.
      </p>
      <form onSubmit={handleSubmit} className="mt-6 space-y-4">
        <Field label="Full Name" htmlFor="name">
          <div className="relative">
            <UserIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              id="name"
              type="text"
              autoComplete="name"
              placeholder="Jane Doe"
              className="pl-9"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
          </div>
        </Field>
        <Field label="Email" htmlFor="email">
          <div className="relative">
            <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              id="email"
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              className="pl-9"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>
        </Field>
        <Field label="Password" htmlFor="password" hint="At least 6 characters">
          <div className="relative">
            <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              id="password"
              type="password"
              autoComplete="new-password"
              placeholder="••••••••"
              className="pl-9"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              minLength={6}
            />
          </div>
        </Field>
        <Button type="submit" className="w-full gap-1.5" disabled={loading}>
          {loading ? "Creating account…" : "Create Account"}
          {!loading && <ArrowRight className="h-4 w-4" />}
        </Button>
      </form>
      <p className="mt-6 text-center text-sm text-muted-foreground">
        Already have an account?{" "}
        <button
          onClick={onSwitch}
          className="font-semibold text-primary hover:underline"
        >
          Login
        </button>
      </p>
    </AuthCard>
  );
}

function Field({
  label,
  htmlFor,
  hint,
  children,
}: {
  label: string;
  htmlFor: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between">
        <Label htmlFor={htmlFor}>{label}</Label>
        {hint && <span className="text-xs text-muted-foreground">{hint}</span>}
      </div>
      {children}
    </div>
  );
}
