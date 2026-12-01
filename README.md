# Pricely

Local-first PWA for product costing and pricing. Vite + React + TypeScript + Tailwind, Dexie (IndexedDB), decimal.js, Vitest.

## Run it

```bash
npm install
npm run dev        # dev server
npm test           # engine tests
npm run build      # type-check + production build (generates the service worker)
```

## Where things are

```text
src/engine/        Pure TypeScript. No React, no Dexie, no browser APIs.
  money.ts         Centavos (whole numbers), decimal math (toDecimal), rounding, formatting
  units.ts         g/kg, ml/l, tsp/tbsp/cup, pc, plus cup <-> gram via grams-per-cup
  types.ts         CostLine, PricingStrategy, Channel (fees), RoundingRule, results
  costing.ts       computeCost(): one function for production, procurement, laundry...
  pricing.ts       suggestPrice() (cost -> price) and evaluatePrice() (price -> profit)
  simulate.ts      simulate(): "what if costs change?" without touching saved data
src/db/            Dexie (IndexedDB): products, templates, channels, settings, backup
src/lib/           presets, productProblems (the "Incomplete" check), startProduct, autosave helper
src/hooks/         useAutosave
src/components/    Layout, step indicator, form fields, LineEditor, steps/ (Details, Costs, Pricing)
src/pages/         Dashboard, Products, NewProduct, ProductEditor, Simulator (placeholder), Settings
```

Tests live next to the code in `__tests__/` folders and act as the spec. `npm test` runs all of them.

## Rules the engine follows

1. Money is stored as whole centavos. Typed pesos are converted at the input boundary.
2. Full precision internally. Round only the final selling price, then recompute profit and margin from it.
3. Store inputs, never results you can recompute.
4. The simulator works on copies and never mutates saved cost lines.

## TODO before launch

- Add 192x192 and 512x512 PNG icons to `public/` and list them in `vite.config.ts` (manifest `icons`).
