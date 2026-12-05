# Pricely

Know what your products cost and what they should sell for. Pricely is a small costing and pricing tool for small business owners: add what you spend, see your cost per unit as you type, and compare three ways to set a price. It works for food, resale, laundry and anything else where you can list your expenses.

**[Open the app](https://pricely-kit.vercel.app)** · **[Landing page](https://pricely-landing.vercel.app)** · installable on your phone (PWA) · works offline · no account, your data stays on your device

<p align="center">
  <img src="docs/screenshots/expenses-1.webp" width="19%" alt="Adding expenses" />
  <img src="docs/screenshots/shared-1.webp" width="19%" alt="Shared expenses" />
  <img src="docs/screenshots/pricing-1.webp" width="19%" alt="Three pricing styles" />
  <img src="docs/screenshots/fees.webp" width="19%" alt="Marketplace fees" />
  <img src="docs/screenshots/sim-1.webp" width="19%" alt="Price simulator" />
</p>

> The app is local-first. Everything is stored in the browser on your device (IndexedDB). There is no server and no sign-up. Use **Settings → Download backup** to keep a copy, because clearing the browser's data also clears Pricely's.

---

## Features

- **Expenses in two groups.** *Direct* (what goes into the product, like ingredients or packaging) and *indirect* (what it costs to run, like rent or electricity). Each group shows its own subtotal.
- **Live cost per unit.** Results update as you type. Incomplete products can be saved, and the app lists what is still to fill in.
- **Flexible expense lines.** Price paid, amount bought and amount used, with unit conversions (kg/g, L/ml, cups/tbsp/tsp), plus an optional waste or spoilage percentage.
- **Shared expenses.** Enter a supply or a monthly bill once and reuse it across products. Change it once and every product updates. Deleting a shared item keeps its last value in each product.
- **Three pricing styles.** Markup, profit margin and fixed profit, shown side by side, with a built-in explanation (a "? How do these work?" pop-up).
- **Where you sell.** Add places with fees (apps and websites take a cut) and the suggested price covers them. Set a minimum price and a rounding rule.
- **Price simulator.** Try "what if my costs go up 10%?" without touching saved data, and see the effect on price and profit.
- **Templates and presets.** Start from Food, Laundry, Buy and resell, or blank. Save any product as your own template.
- **Dashboard.** A look at the open business: items that need attention (losing money, below your lowest price, no price), your items with the thinnest profit first, the latest price and cost changes, your last snapshot, and a quick glance at your other businesses.
- **Backup and restore.** Download everything as a file and restore it later.
- **Multiple businesses.** Keep each business apart, with its own items, places you sell and shared expenses. Switch from the picker at the top.
- **Price history.** Every item keeps a trail of its price and costs, and shared expenses log each price change. Green and red arrows show what went up or down.
- **Scenarios and "Apply to item".** Save a "what if" (like flour up 20%) and run it later on your latest costs, then apply the new price, profit target or costs to the item. Changing a shared expense also lists every item it affects.
- **Snapshots.** Save a named photo of your whole business, then compare it with today.
- **Installable and offline.** Works as a PWA with a service worker, and runs fully offline.

## Screenshots

| Expenses | Shared expenses | Pricing styles | Fees | Simulator |
|---|---|---|---|---|
| <img src="docs/screenshots/expenses-1.webp" width="160" /> | <img src="docs/screenshots/shared-1.webp" width="160" /> | <img src="docs/screenshots/pricing-1.webp" width="160" /> | <img src="docs/screenshots/fees.webp" width="160" /> | <img src="docs/screenshots/sim-1.webp" width="160" /> |
| <img src="docs/screenshots/expenses-2.webp" width="160" /> | <img src="docs/screenshots/shared-2.webp" width="160" /> | <img src="docs/screenshots/pricing-2.webp" width="160" /> | <img src="docs/screenshots/help.webp" width="160" /> | <img src="docs/screenshots/sim-2.webp" width="160" /> |

## How the pricing works

The three styles, for a cost of ₱100 per unit and a fee rate `f` (zero when selling in person):

| Style | Selling price |
|---|---|
| Markup | `(cost + cost × rate + fixed fee) / (1 − f)` |
| Fixed profit | `(cost + amount + fixed fee) / (1 − f)` |
| Profit margin | `(cost + fixed fee) / (1 − f − margin)` |

For example, a 30% margin on ₱100 sells for ₱100 ÷ 0.70 = ₱142.86, because profit is 30% of the *selling price*, not of the cost. A margin plus fee rate of 100% or more has no valid price, and the app says so instead of showing a wrong number.

## Design decisions

- **Money is stored as whole centavos.** Calculations use full precision (`decimal.js`), and only the final selling price is rounded.
- **Store inputs, not results.** Costs and prices are recomputed from what the user typed, so nothing goes stale. The price you actually charge is saved separately from the suggestions.
- **Shared expenses are resolved at calculation time.** A product keeps a link to the shared item and a fallback copy of its last value.
- **The simulator never writes.** Its changes live only in component state.
- **Wording lives in one file** (`src/copy/en.ts`), so it can be reworded or translated in one place.

## Tech stack

| Layer | Tools |
|---|---|
| App | Vite, React, TypeScript, React Router |
| Styling | Tailwind CSS 4, Manrope and IBM Plex Mono (self-hosted) |
| Data | Dexie (IndexedDB), `dexie-react-hooks` |
| Math | decimal.js |
| PWA | vite-plugin-pwa (Workbox) |
| Tests | Vitest, fake-indexeddb |
| Hosting | Vercel |

```
src/
  engine/    pricing and costing math (no UI, no database)
  db/        Dexie schema, queries, backup and restore
  lib/       helpers: shared expenses, simulation, presets, formatting
  pages/     Dashboard, Products, Product editor, Shared, Simulator, Settings
  components/  form steps, expense editor, help pop-ups
  copy/      all user-facing wording
```

## Run it locally

**Requirements:** Node 18 or newer.

```bash
git clone https://github.com/Inosensey/pricely.git
cd pricely
npm install
npm run dev
```

Open the address Vite prints (usually http://localhost:5173). There are no environment variables and no backend to set up.

To try the installable version, build and preview it, because the service worker only runs in a production build:

```bash
npm run build
npm run preview
```

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Start the dev server |
| `npm run build` | Type-check and build for production |
| `npm run preview` | Serve the production build locally |
| `npm test` | Run the tests once |
| `npm run test:watch` | Run the tests in watch mode |

## Deployment

Pushing to `main` deploys on Vercel. `vercel.json` rewrites every path to `index.html` (so deep links work) and sets `no-cache` on `sw.js` so updates reach installed apps. Icons are generated by `tools/make-icons.cjs`.

### Releasing an update

1. Add a new entry at the **top** of `src/changelog.ts` (a new version number, the date, and a few plain-language lines). Its version drives the one-time "What's new" pop-up and the version shown in Settings.
2. Optionally bump `version` in `package.json` to match.
3. Push to `main`. Vercel deploys, and people who have the app open see "A new version is ready" with a **Reload** button. Everyone else gets the new version the next time they open the app.

## Roadmap

- Tagalog / Taglish wording
- "Request a preset" box
- Optional mobile app wrapper (Capacitor), only if there is demand

## License

All rights reserved © 2026 Philip Mathew Dingcong.
