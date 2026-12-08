# Scale Model Garage — Motion System v1.0

**Direction:** 70% collector's archive / 30% inventory utility  
**Status:** Specification plus initial production foundation on the feature branch. The first implementation adds shared CSS tokens, a short route-entry transition and global reduced-motion CSS; milestone flags now respect the in-app Off setting.  
**Compatibility target:** Existing vanilla JavaScript + CSS application, mobile-first, Android 10 test device.

## 1. Experience principle

Motion should make the archive feel tactile, responsive and cared for. It should explain state changes, preserve a sense of physical objects, and reward meaningful moments without turning routine work into a game.

- **Archive character (70%):** restrained depth, smooth image and card transitions, deliberate reveals, occasional garage-world moments.
- **Utility clarity (30%):** immediate action feedback, visible progress, predictable navigation, no animation blocking data entry or sync.
- Prefer transform and opacity. Avoid animating layout dimensions on frequently updated lists.
- Respect the user's reduced-motion preference and the app's existing motion setting.

## 2. Motion tokens

| Token | Value | Use |
|---|---:|---|
| `--motion-instant` | 100 ms | pressed feedback, toggles |
| `--motion-fast` | 160 ms | chips, icon state, small controls |
| `--motion-standard` | 240 ms | cards, panels, selection |
| `--motion-emphasis` | 360 ms | image reveal, sheet open |
| `--motion-story` | 600 ms | intentional, infrequent showcase moments |
| `--ease-standard` | cubic-bezier(.2,.7,.2,1) | everyday transitions |
| `--ease-enter` | cubic-bezier(.16,1,.3,1) | entering / settling |
| `--ease-exit` | cubic-bezier(.4,0,1,1) | dismissing |
| `--ease-emphasis` | cubic-bezier(.2,.8,.2,1) | expressive but controlled moments |

### Motion scale

- Micro: 1–160 ms; should be barely noticed.
- Component: 160–360 ms; makes state changes legible.
- Scene: 360–600 ms; use for a screen-level or image-focused transition.
- Celebration: 600–1,600 ms; only for genuine milestones or deliberate collector moments.

## 3. Interaction specification

| Area / event | Recommended behaviour | Timing | Priority |
|---|---|---:|---|
| Model tile press | Scale to 0.985, then settle; image subtly brightens | 100–160 ms | P1 |
| Model tile hover (pointer devices only) | Lift 2 px and soft shadow; never required to understand state | 180 ms | P2 |
| Collection filter | Chip fill crossfade; update list without a large jump | 160–240 ms | P1 |
| Collection re-filter | Keep stable item positions where possible; fade changed content, avoid wholesale stagger | 180–240 ms | P1 |
| Model detail open | Image and record enter together; avoid a dramatic zoom from an unrelated position | 240–360 ms | P1 |
| Photo viewer open | Fade backdrop, image settles to fit; controls appear immediately | 180–260 ms | P1 |
| Photo viewer close | Reverse quickly; preserve selected photo context | 140–200 ms | P1 |
| Capture photo | Immediate shutter flash / thumbnail confirmation; never delay camera or file write | 100–180 ms | P1 |
| Crop / rotate | Direct manipulation follows the finger; controls update without decorative lag | 0–100 ms | P1 |
| Identification suggestions | Reveal as a compact result group; do not animate each field sequentially if it delays review | 180–260 ms | P1 |
| Save model | Immediate saved state; existing drive-in moment may follow as a short, non-blocking flourish | 250–1,100 ms | P1 |
| Duplicate warning | Clear state change and focus on the matched record; no shake or alarm animation | 160–220 ms | P1 |
| Storage box selection | Existing lift/highlight is appropriate; selected state must remain clear without motion | 200–280 ms | P1 |
| Mark box packed | Existing lid/tape/label moment can remain; keep under 1.5 s and never block navigation | 600–1,200 ms | P2 |
| Sync start/progress/done | Existing five-light indicator; pair with explicit text status and error state | Continuous / 160 ms | P1 |
| Dashboard charts | Reveal once on entry; disable repeated re-animation on every rerender | 400–700 ms | P2 |
| Milestone | Existing flag/confetti reserved for meaningful thresholds; no celebration for ordinary saves | 900–1,500 ms | P2 |
| Navigation | Fast crossfade or subtle directional transition; respect back-navigation context | 140–220 ms | P1 |
| Toast / status | Fade + 4 px rise; remain readable; auto-dismiss timing must not hide important errors | 140–180 ms | P1 |

## 4. Audit of motion already in the repository

