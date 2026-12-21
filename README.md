# Ducky Drop

One tiny duck a day from a bubble-gum machine. Turn the crank, crack the capsule, grow your collection.

- `src/ducks.ts` catalogue and odds (12 categories, basis points, sum to 10000)
- `src/roll.ts` the roll; `src/badges.ts` derived badges; `src/dates.ts` local-midnight day key
- `src/backend.ts` the interface the UI talks to; `src/localBackend.ts` browser-only stand-in
- `src/machine.ts` crank + capsule; `src/views.ts` pond, catalogue, badges; `src/main.ts` wiring

```
npm install
npm run dev     # local test mode: accounts live in this browser
npm test
npm run build
```

Art is emoji placeholders for now. Real sign-in and the server-side roll (Supabase) come next.
