# Victory Zone Pickup Game App

Configured for:
- Victory Zone
- Pickup Game
- 9:30 PM
- $10 per player
- Minimum 8 players
- Maximum 12 players
- Square payment link: https://square.link/u/DXNWRRLT

## Important: payment-only reservation
The app intentionally does NOT reserve when the player clicks the payment button.
It reserves only after the server verifies a Square payment with status `COMPLETED`
and exactly `$10.00 USD`.

## How it runs
This app runs on Netlify:

- `public/` — the static signup page, served as the site.
- `netlify/functions/` — the API, as Netlify Functions:
  - `GET /api/game` — spot count and confirmed roster
  - `POST /api/pending` — starts a signup (reserves nothing)
  - `POST /api/verify` — checks a payment with Square and reserves on success
  - `POST /api/admin/reset` — clears the game for the next week
- `db/schema.ts` — the Netlify Database (Postgres) schema. Migrations live in
  `netlify/database/migrations/` and Netlify applies them automatically on deploy.

## Required environment variables
Set these in **Site configuration → Environment variables**:

- `SQUARE_ACCESS_TOKEN` — your production Square access token. **Until this is set,
  payment verification returns "Payment verification is not configured yet" and no
  spot can be reserved.**
- `ADMIN_KEY` — any long secret you choose, used by the reset endpoint.
- `SQUARE_VERSION` — optional, Square API version (default `2026-07-15`).

The database needs no connection string; Netlify wires it up automatically.

## Square redirect
Set your Square Payment Link to redirect after successful checkout to your site root:
`https://YOUR-SITE.netlify.app/`

Test with one real $10 payment. The return URL must include the Square order/payment
identifier so `/api/verify` can independently retrieve the payment and confirm `COMPLETED`.

## Why the redirect matters
With the generic Square link supplied for this app, the website has no secure way to know that a
specific browser actually paid unless Square sends an identifier back to the app. The server then
checks that identifier directly against Square. Do not replace this with an "I paid" button.

## Changing the schema
Edit `db/schema.ts`, then generate a migration — never hand-write SQL and never apply
migrations yourself:

```bash
npx drizzle-kit generate --name describe_the_change
```

## Reset for the next pickup game
Send a POST request to `/api/admin/reset` with header `x-admin-key: YOUR_ADMIN_KEY`.
That clears confirmed and pending players for a new game.
