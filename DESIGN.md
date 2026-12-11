---
name: Digital Note
description: Offline-first notes, formulas, calculator and tools — dark glass UI, Bengali-first, every platform from one web build
colors:
  abyss: "#0a0a1a"
  panel-glass: "rgba(255, 255, 255, 0.04)"
  panel-raised: "rgba(255, 255, 255, 0.07)"
  line: "rgba(255, 255, 255, 0.12)"
  ink: "#ffffff"
  muted-lilac: "#b0b0c8"
  faint: "#555577"
  electric-cyan: "#00f5ff"
  plasma-magenta: "#ff00ff"
  signal-yellow: "#ffea00"
  mint-ok: "#00ff88"
  alarm-red: "#ff3366"
  function-blue: "#3b5bdb"
  operator-orange: "#f97a1f"
  equals-green: "#22c55e"
  clear-red: "#ef4444"
  digit-amber: "#ffd9a0"
typography:
  display:
    fontFamily: "ui-sans-serif, system-ui, -apple-system, 'Segoe UI', sans-serif"
    fontWeight: 800
    lineHeight: 1.2
    letterSpacing: "-0.02em"
  body:
    fontFamily: "'Noto Sans Bengali', ui-sans-serif, system-ui, -apple-system, 'Segoe UI', sans-serif"
    fontSize: "16px"
    lineHeight: 1.6
  mono:
    fontFamily: "ui-monospace, 'Noto Sans Bengali', 'Cascadia Mono', Consolas, monospace"
    fontSize: "0.78rem"
rounded:
  sm: "8px"
  md: "14px"
  lg: "18px"
  xl: "28px"
  pill: "100px"
spacing:
  xs: "6px"
  sm: "8px"
  md: "14px"
  lg: "24px"
components:
  button-primary:
    backgroundColor: "linear-gradient(135deg, #7c3aed, #00f5ff, #ff00ff)"
    textColor: "{colors.ink}"
    rounded: "{rounded.md}"
    padding: "12px 18px"
  button-ghost:
    backgroundColor: "rgba(255, 255, 255, 0.05)"
    textColor: "{colors.ink}"
    rounded: "{rounded.md}"
    padding: "7px 12px"
  tab-active:
    backgroundColor: "linear-gradient(135deg, rgba(124, 58, 237, 0.25), rgba(0, 245, 255, 0.2))"
    textColor: "{colors.ink}"
    rounded: "{rounded.md}"
    padding: "9px 12px"
  calc-digit:
    backgroundColor: "linear-gradient(180deg, rgba(255, 176, 32, 0.18), rgba(255, 140, 0, 0.1))"
    textColor: "{colors.digit-amber}"
    rounded: "12px"
  calc-operator:
    backgroundColor: "linear-gradient(180deg, #f97a1f, #e85d04)"
    textColor: "#fff3e6"
    rounded: "12px"
  calc-equals:
    backgroundColor: "linear-gradient(135deg, #22c55e, #079a4c)"
    textColor: "#eafff2"
    rounded: "12px"
---

# Design System: Digital Note

<!-- Agent-drafted during impeccable document (scan mode) on 2026-12-10
     from web/styles.css and rendered checks. Qualitative language
     (North Star, color character) is agent-chosen pending user review. -->

## Overview

**Creative North Star: "The Glass Lab Notebook"**

A dark, calm laboratory notebook made of frosted glass: near-black
canvas, translucent panels, one electric-cyan accent, and dense
reference content that stays legible at a glance. Bengali text is a
first-class citizen — the bundled Noto Sans Bengali subset shapes
conjuncts correctly inside every shell, which is why the whole product
is one web build wrapped natively. Decoration serves orientation
(glow = "this is live/pressed"), never noise.

Confirmed visual rejections (from PRODUCT.md + shipped history):
no external fonts/CDN, no blur-heavy sticky chrome (it flickers on
Android), no persistent footer/download chrome inside native apps.

**Key Characteristics:**

- Near-black `#0a0a1a` canvas with translucent white-glass panels.
- One cyan accent family; colour is reserved for role (operators,
  equals, clear, digits) and state, never spread evenly.
- System font stack + bundled Bengali subset; zero webfont loading.
- Safe-area aware on every edge-to-edge surface (applied exactly once).

## Colors

A dark ink palette with a single electric accent; saturated colour
appears only on interactive keys and state.

### Primary