The current code already includes:
- `js/moments.js`: car driving into a storage box, packing-box animation, milestone flag/confetti, sync-light markup, and a `motionOn()` check for the stored preference and `prefers-reduced-motion`.
- `css/app.css`: storage-box selection lift, chip fill transition, pop/check animation, car / box / milestone keyframes, Car of the Day flip, shelf-dot pop, dashboard bar growth, and reduced-motion overrides.
- The photo viewer and dashboard sections already have dedicated visual treatments that can support the motion language.

### Keep, refine, or review

**Keep and refine**
- Drive-in save moment: retain as a distinctive garage signature. Keep it short and non-blocking.
- Packed-box lid/tape moment: retain for an explicit “mark packed” action.
- Storage shelf selection: retain; ensure selection is also communicated without animation.
- Five-light sync feedback: retain only alongside text such as “Syncing”, “Synced” or “Needs attention”.

**Reduce or consolidate**
- Confetti: milestone-only, not ordinary task completion. Keep duration and particle count modest on lower-powered phones.
- Dashboard/chart animations: run on first meaningful display, not every rerender or return to the tab.
- Repeated reduced-motion CSS blocks: consolidate after checking selectors and existing `.still` state behaviour.
- Avoid stacking multiple full-screen moments and toasts. The action message must remain visible and moments must never intercept taps.

**Verify before changing**
- Every call site of `driveIn`, `packed`, `checkMilestone` and `flag`.
- Whether the Settings motion toggle is consistently applied to every new animation.
- Cleanup of temporary DOM nodes and timers if a user navigates away or rapidly repeats an action.
- Android 10 frame pacing during large collection renders and photo operations.

## 5. Accessibility and user control

1. Respect `prefers-reduced-motion: reduce` in CSS and JavaScript.
2. Keep the existing in-app motion preference and ensure all new effects use the same gate.
3. Reduced motion should replace movement with an immediate state change or a short opacity change; never remove essential feedback.
4. Do not communicate success, selection, warning or sync state by animation or colour alone.
5. Keep controls at their existing accessible touch sizes; motion must not shift hit targets unexpectedly.
6. Avoid flashes, rapid scaling, continuous decorative movement and parallax.
7. Allow users to complete capture, save, navigation and sync even if animation is interrupted.

## 6. Performance rules

- Animate `transform` and `opacity` where possible.
- Avoid animating `height`, `width`, `top`, `left`, large blur radii or box-shadow on many simultaneous elements.
- Avoid `will-change` as a default; apply only to a measured hotspot and remove it after motion.
- Use `requestAnimationFrame` for frame-by-frame visual work; do not create independent animation loops for static UI.
- Keep milestone particles bounded; do not spawn large numbers of DOM nodes on routine actions.
- Never delay persistence, image processing, offline queueing or sync completion to finish an animation.
- Test with a large collection and repeated route changes on the Android 10 reference device.

## 7. Suggested CSS foundation

The shared tokens below are now wired into `css/app.css`. The `.motion-press` utility remains a proposed pattern and is not yet applied across controls:

```css
:root {
  --motion-instant: 100ms;
  --motion-fast: 160ms;
  --motion-standard: 240ms;
  --motion-emphasis: 360ms;
  --motion-story: 600ms;
  --ease-standard: cubic-bezier(.2,.7,.2,1);
  --ease-enter: cubic-bezier(.16,1,.3,1);
  --ease-exit: cubic-bezier(.4,0,1,1);
  --ease-emphasis: cubic-bezier(.2,.8,.2,1);
}

.motion-press {
  transition: transform var(--motion-instant) var(--ease-standard);
}
.motion-press:active {
  transform: scale(.985);
}

@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after {
    scroll-behavior: auto !important;
    animation-duration: .01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: .01ms !important;
  }
}
```

The global reduced-motion rule is now present in `css/app.css`. Existing component-specific overrides and `.still` behaviour remain in place; regression testing is still required.

## 8. Implementation sequence

1. **Baseline and inventory:** map all motion call sites and current Settings behaviour; record any duplicate or conflicting CSS.
2. **Foundation (started):** shared tokens, route-entry transition and global reduced-motion handling; next consolidate remaining component timings and verify the Settings label.
3. **Core journey:** refine collection browse, model detail, photo viewer, capture and save feedback.
4. **Utility states:** refine duplicate, offline, sync, error and success feedback.
5. **Collector moments:** refine storage shelf, packed box and milestone effects.
6. **Validation:** reduced-motion pass, keyboard/touch pass, Android 10 performance pass, large-collection regression pass.

## 9. Acceptance criteria

- No action waits for animation to finish.
- Reduced-motion mode removes expressive movement but retains clear feedback.
- No motion overlay blocks controls or covers important status messages.
- No repeated chart or list animation on every rerender.
- Capture and photo viewing remain responsive on the Android 10 test device.
- All motion has a purpose: orientation, feedback, continuity or a meaningful moment.
