# Crowd Pulse

A live crowd-reaction wall. Put a QR code on the projector, and the room joins from their phones: emoji float across the screen, a hype meter tracks the energy, and questions rise to the top by votes.

Live room: [crowdpulse.dev](https://www.crowdpulse.dev) · Big screen: [crowdpulse.dev/screen](https://www.crowdpulse.dev/screen)

No app install and no account form. The audience scans, taps, and the screen updates while they are still holding their phones.

## For the room

The big screen is the jumbotron. It shows the QR code, how many phones are connected, the hype bar, a running total for each emoji, and the top questions.

The phone page is the remote. Six large buttons — 🔥 👏 😂 🤯 ❤️ 🚀 — give an instant burst on the phone and send the same emoji flying up the projector. Under the buttons, anyone can ask a question of up to 200 characters and upvote the ones they want answered. The list re-sorts itself, highest votes first.

That split is the product:

- **Join in one scan.** The QR code points at whatever site is on the screen, so the same build works for a rehearsal and for the live URL.
- **React without taking the mic.** Emoji are the fast channel. A laugh, a clap, or a “go on” shows up in the room without interrupting the speaker.
- **See the energy, then the record.** The hype bar fills from reactions in the last 10 seconds (full at 10). The numbers under it are the totals for the whole session, so a quiet minute does not wipe the score.
- **Let the room pick the next question.** Submissions and upvotes stay on screen, so the host can take the question people actually want.
- **Count the people who joined.** The headcount is phones in the room. The projector does not count itself.
- **Stay fair when it is busy.** Each phone is limited to about five taps a second, so one person cannot flood the wall. Upvotes go through the database. With anonymous sign-in turned on, each phone gets its own id and a second upvote on the same question does not count.

It fits a conference talk, a meetup, a class, an all-hands, or any room where the interesting part is what the audience does back.

## How it works

One Next.js app, hosted on Vercel. The browser talks to Supabase directly. There is no separate API server. Phones and the projector join one Realtime channel, `room:nyc`, and that channel carries three different features.

| What the room sees | Supabase feature | What actually happens |
| --- | --- | --- |
| Emoji flying up the screen | Realtime Broadcast | A tap sends `{ emoji, x }` to everyone subscribed. The animation is ephemeral and is not stored. |
| Hype bar | Computed on the screen | The projector timestamps each broadcast and scores the last 10 seconds. |
| Emoji totals | Postgres + Realtime | The same tap calls `react`, which only accepts the six emoji and increments `reaction_totals`. Late joiners still see the real numbers. |
| People in the room | Realtime Presence | Phones track `{ role: "phone" }` after they subscribe. The screen counts those entries and does not track itself. |
| Questions and votes | Postgres Changes | Inserts and vote updates on `questions` stream to every client, filtered to this room. |

Row Level Security keeps the writes narrow. Anyone can read questions and totals. Anyone can add a question only when it starts at zero votes. Clients cannot edit the vote count or the emoji totals themselves. `upvote` and `react` are `security definer` functions, so the increment happens inside Postgres.

Votes are meant to be one per phone per question. `question_votes` stores a single row for each question and user. Anonymous sign-in gives the phone that user id with no password and no email. Turn it on in the Supabase dashboard under **Authentication → Sign In / Providers → Anonymous** before relying on that dedupe in a live room.

## Run it locally

```bash
npm install
cp .env.example .env.local
```

Set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` in `.env.local`, then apply the SQL files in `supabase/migrations/` in order. Start the app with:

```bash
npm run dev
```

Open `/` on a phone and `/screen` on the display. Both pages use the same Supabase project, so a local screen and a deployed phone can share a room if they point at the same database.
