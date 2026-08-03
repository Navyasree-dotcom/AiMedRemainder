# AI Medicine Reminder

> Never Miss a Dose. Smart Medication Reminders Powered by AI.

AI Medicine Reminder is a modern medication management platform that helps users organize medicines, receive timely reminders, monitor adherence, and improve medication routines through intelligent automation.

Built for **patients, families, caregivers, and healthcare organizations**, it provides a clean, professional, and fully responsive experience that works on any device — with no backend required.

---

## Project Overview

AI Medicine Reminder lets you:

- **Organize medicines** with dosage, type (tablet, syrup, capsule, injection), frequency, and reminder times.
- **Receive intelligent reminders** through the Browser Notification API the moment a dose is due.
- **Track daily adherence** with a visual progress tracker showing taken, pending, and missed doses.
- **Review medication history** with full search, filter, and sort capabilities.
- **Manage preferences** including notifications, dark mode, and data backup/restore.

All data is stored locally in the browser (Local Storage), so your information stays private and persists across sessions.

---

## Features

- AI-powered medicine reminders
- Medication scheduling with custom reminder times
- Smart browser notification system
- Daily medicine tracking with progress visualization
- Missed dose alerts
- Medication history with search, filter, and sort
- Caregiver support — manage schedules for others
- Multi-device access (responsive, mobile-first design)
- Secure local data storage with JSON export/import
- Easy-to-use dashboard
- Rotating health tips
- **AI Assistant** — MediAssist AI chat powered by OpenAI GPT for educational medication guidance
- **PWA** — Installable on Android, iOS, and Desktop; works offline with a service worker and graceful fallback
- Light & dark mode

---

## Technology Stack

| Layer | Technology |
|-------|-----------|
| Framework | Next.js 16 (App Router) |
| Language | TypeScript 5 |
| Styling | Tailwind CSS 4 |
| UI Components | shadcn/ui (New York) + Lucide icons |
| State Management | Zustand (with persist middleware) |
| Animations | Framer Motion |
| Storage | Browser Local Storage (no backend) |
| Notifications | Browser Notification API |
| AI Assistant | OpenAI SDK (Responses API, GPT-5) |
| Markdown | react-markdown + remark-gfm |
| Icons | Sharp (build-time PNG generation) |

---

## Installation

```bash
# Clone the repository
git clone <your-repo-url>
cd ai-medicine-reminder

# Install dependencies
bun install
```

---

## Configuration

The core medication reminder features run entirely client-side and require no environment variables.

### AI Assistant (OpenAI)

The AI Assistant feature requires an OpenAI API key. Copy `.env.example` to `.env.local` and fill in your key:

```bash
cp .env.example .env.local
```

| Variable | Required | Description |
|----------|----------|-------------|
| `OPENAI_API_KEY` | **Yes** (for AI Assistant) | Your OpenAI API key. Get one at https://platform.openai.com/api-keys |
| `OPENAI_MODEL` | No | Override the default model (default: `gpt-5`). Examples: `gpt-5`, `gpt-5-mini`, `gpt-4o` |

> The API key is read **only on the server** (API route). It is never exposed to the browser or bundled into client code.

### Push Notifications (Web Push)

Background push notifications require VAPID keys. Generate them:

```bash
bun -e "console.log(JSON.stringify(require('web-push').generateVAPIDKeys()))"
```

Then add to `.env.local` (and to Vercel Environment Variables for deployment):

| Variable | Required | Description |
|----------|----------|-------------|
| `VAPID_PUBLIC_KEY` | **Yes** (for Push) | VAPID public key |
| `VAPID_PRIVATE_KEY` | **Yes** (for Push) | VAPID private key (server-only) |
| `NEXT_PUBLIC_VAPID_PUBLIC_KEY` | **Yes** (for Push) | Same as `VAPID_PUBLIC_KEY` (exposed to client — safe) |
| `VAPID_SUBJECT` | No | Default: `mailto:admin@ai-medicine-reminder.app` |
| `CRON_SECRET` | **Yes** (for Push) | Secret token to protect the cron endpoint |

