# Crowd Pulse

Live crowd-reaction wall. Phones tap emoji that float across a big screen, a presence counter tracks who's in the room, and the audience can submit and upvote questions.

- `/` — phone
- `/screen` — projector view with a QR code back to this site

```bash
npm install
cp .env.example .env.local
# fill in the Supabase URL and anon key
npm run dev
```

Apply `supabase/migrations/20261210230000_questions.sql` to the Supabase project before questions will save.
