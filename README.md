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

## Fast deployment
1. Deploy this folder to a Node.js host such as Render or Railway.
2. Add environment variables:
   - `SQUARE_ACCESS_TOKEN` = your production Square access token
   - `ADMIN_KEY` = any long secret you choose
   - Optional: `DB_PATH` = path to persistent SQLite storage
   - Optional: `SQUARE_VERSION` = Square API version (default is 2026-07-15)
3. Make sure the database file is stored on persistent storage/volume on your host.
4. Set your existing Square Payment Link to redirect after successful checkout to:
   `https://YOUR-APP-DOMAIN.com/`
5. Test with one real $10 payment. The return URL must include the Square order/payment identifier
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
