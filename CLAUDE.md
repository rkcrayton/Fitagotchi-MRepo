# Fitagotchi

A fitness app where you keep a virtual pet alive by working out. Logging
workouts restores the pet's health and earns XP; neglecting them lets it
decay. Expo / React Native, iOS-first.

## Layout

```
Fitagotchi_whole/
├── fitagotchi/          # the Expo app (this is where nearly all work happens)
└── FItagachi backend/   # FastAPI + Postgres service — NOT wired to the app yet
```

Note there is a separate, near-empty `WebstormProjects/Fitagotchi whole/`
(space, not underscore) that is not this project. Work in `Fitagotchi_whole`.

**This is a single repo — not submodules.** `Fitagotchi_whole` is one git
repository containing both directories as ordinary trees, with
`git@github.com:rkcrayton/Fitagotchi-MRepo.git` as `origin`.

> Historical note, in case something reintroduces it: `fitagotchi` and
> `FItagachi backend` were originally recorded as gitlinks (mode `160000`,
> i.e. submodules) pointing at commits that existed in no repository, with
> no `.gitmodules` and no `.git` inside either directory. Git treated both
> as submodule boundaries and ignored their contents, so none of the app
> source was version-controlled at all and `git status` inside
> `fitagotchi/` reported nothing however much changed. If you ever see
> `git ls-files -s` report mode `160000` for either path again, that
> breakage is back.

`node_modules`, `/ios` and `/android` are excluded by the per-directory
`.gitignore` files, so a clone needs `npm install` and `npx expo prebuild`
(plus the Podfile patch below) before it will build.

## App architecture

Expo SDK 54, expo-router (typed routes), Zustand + AsyncStorage persistence,
Reanimated 4, react-native-svg.

**Design system — `constants/theme.ts` is the single source of truth.**
Colors, spacing, radii, type ramp, shadows and motion presets all live there,
with full light and dark palettes. Screens should never hardcode a hex; if a
color is missing, add a token. `components/useTheme.ts` is the only way to
read them. Shared primitives are in `components/ui/index.tsx` (Card, Button,
Chip, ProgressBar, StatTile, Badge, Screen, Txt).

**Pets are drawn in code, not assets.** `components/pet/`:

- `PetAvatar.tsx` — the one component that renders every pet anywhere.
- `geometry.ts` — per-stage proportions in a shared 200×200 viewBox. Growth
  (egg → baby → teen → adult) is expressed purely as proportion.
- `parts/` — pure SVG fragments (body, head, eyes, tail/wings, accessories,
  egg, particle effects). They return bare SVG elements so the renderer
  decides which share a layer.
- `usePetAnimation.ts` — all motion. The pet is a stack of absolutely
  positioned SVG layers sharing one viewBox, each wrapped in an
  `Animated.View`, so every animation is a plain UI-thread transform. No
  animated SVG attributes. One `energy` number per mood scales every speed
  and amplitude at once — tune the feel there.

Species (`constants/species.ts`) and accessories (`constants/accessories.ts`)
are pure data. Adding a sixth pet means adding a registry entry, not new
drawing code.

**Derived state is never stored.** Mood comes from health, stage from XP,
activity from the clock plus transient overrides — all computed at render
time via `hooks/usePet.ts`. Don't add stored copies of these; they drift.

`/petlab` is a dev-only route (gated on `__DEV__`) rendering every
species × stage × mood × accessory on one page. Use it when changing pet art.

## Running it

`npx expo run:ios` **does not work on this machine.** Xcode 27 replaced
`Simulator.app` with `DeviceHub.app` and Expo still looks for the old path,
failing with "Can't determine id of Simulator app". Build and run manually:

```bash
cd fitagotchi
npx expo start --port 8081          # leave running
cd ios
xcodebuild -workspace fitagotchi.xcworkspace -scheme fitagotchi \
  -configuration Debug -sdk iphonesimulator \
  -destination 'id=<simulator-udid>' -derivedDataPath ./build-cc build
xcrun simctl install <udid> ./build-cc/Build/Products/Debug-iphonesimulator/fitagotchi.app
xcrun simctl launch <udid> com.anonymous.fitagotchi
xcrun simctl io <udid> screenshot out.png
```

Claude Code's iOS Simulator tooling can build, launch, screenshot, read the
accessibility tree and send taps and typing, so the whole app — not just the
login screen — can be driven and verified without a human. (An earlier note
here said input was impossible; that is no longer true.)
`xcrun simctl ui <udid> appearance dark` still works for theme checks.

**Testing time-dependent behaviour.** There is no way to move the simulator's
clock, so to test decay, streaks or cooldowns, edit the app's persisted state
directly and relaunch. AsyncStorage lives at:

```bash
xcrun simctl get_app_container <udid> com.anonymous.fitagotchi data
# .../Library/Application Support/com.anonymous.fitagotchi/RCTAsyncLocalStorage_V1/
```

