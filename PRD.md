# PRD — Crowd Pulse (Supabase Builder Day NYC)

> **Cursor: read this whole file, then build the app exactly as specced. Ship the smallest working version first, deploy, then add stretch goals. Hard deadline: 90 minutes total. Keep everything in one Next.js app.**

## 1. One-liner
A live crowd-reaction wall. A big screen shows a QR code; the audience scans it, taps emoji reactions that fly across the big screen in real time, sees a live "people in the room" counter, and submits + upvotes questions.

## 2. Must-haves (MVP — ship by minute 60)
1. **Phone page `/`** — big emoji buttons (🔥 👏 😂 🤯 ❤️ 🚀). Tapping one broadcasts it and shows a small local burst animation. Below: "Ask a question" input + live list of questions sorted by votes with an upvote button.
2. **Screen page `/screen`** — full-screen dark display: QR code (links to the site root), live count of phones connected, emojis floating up from random x positions, and the top 5 questions by votes (live-updating).
3. Deployed on Vercel with a public GitHub repo.

## 3. Stretch (only after MVP is deployed)
- Running total per emoji on the screen (persist to a `reactions` table or count in memory on the screen).
- "Hype meter" bar that fills based on reactions in the last 10 seconds.
- Supabase anonymous sign-in so each phone has a user id (dedupe upvotes server-side).
- Multiple rooms via `?room=CODE`.

## 4. Stack
- Next.js (App Router, TypeScript), Tailwind CSS
- `@supabase/supabase-js` (browser client only — no server code needed)
- `qrcode.react` for the QR code
- Vercel for hosting

Setup:
```bash
npx create-next-app@latest crowd-pulse --ts --tailwind --app --eslint --src-dir --import-alias "@/*" --use-npm
cd crowd-pulse
npm i @supabase/supabase-js qrcode.react
```

Env vars (`.env.local` and Vercel project settings):
```
NEXT_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=<anon or publishable key>
```

## 5. Database (run via Supabase MCP `apply_migration`, or paste into SQL editor)
```sql
create table public.questions (
  id uuid primary key default gen_random_uuid(),
  room text not null default 'nyc',
  body text not null check (char_length(body) between 1 and 200),
  votes int not null default 0,
  created_at timestamptz not null default now()
);

alter table public.questions enable row level security;

create policy "anyone can read questions"
  on public.questions for select to anon, authenticated using (true);

create policy "anyone can add questions"
  on public.questions for insert to anon, authenticated with check (votes = 0);

-- Upvotes go through a function so clients can't set arbitrary vote counts
create or replace function public.upvote(qid uuid)
returns void language sql security definer set search_path = public as $$
  update public.questions set votes = votes + 1 where id = qid;
$$;
grant execute on function public.upvote(uuid) to anon, authenticated;

-- Live updates for the questions list
alter publication supabase_realtime add table public.questions;
```

## 6. Realtime design
One channel: `room:nyc`.

| Feature | Mechanism | Details |
|---|---|---|
| Emoji reactions | **Broadcast** | event `react`, payload `{ emoji: string, x: number }` (x = random 5–95, % of screen width). Ephemeral, never stored. |
| People counter | **Presence** | phones call `channel.track({ role: 'phone', joined_at })` after `SUBSCRIBED`. Screen counts presence entries where `role === 'phone'`. Screen does **not** track itself. |
| Questions | **Postgres Changes** | subscribe to `INSERT` and `UPDATE` on `public.questions` filtered `room=eq.nyc`; merge into local state, re-sort by votes desc. |

Code sketch:
```ts
// src/lib/supabase.ts
import { createClient } from '@supabase/supabase-js'
export const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
)
export const ROOM = 'nyc'
export const EMOJIS = ['🔥','👏','😂','🤯','❤️','🚀']
```
```ts
// sending a reaction (phone)
channel.send({ type: 'broadcast', event: 'react', payload: { emoji, x: 5 + Math.random() * 90 } })
```
```ts
// receiving (screen)
supabase.channel(`room:${ROOM}`)
  .on('broadcast', { event: 'react' }, ({ payload }) => spawnFloater(payload))
  .on('presence', { event: 'sync' }, () => {
    const state = channel.presenceState()
    setCount(Object.values(state).flat().filter((p: any) => p.role === 'phone').length)
  })
  .on('postgres_changes', { event: '*', schema: 'public', table: 'questions', filter: `room=eq.${ROOM}` }, handleQuestionChange)
  .subscribe()
```
```ts
// upvote
await supabase.rpc('upvote', { qid: question.id })
```

## 7. Behaviour rules
- **Throttle** reactions client-side: max ~5 per second per phone (ignore taps beyond that) to stay within Realtime rate limits.
- **Upvote dedupe (MVP):** store voted question ids in `localStorage` (wrap in try/catch); disable the button after voting.
- Floating emoji: absolutely positioned at `left: x%`, starts at bottom, CSS animation rises + fades over ~3s, random size 48–96px, then removed from state. Cap at ~150 on screen at once.
- Phone page must work great on mobile: huge tap targets (2×3 grid), haptic `navigator.vibrate?.(10)` on tap, no zoom-on-input (input font-size ≥16px).
- Screen page: QR code ~260px in a corner with the URL in text under it; big counter "👥 42 in the room"; questions panel on the side.
- QR value = `window.location.origin` (computed client-side so it works on the Vercel URL).
- All Supabase usage in client components (`'use client'`). Clean up channels on unmount (`supabase.removeChannel(channel)`).

## 8. Look & feel
Dark background (#0a0a0a), Supabase green accent (#3ECF8E), bold sans type. Title on screen: **"Crowd Pulse — scan to react"**. Should feel like a stadium jumbotron.

## 9. File plan
```
src/lib/supabase.ts
src/app/page.tsx          // phone UI (client)
src/app/screen/page.tsx   // big screen (client)
src/components/Floater.tsx
src/components/Questions.tsx
src/app/globals.css       // keyframes: floatUp
```

## 10. Build order (time-boxed)
| Min | Task |
|---|---|
| 0–10 | Scaffold, env vars, push to GitHub, import to Vercel, first deploy (blank page live) |
| 10–15 | Run SQL migration via Supabase MCP |
| 15–40 | Broadcast reactions: phone buttons → screen floaters |
| 40–50 | Presence counter |
| 50–65 | Questions + upvotes with Postgres Changes |
| 65–75 | QR code, styling polish, redeploy |
| 75–85 | Submit repo + live URL, share QR with the room |
| 85–90 | Buffer. Do not start new features. |

## 11. Acceptance test
1. Open `/screen` on laptop, scan QR with phone → counter shows 1.
2. Tap 🔥 on phone → 🔥 floats up on the screen within ~0.5s.
3. Submit a question on phone → appears on screen; upvote → it reorders live.
4. Works on the deployed Vercel URL, not just localhost.
