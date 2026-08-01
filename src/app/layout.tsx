import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { Toaster } from "@/components/ui/toaster";
import { ThemeProvider } from "@/components/app/theme-provider";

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
  icons: {
    icon: [
      { url: "/icon.svg", type: "image/svg+xml" },
      { url: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [{ url: "/icon-192.png", sizes: "192x192" }],
  },
  manifest: "/manifest.webmanifest",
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
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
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
        </ThemeProvider>
      </body>
    </html>
  );
}
