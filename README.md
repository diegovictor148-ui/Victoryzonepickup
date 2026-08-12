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

## How it is built
- `index.html` — the signup page, served as a static file.
- `netlify/functions/` — the API, running as Netlify Functions:
  - `GET /api/game` — spots remaining and the confirmed roster
  - `POST /api/pending` — starts a signup session before payment
  - `POST /api/verify` — checks the Square payment and reserves the spot
  - `POST /api/admin/reset` — clears the game for the next week
- `db/schema.ts` — the database schema (Drizzle ORM).
- `netlify/database/migrations/` — SQL migrations, applied automatically by Netlify on deploy.

## Database
Players are stored in Netlify Database, a managed Postgres database attached to this site.
It is provisioned automatically and needs no connection string or credentials in the code.
Deploy previews get their own isolated copy of the data, so testing never touches the real roster.

To change the schema, edit `db/schema.ts` and generate a migration:

```bash
npm run db:generate -- --name describe_your_change
```

Never edit a migration that has already been deployed — add a new one instead.

## Deployment
1. Deploy to Netlify.
2. Add environment variables in the Netlify site settings:
   - `SQUARE_ACCESS_TOKEN` = your production Square access token
   - `ADMIN_KEY` = any long secret you choose
   - Optional: `SQUARE_VERSION` = Square API version (default is 2026-07-15)
3. Set your existing Square Payment Link to redirect after successful checkout to:
   `https://YOUR-APP-DOMAIN.com/`
4. Test with one real $10 payment. The return URL must include the Square order/payment identifier
   so `/api/verify` can independently retrieve the Square payment and confirm `COMPLETED`.

## Why the redirect matters
With the generic Square link supplied for this app, the website has no secure way to know that a
specific browser actually paid unless Square sends an identifier back to the app. The server then
checks that identifier directly against Square. Do not replace this with an "I paid" button.

## Reset for the next pickup game
Send a POST request to:
`/api/admin/reset`
with header:
`x-admin-key: YOUR_ADMIN_KEY`

That clears confirmed and pending players for a new game.
