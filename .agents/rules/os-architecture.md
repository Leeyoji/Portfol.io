---
description: Architecture, design-token, accessibility and content rules for the portfol.io desktop-OS portfolio (windows, shells, theming, wallpaper)
trigger: always_on
---

# portfol.io: architecture and design rules

This file describes the code as it is. If you change a fact below, update this file in the same change.

## 1. Architecture

- **Two shells, one set of apps.** `src/components/os/Shell.tsx` renders `MobileShell` at `max-width: 767px`, otherwise `Desktop` + `Taskbar`. Every app in `src/components/apps/` must work both inside a resizable window and full-screen on a phone.
- **Adding an app** means touching five places: `AppId` in `src/types/os.ts`; `DEFAULT_WINDOWS` in `src/store/useOSStore.ts`; `APP_METADATA` in `common/AppIcon.tsx`; `<WindowFrame>` in `os/Desktop.tsx`; `APPS` in `os/StartMenu.tsx` (feeds the desktop menu, launcher, bar and mobile menu) plus `APP_CONTENT` in `os/MobileShell.tsx`.
- **State.** Window, session, toast, theme and wallpaper state lives only in `useOSStore`; per-app UI state (query, selected tab) stays local. Only `wallpaperId`, `theme`, `accentId`, `ambientMotion`, `soundEnabled` and `soundVolume` persist (`partialize`); `playSound(name, volume)` takes the master volume from the store. Night light and brightness are local to the shell (`Taskbar` / `MobileShell`) and reset on reload. Windows always start closed; `placeWindow` puts a new one beside the desktop menu and `refitWindows` keeps all of them on screen.
- **Windows.** Pointer-down on a window calls `focusApp(id)` to raise it. Minimized windows stay mounted (hidden) so app state survives; closed windows unmount.
- **Layout constants.** The status bar is `TASKBAR_HEIGHT` (32px, `src/lib/layout.ts`). Flyouts and toasts sit at `bottom-10`, just above it.
- **One eye.** `LiveWallpaper` is mounted once, in `os/Shell.tsx`. It holds the pixel eye (`DitheredEye`) and plays the entrance. `sessionPhase` starts at `intro` on every page load, then `desktop`; `locked` is only reached with Lock. Pickers use `WallpaperThumb`.
- **Pictures and music are found by file name, not configured.** `lib/readMedia.ts` (server only, called from `app/page.tsx`) reads `public/pictures` (`profile.*`, `projects/<project id>.*` then `-2`, `-3`…, `gallery/*`) and `public/music` (`Artist - Title.mp3`, cover beside it with the same name). Components use `usePictures()` / `useWallpapers()` and draw with `Frame`, which shows the expected path in development and nothing to visitors when a file is missing. The live site picks up new files on the next build.
- **Where pictures appear.** About and Contact (portrait), Projects, Files (project thumbnails), album covers, and the gallery only as dithered wallpapers in Settings (`DitheredPicture`). The owner removed the Pictures app and the portrait on the home screen; don't bring either back.
- **Music** is one audio element in `store/usePlayer.ts`, so it survives closing windows. It never starts by itself and follows the master volume. The bar shows play/pause and the song only when there are songs.
- **Projects is a three.js world you walk through**: the inside of the eye. Black ink mirrors the sky, the Kamui iris hangs ahead, veins cover the wall behind, and the projects stand along a spiral of stepping stones that grows outward as projects are added. (An earlier version with blocks in a line was replaced at the owner's request: they want to stroll, not scroll.)
  - `components/projects/eyeScene.ts` is plain three.js with no React (layout, walking, collisions, camera); `walker.ts` is the little pixel person you walk as; `eyeShaders.ts` holds the eyeball, the ink and the dither pass; `EyeWorld.tsx` turns keys, mouse and touch into calls on the scene; `ProjectsApp` holds the state and every button.
  - The camera follows behind the character and comes round to the front of a project when they stop at it. WASD or arrows, Shift to run, drag to look, click the ground or a block to walk there, wheel for a push, a thumb stick on touch. Search, Previous and Next walk them to the project; the project in front of them becomes the current one. Every project stays reachable by the buttons alone.
  - Projects that don't match a search sink into the ink; nobody else moves. The world is drawn small and dithered, then the block faces sharp on top. A face shows the project's first picture, or its title. The walker uses greys that land exactly on a tone, so it stays clean.
  - **It opens filling the screen** (`openApp` maximizes it), with the controls floating on top. A button hides the browser too.
  - **Travelling there and back is Kamui**, one unbroken movement (`lib/kamui.ts` has the times, `warp` in the store runs it): the desk winds into the pupil, the window covers it while both are black, the world unwinds from the same spot, then the character does. Closing plays it backwards. `windUp` in `DitheredEye` and `ditherFragment` follow the same rule, so change them together. On the way in, only cheap work: the desk winds up a snapshot, and shaders are built in the background.
  - Load it only through `import()`; `preloadWorld` does that and warms the shaders 1.8s after the desktop appears (not with data saving on, not on phones). It stops drawing when nobody can see it, draws only on movement under reduced motion (no travel, walks become jumps), and `dispose()` must free everything it creates. The List button shows the same projects without 3D, and is the fallback when WebGL is missing.
- **z-index ladder.** Windows `zIndex * 2`, snap preview just under the top window, status bar 9000, flyouts 9500, toasts 9600, boot/lock 9800, context menu 9999, display-tint overlays 10000. Do not invent new tiers.
- **Dead code.** `os/TopBar.tsx`, `os/Dock.tsx`, `wallpaper/AnimeEye.tsx` and `wallpaper/SmokeCanvas.tsx` are unused leftovers from earlier designs. Do not import them or copy patterns from them.

## 2. Visual language

The look is a hand-configured Linux window manager: flat, square, quiet. The one bold element is the **pixel eye, which is the owner's brand**. The owner's pictures are the second voice; everything else stays plain.

- **The eye** (`DitheredEye`) is drawn on canvas in flat colors with ordered dithering; `cellFor(width)` sets the pixel size. Its iris is the Kamui pattern from the owner's reference: flat red, three blades to the rim, a sickle from each to the next, an open red core. Keep those proportions (`onMark`); red is the default accent. It follows the pointer, blinks now and then, sleeps on the lock screen, and its marks turn while music plays. `BrandMark` and `app/icon.svg` are the same eye on a 12x8 grid. The owner turned down a smooth cel-shaded version; keep it pixels. The draw loop runs per pixel: no `Math.hypot`, no allocation.
- **The entrance** plays on every page load (about 3.8s, menu usable at 2.4s, in `LiveWallpaper`) and is **one movement**: the eye opens close up, three commas spin to a blur and coast down as the Kamui pattern, and as they slow the view glides back until the eye is in its place. One spin, one direction, one glide; each value gets a single animation. The owner found the earlier version (stop, swallow, slide aside, unwind backwards, spin again) messy, so don't add stops, reversals or a second act. It starts once frames are steady, so loading can't skip the opening. All of it is `EyeMotion` values. Any key or tap skips to the glide; reduced motion goes straight to the desktop. Ink splashes (`wallpaper/ink.ts`) land in front of everything but the iris: only a spray off the fast spin during the entrance. After the entrance, ink answers the visitor: a click or the pointer's trail on the bare desk, and windows opening or closing.
- **Home moves, but stays plain.** Thin smoke drifts round the eye (`hazeAt`), it blinks and sometimes spins, a hovered menu word turns the marks one notch, and text settles out of pixel dust (`PixelText`, which keeps the real words in the page). Windows (except Projects, see above) fly out of the eye and spiral back into it: `WindowFrame` turns around the `EYE` point in `lib/layout.ts`, whose `x` also places the eye (`y` is the middle of the iris; adjust it if the eye moves up or down in `DitheredEye`). The owner asked for this because home felt bland; add life through the eye and ink, not through more objects.
- **Contact is a plain page** (`MessagesApp`): the email address, Send and Copy, then the profiles. It replaced a pretend chat that could not deliver messages; don't add a form unless something real receives it.
- **Home stays nearly empty.** The eye, the name and role, and the four `HOME_APPS` as plain words. No portrait: next to the eye it looked misplaced. No icons, thumbnails or extra links there: the owner found that too busy. Pictures live inside About, Contact and Projects, in their real colors in a square, one-line `Frame`.
- **Light mode** is black ink on a near-white desk with a bright iris (`--iris-l`). Never mid-grey or grey-green surfaces; the owner rejected those.

- **Never bring back:** blur or translucency, drop shadows, glows, gradients, gradient icon tiles, pill shapes, or a dock of app icons. The owner rejected all of these.
- **Depth** comes from three opaque tones (`--desk`, window `--mica`, control `--control`) and one line color. Not from shadow.
- **The accent is a signal.** It marks the focused window (2px border and its name in the bar), the primary action, the hovered or focused row in shell menus (inverse video), and the iris. Selection inside an app uses `bg-control-stroke`, not the accent.
- **Tokens only.** Colors come from `globals.css` through the theme utilities. No Tailwind palette colors and no hex in components, except the terminal scheme and the printed resume. New colors need a value for both themes. The eye reads `--eye-ink`, `--iris-l` and the accents as 6-digit hex, so keep those in that form.
- **Both themes, seven accents.** Check changes in dark and light. The `.acrylic`, `.mica-*` and `.fluent-*` class names are legacy; they are flat surfaces now.
- **Type.** Red Hat Mono (`font-mono`, `font-display`) for the shell and headings; Red Hat Text (`font-sans`) for reading. Body is 14px, content text never below 12px. `fg-3` is for hints only.
- **Icons.** Plain Lucide line glyphs in `currentColor`, only where they help. The bar and launcher are text, and so are the home menus.
- **Motion** answers an action and is short (80-200ms), except windows (up to 0.45s) and moving through the Projects world. What moves by itself (smoke, blinks, the pointer's trail) follows `ambientMotion`, the "Background motion" switch in Settings, and is off under reduced motion.
- Before changing visual design, run the `frontend-design` skill.

## 3. Shell conventions

- **Window chrome.** 30px title bar with a text title; Minimize, Maximize/Restore and Close top-right. Close hover uses `bg-close`.
- **Opening things.** Anything that opens content works with a single click or tap and with Enter or Space.
- **Status bar.** Launcher mark, then the open windows as text, then Overview (only with two or more windows), quick settings and the time. It lists open windows only; it is not an app dock.
- **Flyouts** carry `data-flyout` and their triggers `data-flyout-trigger` for light-dismiss; Escape closes them.
- **One name per thing.** Launcher, Overview, and the app labels in `APPS`. Window titles, `APP_METADATA` and `APPS` must agree.
- **No borrowed OS strings** from Windows or macOS.

## 4. Content

- **Single source of truth.** All visitor-facing facts (name, bio, projects, experience, education, contact, links) live in `src/config/portfolio.ts`. Apps read from it and hard-code none.
- **No invented facts.** Do not add stats, file sizes, response times, ratings or presence indicators that are not true.
- **The content is real; keep it that way.** It comes from the owner's earlier portfolio (github.com/Leeyoji/Portfolio), its resume, and the project repos. Skills have no levels or percentages. Say when work was done by a group, and put what the owner did in `part` (shown as "My part" and on the resume). Never add a skill, date or result the owner hasn't given.
- **Other people's details stay out.** Teammates' emails were covered in the Tap-U screenshot and the team page removed from `public/documents/hr-process.pdf`; the old resume PDF is not published because it lists a referee's phone number.
- **Project links:** `demoUrl` (with `demoNote` for apps that sleep), `videoUrl`, `documentUrl` (a PDF in `public/documents`), `githubUrl`. Leave out links to private repos. `featured` projects also appear on the resume, which must stay on one page: print it to check, on Letter and A4. Project categories in the Projects bar come from the data.
- **Controls must do something.** No decorative toggles or status (Bluetooth, Airplane mode, Energy saver, battery, Wi-Fi name, a "Refresh" that refreshes nothing, menu items that open nothing). Wire it to real behavior or leave it out. Quick settings today hold only working controls: dark mode, night light, brightness, volume.
- **Build real MVPs, then improve them.** Ship the smallest version that truly works and iterate on it. Do not add a mock of a feature to fill space.

## 5. Interaction and accessibility (every new or changed component)

- Actions are `<button>`, navigation is `<a>`. No `div` / `span` with click handlers. Anything with `role="tab"` is focusable and arrow-key navigable.
- Every gesture (drag, swipe, resize, hover-to-open) has a click and keyboard alternative.
- Visible focus: never `outline-none` without a `focus-visible` replacement that is at least as visible. The global `:focus-visible` ring is the default.
- Flyout triggers carry `aria-expanded` (and `aria-haspopup`). Flyouts move focus in on open and return it on close.
- Icon-only buttons need `aria-label`. `aria-label` on a non-interactive `span` does nothing.
- Live regions must exist before their content changes. Toasts pause auto-dismiss while hovered or focused.
- **Motion.** `MotionConfig reducedMotion="user"` covers Framer only; canvases, intervals, confetti and view transitions must check `prefers-reduced-motion` themselves. Animate `transform` and `opacity`, never `transition-all`. Use the shared easing `[0.1, 0.9, 0.2, 1]`. Ambient or looping motion needs an off switch.
- **Viewport.** Never `user-scalable=no` or `maximum-scale`. Use `dvh` / `dvw`, not `vh` / `vw`, for full-screen layouts. Pad full-bleed mobile chrome with `env(safe-area-inset-*)`.
- **Locale.** Format dates and times with `Intl.DateTimeFormat(undefined, ...)` or `toLocale*String(undefined, ...)`, not a hard-coded `'en-US'`. Use `useMinuteClock()` for clocks; tick per second only if seconds are shown.
- **Focus on open.** Flyouts, dialogs and menus focus themselves on mount with `useFocusOnMount()` (the element needs `tabIndex={-1}`).
- **Inputs.** Give each a `name`, an `autoComplete`, and the correct `type`; end placeholders with `…`. `autoFocus` only on desktop and only on the single primary field.
- Destructive actions (reset layout, close an edited note) get a confirmation or an undo.

## 6. Known gaps (remove an item when it is fixed)

- "Reset windows" (Launcher, Settings, desktop menu) acts immediately, with no confirmation or undo.
- No songs have been added yet, so Music is empty. The DevOps skills are only what the old portfolio listed; the owner is sending more. The graduation year is missing from `education`.
- `isMobileView` / `setIsMobileView` in the store are unused.
- Checked in headless Edge only (screenshots, scripted clicks). Dragging, snapping, touch gestures and a full keyboard pass still need a person.

## 7. Before you finish

- Run the `web-design-guidelines` skill on the files you changed.
- Check dark and light, two accents, a viewport under 768px, a keyboard-only pass, and reduced motion.
- Run `npm run lint` and `npm run build`. Read the relevant guide in `node_modules/next/dist/docs/` before writing Next.js code (see `AGENTS.md`).
