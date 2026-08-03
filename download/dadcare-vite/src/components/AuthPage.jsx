import React, { useState, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { ArrowLeft, Mail, Lock, User, Eye, EyeOff } from "lucide-react";
import { useDadCareStore } from "@/lib/store";
import { BrandMark } from "@/components/Brand";
import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import Input from "@/components/ui/Input";
import Label from "@/components/ui/Label";

const formVariants = {
  initial: { opacity: 0, x: 30 },
  animate: {
    opacity: 1,
    x: 0,
    transition: { duration: 0.4, ease: [0.22, 1, 0.36, 1] },
  },
  exit: {
    opacity: 0,
    x: -30,
    transition: { duration: 0.25 },
  },
};

export default function AuthPage({ initialView = "login", onBack, onAuthed }) {
  const [view, setView] = useState(initialView);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [generalError, setGeneralError] = useState("");

  const signup = useDadCareStore((s) => s.signup);
  const login = useDadCareStore((s) => s.login);

  const isSignup = view === "signup";

  const validate = useCallback(() => {
    const newErrors = {};

    if (isSignup && (!name || !name.trim())) {
      newErrors.name = "Name is required.";
    } else if (isSignup && name.trim().length < 2) {
      newErrors.name = "Name must be at least 2 characters.";
    }

    if (!email || !email.trim()) {
      newErrors.email = "Email is required.";
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      newErrors.email = "Please enter a valid email address.";
    }

    if (!password) {
      newErrors.password = "Password is required.";
    } else if (password.length < 4) {
      newErrors.password = "Password must be at least 4 characters.";
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  }, [isSignup, name, email, password]);

  const handleSubmit = useCallback(
    async (e) => {
      e.preventDefault();
      setGeneralError("");

      if (!validate()) return;

      setIsSubmitting(true);

      // Small delay to show loading state
      await new Promise((r) => setTimeout(r, 300));

      let result;
      if (isSignup) {
        result = signup(name, email, password);
      } else {
        result = login(email, password);
      }

      setIsSubmitting(false);

      if (result.ok) {
        onAuthed?.();
      } else {
        setGeneralError(result.error || "Something went wrong.");
      }
    },
    [isSignup, name, email, password, validate, signup, login, onAuthed]
  );

  const toggleView = useCallback(() => {
    setView((prev) => (prev === "login" ? "signup" : "login"));
    setErrors({});
    setGeneralError("");
    setName("");
    setEmail("");
    setPassword("");
  }, []);

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-background px-4 py-8">
      {/* Background orbs */}
      <div className="pointer-events-none absolute -top-40 -right-40 h-96 w-96 rounded-full bg-indigo-500/10 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-40 -left-40 h-96 w-96 rounded-full bg-violet-500/10 blur-3xl" />

      {/* Back button */}
      <motion.button
        initial={{ opacity: 0, x: -10 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 0.3 }}
        onClick={onBack}
        className="absolute top-6 left-6 z-10 flex h-10 w-10 items-center justify-center rounded-full border border-border bg-background/80 text-foreground shadow-sm backdrop-blur-xl transition-colors hover:bg-accent"
      >
        <ArrowLeft className="h-5 w-5" />
      </motion.button>

      {/* Auth card */}
      <motion.div
        initial={{ opacity: 0, y: 20, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
        className="relative z-10 w-full max-w-md"
      >
        <Card className="p-8 shadow-xl shadow-indigo-500/5">
          {/* Brand */}
          <div className="mb-6 flex flex-col items-center">
            <BrandMark size={56} withPulse />
          </div>

          <AnimatePresence mode="wait">
            {isSignup ? (
              <motion.div
                key="signup"
                variants={formVariants}
                initial="initial"
                animate="animate"
                exit="exit"
              >
                <div className="mb-6 text-center">
                  <h1 className="text-2xl font-bold tracking-tight text-foreground">
                    Create Account
                  </h1>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Join DadCare to start managing medicines
                  </p>
                </div>

                <form onSubmit={handleSubmit} className="flex flex-col gap-4">
                  {/* Name field (signup only) */}
                  <div className="flex flex-col gap-1.5">
                    <Label htmlFor="auth-name">Full Name</Label>
                    <div className="relative">
                      <User className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                      <Input
                        id="auth-name"
                        type="text"
                        placeholder="Enter your name"
                        value={name}
                        onChange={(e) => {
                          setName(e.target.value);
                          if (errors.name) setErrors((p) => ({ ...p, name: "" }));
                        }}
                        className="pl-10"
                        autoComplete="name"
                        autoFocus
                      />
                    </div>
                    {errors.name && (
                      <p className="text-xs text-rose-500">{errors.name}</p>
                    )}
                  </div>

                  {/* Email field */}
                  <div className="flex flex-col gap-1.5">
                    <Label htmlFor="auth-email">Email</Label>
                    <div className="relative">
                      <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                      <Input
                        id="auth-email"
                        type="email"
                        placeholder="you@example.com"
                        value={email}
                        onChange={(e) => {
                          setEmail(e.target.value);
                          if (errors.email) setErrors((p) => ({ ...p, email: "" }));
                        }}
                        className="pl-10"
                        autoComplete="email"
                      />
                    </div>
                    {errors.email && (
                      <p className="text-xs text-rose-500">{errors.email}</p>
                    )}
                  </div>

                  {/* Password field */}
                  <div className="flex flex-col gap-1.5">
                    <Label htmlFor="auth-password">Password</Label>
                    <div className="relative">
                      <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                      <Input
                        id="auth-password"
                        type={showPassword ? "text" : "password"}
                        placeholder="At least 4 characters"
                        value={password}
                        onChange={(e) => {
                          setPassword(e.target.value);
                          if (errors.password) setErrors((p) => ({ ...p, password: "" }));
                        }}
                        className="pl-10 pr-10"
                        autoComplete="new-password"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((p) => !p)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
                        tabIndex={-1}
                      >
                        {showPassword ? (
                          <EyeOff className="h-4 w-4" />
                        ) : (
                          <Eye className="h-4 w-4" />
                        )}
                      </button>
                    </div>
                    {errors.password && (
                      <p className="text-xs text-rose-500">{errors.password}</p>
                    )}
                  </div>

                  {/* General error */}
                  {generalError && (
                    <motion.div
                      initial={{ opacity: 0, y: -5 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm text-rose-600 dark:border-rose-800 dark:bg-rose-950/50 dark:text-rose-400"
                    >
                      {generalError}
                    </motion.div>
                  )}

                  {/* Submit */}
                  <Button
                    type="submit"
                    disabled={isSubmitting}
                    className="mt-2 w-full bg-gradient-to-r from-indigo-500 to-violet-500 text-white shadow-lg shadow-indigo-500/25 hover:from-indigo-600 hover:to-violet-600 hover:shadow-xl hover:shadow-indigo-500/30 transition-all duration-300"
                    size="lg"
                  >
                    {isSubmitting ? (
                      <span className="flex items-center gap-2">
                        <svg
                          className="h-4 w-4 animate-spin"
                          viewBox="0 0 24 24"
                          fill="none"
                        >
                          <circle
                            className="opacity-25"
                            cx="12"
                            cy="12"
                            r="10"
                            stroke="currentColor"
                            strokeWidth="4"
                          />
                          <path
                            className="opacity-75"
                            fill="currentColor"
                            d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
                          />
                        </svg>
                        Creating Account...
                      </span>
                    ) : (
                      "Create Account"
                    )}
                  </Button>
                </form>
              </motion.div>
            ) : (
              <motion.div
                key="login"
                variants={formVariants}
                initial="initial"
                animate="animate"
                exit="exit"
              >
                <div className="mb-6 text-center">
                  <h1 className="text-2xl font-bold tracking-tight text-foreground">
                    Welcome Back
                  </h1>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Sign in to continue to DadCare
                  </p>
                </div>

                <form onSubmit={handleSubmit} className="flex flex-col gap-4">
                  {/* Email field */}
                  <div className="flex flex-col gap-1.5">
                    <Label htmlFor="auth-login-email">Email</Label>
                    <div className="relative">
                      <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                      <Input
                        id="auth-login-email"
                        type="email"
                        placeholder="you@example.com"
                        value={email}
                        onChange={(e) => {
                          setEmail(e.target.value);
                          if (errors.email) setErrors((p) => ({ ...p, email: "" }));
                        }}
                        className="pl-10"
                        autoComplete="email"
                        autoFocus
                      />
                    </div>
                    {errors.email && (
                      <p className="text-xs text-rose-500">{errors.email}</p>
                    )}
                  </div>

                  {/* Password field */}
                  <div className="flex flex-col gap-1.5">
                    <Label htmlFor="auth-login-password">Password</Label>
                    <div className="relative">
                      <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                      <Input
                        id="auth-login-password"
                        type={showPassword ? "text" : "password"}
                        placeholder="Enter your password"
                        value={password}
                        onChange={(e) => {
                          setPassword(e.target.value);
                          if (errors.password) setErrors((p) => ({ ...p, password: "" }));
                        }}
                        className="pl-10 pr-10"
                        autoComplete="current-password"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((p) => !p)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
                        tabIndex={-1}
                      >
                        {showPassword ? (
                          <EyeOff className="h-4 w-4" />
                        ) : (
                          <Eye className="h-4 w-4" />
                        )}
                      </button>
                    </div>
                    {errors.password && (
                      <p className="text-xs text-rose-500">{errors.password}</p>
                    )}
                  </div>

                  {/* General error */}
                  {generalError && (
                    <motion.div
                      initial={{ opacity: 0, y: -5 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm text-rose-600 dark:border-rose-800 dark:bg-rose-950/50 dark:text-rose-400"
                    >
                      {generalError}
                    </motion.div>
                  )}

                  {/* Submit */}
                  <Button
                    type="submit"
                    disabled={isSubmitting}
                    className="mt-2 w-full bg-gradient-to-r from-indigo-500 to-violet-500 text-white shadow-lg shadow-indigo-500/25 hover:from-indigo-600 hover:to-violet-600 hover:shadow-xl hover:shadow-indigo-500/30 transition-all duration-300"
                    size="lg"
                  >
                    {isSubmitting ? (
                      <span className="flex items-center gap-2">
                        <svg
                          className="h-4 w-4 animate-spin"
                          viewBox="0 0 24 24"
                          fill="none"
                        >
                          <circle
                            className="opacity-25"
                            cx="12"
                            cy="12"
                            r="10"
                            stroke="currentColor"
                            strokeWidth="4"
                          />
                          <path
                            className="opacity-75"
                            fill="currentColor"
                            d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
                          />
                        </svg>
                        Signing In...
                      </span>
                    ) : (
                      "Login"
                    )}
                  </Button>
                </form>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Toggle view */}
          <div className="mt-6 border-t border-border pt-6 text-center">
            <p className="text-sm text-muted-foreground">
              {isSignup ? (
                <>
                  Already have an account?{" "}
                  <button
                    type="button"
                    onClick={toggleView}
                    className="font-semibold text-indigo-500 hover:text-indigo-600 transition-colors cursor-pointer"
                  >
                    Login
                  </button>
                </>
              ) : (
                <>
                  Don&apos;t have an account?{" "}
                  <button
                    type="button"
                    onClick={toggleView}
                    className="font-semibold text-indigo-500 hover:text-indigo-600 transition-colors cursor-pointer"
                  >
                    Sign up
                  </button>
                </>
              )}
            </p>
          </div>
        </Card>
      </motion.div>
    </div>
  );
}