**Vercel Cron:** The `vercel.json` file configures a cron job that runs every minute, checking for due reminders and sending push notifications. Vercel automatically sends the `CRON_SECRET` as a Bearer token.

Optional: regenerate PWA icons from the SVG source:

```bash
bun run scripts/gen-icons.mjs   # if present
# or use sharp directly to convert public/icon.svg to PNG sizes
```

---

## Running Locally

```bash
# Start the development server (port 3000)
bun run dev
```

Open `http://localhost:3000` in your browser.

### Other commands

```bash
bun run lint      # Run ESLint
bun run build     # Production build
bun run start     # Serve the production build
```

---

## Deployment

### Deploy to Vercel

1. Push the project to a GitHub repository.
2. In [Vercel](https://vercel.com), click **New Project** → **Import** the repository.
3. Vercel auto-detects Next.js — no configuration needed.
4. Under **Settings → Environment Variables**, add:
   - `OPENAI_API_KEY` — your OpenAI API key (required for the AI Assistant)
   - `OPENAI_MODEL` (optional) — e.g. `gpt-5` (default) or `gpt-4o`
5. Click **Deploy**.

> Only `OPENAI_API_KEY` is needed to enable the AI Assistant. All other medication reminder features work without any configuration.

The app can also be deployed to any hosting provider that supports Next.js (Netlify, Cloudflare Pages, etc.).

---

## Folder Structure

```
src/
├── app/
│   ├── globals.css           # Theme palette, gradients, animations
│   ├── icon.svg              # Favicon (auto-detected by Next.js)
│   ├── layout.tsx            # Root layout, metadata, SEO, ThemeProvider
│   └── page.tsx              # Entry point → renders <AppRoot/>
├── components/
│   ├── app/
│   │   ├── app-root.tsx              # Root orchestrator (routing + hydration)
│   │   ├── theme-provider.tsx
│   │   ├── auth/auth-page.tsx        # Login + Signup
│   │   ├── landing/landing.tsx       # Hero, Features, About, CTA, Footer
│   │   ├── shared/
│   │   │   ├── brand.tsx             # Logo + wordmark
│   │   │   ├── theme-toggle.tsx
│   │   │   └── medicine-ui.tsx       # Type icons + status badges
│   │   └── dashboard/
│   │       ├── dashboard-shell.tsx   # Sidebar + topbar + mobile drawer
│   │       ├── dashboard-home.tsx    # Welcome + stats + health tips
│   │       ├── health-tips-card.tsx  # Rotating tips
│   │       ├── medicine-form-dialog.tsx
│   │       ├── medicine-manager.tsx  # List + search/filter
│   │       ├── daily-tracker.tsx     # Progress tracker
│   │       ├── history-page.tsx      # Searchable history table
│   │       ├── settings-page.tsx     # Preferences + data management
│   │       └── notification-scheduler.tsx
│   └── ui/                   # shadcn/ui primitives
├── hooks/app/
│   ├── use-clock.ts
│   ├── use-mounted.ts
│   └── use-notification-permission.ts
└── lib/app/
    ├── types.ts              # Domain types
    ├── store.ts              # Zustand store (persisted)
    ├── utils.ts              # Date/time + dose-status helpers
    ├── dose-log.ts           # Dose log builder + daily stats
    ├── notifications.ts      # Browser Notification API wrappers
    └── health-tips.ts        # Rotating tip data

public/
├── icon.svg                  # Logo source (medical cross + AI spark)
├── icon-192.png              # PWA icon (192×192)
├── icon-512.png              # PWA icon (512×512)
├── apple-icon.png            # Apple touch icon
├── favicon-32.png            # 32×32 favicon
└── manifest.webmanifest      # PWA manifest
```

---

## License

MIT License. © AI Medicine Reminder Team.

---

## Future Improvements

- AI-powered adherence insights and personalized recommendations
- Refill tracking with pharmacy integration
- Multi-user caregiver accounts with shared schedules
- Cloud sync and cross-device backup
- Voice reminders and accessibility enhancements
- Integration with wearable devices and health records
- Multi-language support
