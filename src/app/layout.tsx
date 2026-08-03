import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { Toaster } from "@/components/ui/toaster";
import { ThemeProvider } from "@/components/app/theme-provider";
import { ServiceWorkerRegister } from "@/components/app/pwa/service-worker-register";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const APP_NAME = "AI Medicine Reminder";
const APP_DESCRIPTION =
  "Never miss a dose. Smart medication reminders powered by AI — schedule medicines, track adherence, and stay healthy with intelligent automation.";

export const metadata: Metadata = {
  metadataBase: new URL("https://ai-medicine-reminder.app"),
  applicationName: APP_NAME,
  title: {
    default: "AI Medicine Reminder – Smart Medication Reminders",
    template: "%s · AI Medicine Reminder",
  },
  description: APP_DESCRIPTION,
  keywords: [
    "AI Medicine Reminder",
    "Medicine Reminder",
    "Medication Tracker",
    "Medicine Schedule",
    "Health App",
    "Reminder App",
    "Medication Management",
    "Healthcare",
    "AI Health Assistant",
    "Medication Adherence",
  ],
  authors: [{ name: "AI Medicine Reminder Team" }],
  creator: "AI Medicine Reminder Team",
  publisher: "AI Medicine Reminder",
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    title: APP_NAME,
    statusBarStyle: "default",
    startupImage: [
      { url: "/apple-touch-icon.png", media: "(device-width: 375px)" },
    ],
  },
  icons: {
    icon: [
      { url: "/favicon-16.png", sizes: "16x16", type: "image/png" },
      { url: "/favicon-32.png", sizes: "32x32", type: "image/png" },
      { url: "/icon.svg", type: "image/svg+xml" },
      { url: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [
      { url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" },
      { url: "/icon-152.png", sizes: "152x152", type: "image/png" },
      { url: "/icon-192.png", sizes: "192x192", type: "image/png" },
    ],
    shortcut: ["/favicon-32.png"],
  },
  openGraph: {
    title: "AI Medicine Reminder – Smart Medication Reminders",
    description: APP_DESCRIPTION,
    siteName: APP_NAME,
    type: "website",
    images: [{ url: "/icon-512.png", width: 512, height: 512, alt: APP_NAME }],
  },
  twitter: {
    card: "summary_large_image",
    title: "AI Medicine Reminder",
    description: APP_DESCRIPTION,
    images: ["/icon-512.png"],
  },
  category: "health",
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#2563EB" },
    { media: "(prefers-color-scheme: dark)", color: "#0B1120" },
  ],
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        {/* Web App Manifest (required for Android Chrome installability) */}
        <link rel="manifest" href="/manifest.json" crossOrigin="use-credentials" />
        
        {/* Apple PWA meta tags (Next.js doesn't emit these automatically) */}
        <meta name="mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta
          name="apple-mobile-web-app-status-bar-style"
          content="default"
        />
        <meta name="apple-mobile-web-app-title" content="AI Medicine Reminder" />
        <meta name="format-detection" content="telephone=no" />
        <meta name="application-name" content="AI Medicine Reminder" />
        <link rel="apple-touch-icon" href="/apple-touch-icon.png" />
        <link rel="apple-touch-icon" sizes="152x152" href="/icon-152.png" />
        <link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png" />
        <link rel="apple-touch-icon" sizes="192x192" href="/icon-192.png" />
      </head>
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased bg-background text-foreground`}
      >
        <ThemeProvider
          attribute="class"
          defaultTheme="light"
          enableSystem={false}
          disableTransitionOnChange
        >
          {children}
          <Toaster />
          <ServiceWorkerRegister />
        </ThemeProvider>
      </body>
    </html>
  );
}
