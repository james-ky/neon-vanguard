# Neon Vanguard

Mobile-first neon bullet-heaven space roguelike. One-handed floating stick, auto-fire, mid-run upgrade drafts, hazard modifiers, and multi-phase bosses.

## Play

```bash
npm install
npm run dev
```

Open the local URL on iPhone/iPad Safari or desktop. Drag anywhere to fly. Use the skill button, or Space on keyboard.

## Scripts

- `npm run dev` — local dev server
- `npm test` — simulation, upgrade, synergy, and persistence tests
- `npm run build` — typecheck and production build
- `npm run preview` — serve the production build

Progress, hangar upgrades, and settings persist in `localStorage` under `neon-vanguard-save-v1`.
