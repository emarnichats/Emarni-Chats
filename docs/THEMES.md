# Theme System

Four complete themes are available to both the app and the admin dashboard. Weather Adaptive is one selectable theme — it no longer forcibly overrides the others.

## Themes

1. **Weather Adaptive (`weather`)** — preserved EMARNI atmosphere: weather conditions, time-of-day glow and location data; applied only when this theme is selected.
2. **White & Red (`whitered`)** — light surfaces, red primary actions, soft gray cards, high readability.
3. **Black & Red (`blackred`)** — default admin theme; deep dark surfaces and red accents.
4. **Slate & Crimson (`crimson`)** — graphite/slate surfaces with crimson highlights, balanced contrast.

## Persistence

- Device preference: local preference keys (app: `emarni-prefs-v3`; dashboard: `em-admin-theme`, plus `em-admin-section`, `em-admin-sidebar`). Only non-sensitive UI state is stored locally; never passwords or tokens.
- Server policy: `adminThemes` stores `enabled` flags per theme and the platform `default`; admins toggle availability in Theme Management.
- Theme switches instantly without a page reload; refresh restores the selection.
- Rules: `adminThemes` reads for admins and writes for the authorized admin only.

## Mapping notes

- Legacy v2 preference values migrate automatically: `dark` → `blackred`, `light` → `whitered`, `auto` → `weather`.
- CSS variables are scoped per theme (`html[data-atheme="..."]`); dialogs, tables, badges, inputs, charts and toasts inherit the same tokens to avoid conflicting overrides.
- Contrast and focus states are kept usable in both light and dark themes; reduced-motion users keep transitions minimized through the existing preference.
