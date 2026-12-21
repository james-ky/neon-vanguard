# Neon Vanguard

Mobile-first neon bullet-heaven space roguelike. One-handed floating stick, auto-fire, mid-run upgrade drafts, a tiered sector map, a dedicated skill tree, hazard modifiers, looping synthwave music, and multi-phase bosses.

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

Progress, hangar upgrades, cleared map nodes, music volume, selected track, and settings persist in `localStorage` under `neon-vanguard-save-v1`. Background music lives in `public/audio/` (`neon-sunset-80s-synthwave.mp3`, `void-runner-hyperdrive.mp3`, `starlight-monolith-boss.mp3`) and loads through `import.meta.env.BASE_URL` so GitHub Pages `/neon-vanguard/` deploys stay relative. Auto mode rotates the cruise tracks and switches to Starlight Monolith during boss and late-tier fights unless a track is locked.
