## Why

Someone who opens the app without an account sees only a sign-in box. Nothing says what the app is for or what it can do.

## What Changes

- **Home page.** `LandingPage` replaces `LoginPage` for anyone who is not signed in: a headline, sign-in, a search visitors can try, the five views, what a group can keep, and a closing section. Thai and English, light and dark.
- **The real app as the example.** The search and views on the page are the app's own components running on a built-in sample tree of invented people (`components/landing/sampleTree.ts`), read-only and without API calls, so the page cannot drift from the product.
- **No wait for visitors.** The home page shows at once. Only a browser that was signed in last time (a `hadSession` flag in `localStorage`) sees the loading screen while the session check runs.
- **Motion.** The search and views play through once by themselves (`usePlayback`) and stop when used; the rest is CSS in one `prefers-reduced-motion: no-preference` block. No new dependency.
- Sign-in text is now translated, and a failed Google redirect shows its error.

## Impact

- Web only. `ViewSwitcher` moves out of `App.tsx` so both pages use it, `MapView` gains `embedCountry`, and `TreeContext` is exported.
- No API, database or auth-flow change.