`manifest.json` holds each store's JSON inline; values over a size threshold
spill into a sibling file named by hash (`workout-storage` usually does).
Terminate the app before editing, or it will overwrite your changes on exit.

**`ios/Podfile` has a local-only patch.** A `post_install` hook raises every
pod target to the app's deployment target (15.1); without it the build fails
because `react-native-svg`'s `RNSVGFilters` declares iOS 12.4 and
`RNCAsyncStorage_resources` declares 13.4, both below Xcode 27's floor of 15.0.
`/ios` and `/android` are gitignored, so **this patch is not in version control
and will vanish on a fresh clone or `expo prebuild --clean`.** Moving it into
an Expo config plugin is on the list below.

## Launch readiness

Current state: the UI and pet system are done and verified. Everything below
is what stands between this and the App Store, roughly in priority order.

### Blockers

1. ~~**Health sync fabricates data.**~~ **Fixed.** The mock service that
   generated random workouts is gone; `getHealthService()` now falls back to
   `UnavailableHealthService`, which returns nothing and reports
   `isAvailable: false`. `HealthSync` renders `null` in that case, so the Log
   tab shows no Connect button at all rather than one that invents sessions.
   **Still to do:** `npx expo install react-native-health`, prebuild, and the
   entitlements in item 6 — then the card reappears on its own, because the
   UI is driven by `isAvailable` rather than a flag. Do not reintroduce
   generated sample data in that layer; seed the workout store instead.
2. ~~**Health decay applies repeatedly.**~~ **Fixed.** `checkHealthDecay` now
   keeps an anchor, `lastDecayAt`, marking the point everything up to which
   has already been charged, and advances it in whole days as it charges. It
   is idempotent, so it is safe to call on every mount — and it now also runs
   on `AppState` "active", so returning to a session left open for days
   applies the decay instead of showing stale health. A pet that has never
   worked out decays from `createdAt`, so doing nothing is not free.
3. **Plaintext password in AsyncStorage.** `loginStore`'s `partialize`
   persists `password` into unencrypted storage, and nothing reads it back.
   Drop it; when real auth lands, put the token in `expo-secure-store`.
4. **Placeholder bundle ID** — `com.anonymous.fitagotchi` on both platforms.
   Changing it after launch means a new listing, so decide early.
5. **Stock Expo icon and splash.** `assets/images/*` are untouched template
   files and splash `backgroundColor` is `#ffffff` against the cream app, so
   it flashes white on every launch.
6. **HealthKit entitlements**, if that feature stays: `NSHealthShareUsage-
   Description`, the HealthKit entitlement in `app.json`, a privacy policy URL
   and App Privacy disclosures. Missing = crash on first access and rejection.

### Launch-critical

7. **The backend is disconnected.** It has `/register`, `/login`,
   `/auth/google`, `/refresh`, `/me` and User/Exercise/Workout tables, but the
   app makes zero network calls — `axios` is installed and never imported.
   Everything is device-local: delete the app and the pet is gone. **The open
   decision is whether v1 is local-only or connected**; it determines most of
   the remaining work. Note the backend has no workout endpoints yet, only
   auth, so "sync workouts" is more work than it looks.
8. **No sign-up UI.** Login is the only auth screen; `/register` exists
   server-side with no way to reach it, so new users cannot create an account.
9. **Nothing brings users back.** Decay only happens when the app is opened
   and `expo-notifications` is not installed. A Tamagotchi runs on guilt — no
   push means no retention loop. Highest-leverage product gap.
10. **No `eas.json`**, so no build or submit pipeline. Needs an Apple
    Developer account and an App Store Connect record.
11. **Move the Podfile patch into a config plugin** (see Running it above).

### Before launch

- No crash reporting beyond expo-router's `ErrorBoundary`. Add Sentry.
- Essentially no tests — one stock `StyledText-test.js`. The valuable logic is
  pure and easy to cover: `calculateHealthGain`, `xpForWorkout`, `stageForXp`,
  `calculateStreak`, `evaluateUnlocks`, and the petStore v1→v2 migration
  (that one silently eats existing pets if it regresses).
- Dependency drift — Metro flags expo 54.0.32 vs 54.0.37 and five others.
  Run `npx expo install --check`.
- No in-app account deletion. Apple requires it if you offer account creation;
  the backend already has `DELETE /me`.
- Workouts can't be edited or deleted — a mis-logged session permanently
  corrupts XP and evolution stage.
- Accessibility: controls have roles and labels, but every `fontSize` is
  fixed, so Dynamic Type does nothing.

## Conventions

- Auth is currently local-only. `handleLogin` in `app/(auth)/login.tsx` is the
  single function to replace when wiring the real endpoint.
- Transient pet state (celebrating, eating) is deliberately not persisted — a
  pet mid-celebration when you close the app shouldn't still be celebrating
  three days later.
- Persisted stores go through `store/persistStorage.ts`, which swaps in an
  in-memory backend during Expo's Node-side web render. AsyncStorage touches
  `window` and throws there, which previously blanked the whole web app.
