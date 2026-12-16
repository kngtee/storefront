# Storefront

A shop on the street, put online. Each tenant (a shop) gets:

- **A storefront** at `/{shop}` drawn as a real shopfront: striped awning in the shop's colour, painted signboard, address plaque, an Open/Closed sign that follows the shop's hours, a window of featured products, a door, then shelves inside, one per aisle.
- **A share link for every approved product** at `/{shop}/p/{product}`, with its own link-preview image (`opengraph-image.tsx`) so it looks right on WhatsApp, X, Facebook and Telegram. Links carry `?s=whatsapp` and so on, so the owner can see where visits came from.
- **A back office** at `/manage/{shop}`: Today, Sales, Products (with approval), Stock, Money in and out, Customers, Discounts, Suppliers, Deliveries, Workers and Shop settings.

Stack: Next.js 16 (App Router, server actions), TypeScript, Postgres with Drizzle ORM, Better Auth (email and password). No UI kit; plain CSS with design tokens.

## Run it

```bash
npm install
cp .env.example .env.local          # fill in DATABASE_URL and BETTER_AUTH_SECRET
set -a; . ./.env.local; set +a      # drizzle-kit reads the env from your shell
npm run db:generate                 # only after you change src/db/schema.ts
npm run db:migrate
npm run db:seed                     # optional: a sample shop, Kemi’s Corner
npm run dev
```

With the seed loaded:

- Shop: http://localhost:3000/kemis-corner
- Owner: `kemi@example.com` / `storefront-demo`
- Stock keeper (whose products need approval): `tunde@example.com` / `storefront-demo`
- Cashier `blessing@example.com` and rider `musa@example.com` use the same password.

## Deploy on your own server (PM2 + NGINX)

```bash
npm ci && npm run build
pm2 start npm --name storefront -- start      # listens on :3000
```

Point NGINX at `127.0.0.1:3000`, and set `client_max_body_size 6m;` so product photos (up to 5 MB) get through. Set `NEXT_PUBLIC_APP_URL` and `BETTER_AUTH_URL` to the public `https://` address *before* `npm run build`; share links and previews are built from it. Photos are saved to `UPLOAD_DIR` on disk; keep that folder outside the release directory so deploys don't wipe it.

## How it hangs together

```
src/db/schema.ts            every table; money is whole kobo (integers), never floats
src/lib/permissions.ts      the 13 permissions and the starter roles
src/server/membership.ts    getMembership() / requirePermission(): every dashboard page and action goes through these,
                            so a worker can only touch their own shop, and only what their role allows
src/server/orders.ts        placeOrder(): prices a basket (product discounts, codes, basket discounts, delivery),
                            takes stock off the shelf, opens a delivery, books the sale in the money book when paid
src/server/actions/*        server actions, one file per area
src/app/[shop]/*            the public storefront, product pages, checkout
src/app/manage/[shop]/*     the back office
```

**Roles and approval.** A new shop gets Owner, Manager, Cashier, Stock keeper and Rider. The owner can tick any permission for any role on the Workers page, or add roles. A product added by someone *with* "Approve products" goes on the shelves at once; anyone else's waits for approval. If someone without approval rights edits a product that is already on the shelves, it goes back for review. Approved products keep their link even if renamed, so links already posted don't break.

**Money.** The money book (`ledger`) is the single record of naira in and out. Paid sales write to it automatically, cancellations write a refund, stock deliveries can write an expense (paid, or owed with a due date). Profit is money in minus money out, for paid entries only. Days and months are counted in Lagos time (UTC+1, no daylight saving).

**Stock.** Every change is a row in `stock_movements` with who did it and why, and the product's count is updated in the same transaction under a row lock, so two cashiers can't sell the last item twice.

**Inviting workers.** The owner makes an invite link on the Workers page and sends it (WhatsApp works). The worker opens it, creates an account and joins. There's no email sending yet.

## Not built yet

- **Online payment.** Online orders are placed as "Waiting for payment"; staff mark them paid, or the rider marks them "Delivered and paid". Paystack fits in `placeOnlineOrder` (create the transaction, redirect) plus a webhook route that calls the same code as `moveOrder(... "paid")`.
- **Photo storage for more than one server.** Swap `saveImage` / `readImage` in `src/server/storage.ts` for S3 or Cloudflare R2.
- **Rate limiting** on checkout and sign-up, and email verification.
- **Editing or deleting** customers, suppliers and expenses after they're saved (the actions accept an id; the screens don't offer it yet).
- **Automated tests.** It was checked by hand and with a browser script: storefront on a 390px phone and at 1440px, adding to basket, checkout, a stock keeper's product waiting for approval, the owner approving it, every back-office page, and a delivery from rider to "delivered and paid".

## Design notes (Unvibe)

**Quality line:** it should feel like walking up to a real shop on your street, and work one-handed on a cheap Android phone on a slow connection.

**Fonts, self-hosted** (`public/fonts`, `font-display: swap`, display face preloaded):
- *Danfo* for shop signs only. It is drawn from the hand-painted lettering on Lagos danfo buses, which is the same signwriting tradition as the shop signs it stands in for.
- *IBM Plex Sans* for everything else: clear at small sizes on low-end screens, and it has tabular figures so prices and stock counts line up.

**Colour tokens** (all in `src/app/globals.css`, ratios calculated):

| Token | Value | Against | Ratio |
|---|---|---|---|
| `--text` | #14202B | `--bg` #F3F5F8 / `--surface` #FFF | 15.1 / 16.5 |
| `--text-muted` | #4A5866 | `--bg` / `--surface` | 6.7 / 7.3 |
| `--accent` | #0E5A63 | white text on it | 7.9 |
| `--danger` | #A8231B | `--surface` / price tag #DDE8E6 | 7.2 / 5.7 |
| `--success` | #1A6B3A | `--surface` | 6.6 |
| `--line-strong` (input borders) | #7D8A98 | `--surface` / `--bg` | 3.5 / 3.2 |
| `--focus` | #1D4ED8 | `--surface` | 6.7 |
| focus on the dark wall | #8FB0FF | `--wall` #1A2530 | 7.3 |
| crossed-out price in previews | #FF9B94 | `--wall` | 7.7 |
| Awning colours a shop can pick | teal, ink blue, bottle green, plum, slate | white text on each | 7.9 to 10.5 |

The shop's awning colour also becomes that shop's accent, so "Check out" and "Add to basket" wear the shop's colour.

**The one highlight idea:** the shopkeeper's crossed-out price. A discounted product shows the old price struck through in red next to the new one, on the shelves, the product page and the link preview.

**Left out on purpose:** gradients (the awning stripes are flat SVG shapes), eyebrow labels, middot pill rows, thick side borders on cards, decorative numbering, lines between sections (the only rules are in tables, and the shelf planks, which carry the shop idea), bouncing or looping animation (one 280ms rise for the basket bar, removed under reduced motion), and hype copy.