- **Electric Cyan** (#00f5ff): focus rings, active accents, links, the
  status line's sibling highlights. Scarce by design.
- **Plasma Magenta** (#ff00ff): only inside the primary-button gradient.

### Neutral

- **Abyss** (#0a0a1a): page canvas and LCD-adjacent darks.
- **Panel Glass** (rgba(255,255,255,0.04)): card/panel fill at rest;
  **Panel Raised** (0.07) for hover/raised layers.
- **Line** (rgba(255,255,255,0.12)): every border at rest; 0.25 when emphasized.
- **Ink** (#ffffff) text, **Muted Lilac** (#b0b0c8) secondary text,
  **Faint** (#555577) tertiary/disabled text.

### Calculator roles

- **Function Blue** (#3b5bdb→#2540af gradient): sin/cos/log/√/x²/x³/|x| keys.
- **Operator Orange** (#f97a1f→#e85d04): + − × ÷ ^ keys.
- **Equals Green** (#22c55e→#079a4c): the = key.
- **Clear Red** (#ef4444→#c81e1e): the C key.
- **Digit Amber** (#ffd9a0 on amber-tinted glass): 0–9 and "." keys,
  with a faint idle backlight on the glyph.

### Named Rules

**The One-Accent Rule.** Cyan marks "interactive/active" only; if
everything glows, nothing does. **The Role-Colour Rule (calculator).**
A key's colour family never changes meaning: blue = function,
orange = operator, green = equals, red = clear, amber = digit.

## Typography

**Display / Body / Mono Fonts:** system-ui stack for Latin display
(800 weight, -0.02em tracking, 1.2 line-height — headings), bundled
**Noto Sans Bengali** (400 subset, `unicode-range` limited to Bengali
blocks) so Bengali glyphs shape identically everywhere, and
`ui-monospace` for numbers, formulas, and status text. No webfonts
are loaded — ever (offline constraint).

### Hierarchy

- **Display** (800, 1.2): page/panel titles (banner h1, panel h2).
- **Body** (16px/1.6): notes, descriptions, list items.
- **Label** (0.75–0.9rem, 600–700): tabs, chips, buttons, card titles.
- **Mono** (0.66–0.85rem): status line, calculator expression/result,
  memory readout — numerals always lining and tabular-feeling.

## Layout

- Centered column: `.app` max-width 920px, padding 24/20/40 plus
  `env(safe-area-inset-*)` on all sides (exactly once — see the
  sticky-bar rule). Panels stack vertically with 14px gaps.
- Sticky context bar (tabs + status) at `top: max(env(safe-area-inset-top),
  var(--dn-sat))` with a solid body::after strip behind the status bar;
  its height never changes between scroll positions (no reflow).
- Breakpoints: ≤640px (single-column skills, wrapped tabs) and
  ≤400px (compact calc keys, hidden banner sub-line).
- Calculator fullscreen is **mobile-app only** (`.calc-fullscreen`
  when a native bridge exists): banner/footer/status hidden, keypad
  rows `minmax(38px, 1fr)` so keys never crush below readable height.

## Elevation & Depth

Tonal layering first (translucent panels on near-black), soft ambient
shadows second, glow only for active/pressed states.

**Shadow Vocabulary:**

- `0 8px 32px rgba(0,0,0,0.35), inset 0 1px 0 rgba(255,255,255,0.06)` —
  standard card lift (banner, calculator shell).
- `0 0 20px rgba(124,58,237,0.3), 0 0 15px rgba(0,245,255,0.2)` —
  active tab glow.
- LED press glow (all calculator keys, identical): white rim +
  amber halo + inset highlight, `brightness(1.35)`, 0.15s ease.

**Named Rule — No Blur on Sticky/Scrolling Chrome.** No
`backdrop-filter` on the sticky bar or any scroll-following surface:
Android repaints it every frame and flickers. Near-opaque fills
(0.98 alpha) look identical and cost nothing.

## Shapes

- Radii scale: 8 (small controls) / 14 (buttons, inputs, tabs) /
  18 (cards, context-bar) / 28 (hero banner, calculator shell) /
  pill (toggles, chips, mode switchers).
- Borders everywhere at rest (1px `line`); filled colour keys keep a
  tinted border of their own family at ~0.4 alpha.
- Category cards: 18px radius, 16px padding, circular 38px icon chip.

## Components

- **Tabs (`.tab`):** transparent, muted; active gets violet→cyan
  gradient wash, white 800 text, glow shadow, 2px cyan bottom border,
  slight lift. Wrap to two rows on narrow phones.
- **Primary button:** animated violet→cyan→magenta gradient, white
  700 text, glow shadow; hover lifts, active scales to 0.97.
- **Ghost button:** translucent glass, line border; hover tints cyan.
- **Chips (`.cat`):** pill outline; active = cyan border/text on
  8%-cyan wash.
- **Category cards (`.cat-card`):** icon circle in per-category colour,
  title, clickable pack list (bullet + pack emoji + name), footer
  entry-count jump link. Home screen shows only cards; tapping a pack
  or card opens its own view with a "‹ সব ক্যাটাগরি" back button.
- **Calculator keys:** 12px radius; colour families per the Role-Colour
  Rule; every key shares the same LED press glow (touch, pointer, and
  physical-keyboard flash via `.key-lit`). Equals spans 2 columns.
- **Calculator display:** dark-green LCD gradient, mono expression in
  soft green, result in glowing green (errors red, glow off),
  thousands separators in the displayed result only.
- **Inputs:** glass fill, line border, cyan focus ring
  (`0 0 0 2px` cyan at 15%); `:focus-visible` outline on all controls.
- **Modal:** dimmed overlay (0.7 alpha), near-opaque card, one primary
  action; never stacked (modalCount guard).

## Do's and Don'ts

- **Do** apply each safe-area inset exactly once (container padding OR
  sticky offset + strip — never both paddings).
- **Do** keep the sticky bar's height constant in every scroll state.
- **Do** keep touch targets ≥ 40px (keys ≥ 38px row floor) and text
  on coloured fills at the lightest tint of that family (contrast).
- **Do** vary behaviour per shell (fullscreen calc only in mobile
  apps; download tab/footer only on web) — see `platforms/README.md`.
- **Don't** load external fonts, CDNs, or trackers — offline-first.
- **Don't** put `backdrop-filter` on sticky or scrolling surfaces.
- **Don't** nest cards inside cards, or tint body text with accent
  colours at low alpha on coloured backgrounds (contrast failures).
- **Don't** add a second navigation for the same destination
  (one picker per screen: cards on home, entries inside a view).
