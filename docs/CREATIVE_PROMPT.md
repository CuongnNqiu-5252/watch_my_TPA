# CREATIVE_PROMPT — Tạ Phương Anh: *L'Édition 2026* (Graduation Monograph)

> Self-authored art-direction and engineering brief guiding the graduation monograph website for **Tạ Phương Anh** — Can Tho University (CTU), K48, Business Administration.

---

## 1. Core Concept & Editorial Thesis
Frame the celebration of **Tạ Phương Anh's graduation** not as a noisy confetti landing page or a generic template, but as a **collectible museum-grade editorial monograph** (*"L'Édition 2026"*). Every visual decision originates strictly from her **real graduation photography** (zero generative AI imagery):
- **Academic Dignity**: Tailored obsidian gown, crisp square mortarboard, red graduation diploma.
- **Luminous Femininity**: Champagne satin gown catching late-afternoon Can Tho daylight, drifting soap bubbles, graceful motion.
- **Kinetic Joy**: The embroidered crimson stole catching the wind between white architectural columns, and a celebratory cap raise across rain-slicked campus concrete.

---

## 2. Authentic Subject Metadata (Verified from Real Photographs)
- **Full Name**: Tạ Phương Anh
- **Institution**: Trường Đại học Cần Thơ (Can Tho University — CTU)
- **Coordinates**: `10°01'47"N · 105°46'14"E`
- **Faculty / Major**: Quản trị Kinh doanh (Business Administration)
- **Cohort / Class**: Khóa 48 (K48) · Class of 2026
- **Academic Span**: 2022 – 2026

---

## 3. Color Palette (Sampled Directly from Real Garments & Daylight)
| Token | Hex | Source in Photographs | Usage |
| :--- | :--- | :--- | :--- |
| `--ivory` | `#F6F1EA` | Daylight stone & satin highlights | Primary gallery canvas (Acts I–IV, VI) |
| `--linen` | `#EDE5DA` | Warm stone ledge / overcast concrete | Secondary paper surface, card backs |
| `--paper` | `#FBF8F3` | Highlight veil | Guestbook stationery surface |
| `--ink` | `#181517` | Mortarboard & academic gown | Primary typography & hairlines |
| `--ink-muted` | `#62585A` | Shaded stone colonnade | Captions, metadata, body secondary |
| `--crimson` | `#7E1929` | Embroidered CTU graduation stole | Primary accent, active underlines, CTAs |
| `--crimson-deep` | `#5B101D` | Folded stole shadow | Hover states & subtle depth |
| `--gold` | `#C4973B` | Silk mortarboard tassel | Micro rules, shader dust, subtle highlights |
| `--obsidian` | `#141214` | Dramatic rain-courtyard finale | Act V canvas (dark velvet chapter) |
| `--hairline` | `rgba(24, 21, 23, 0.14)` | Architectural grid lines | Structural Swiss editorial dividers |
| `--hairline-dark` | `rgba(246, 241, 234, 0.16)` | Dark chapter rules | Act V hairlines & controls |

**Strict Forbidden Palette**: NO neon purples/blues/cyans, NO dark SaaS gradients, NO rainbow confetti UI chrome.

---

## 4. Typography & Vietnamese Diacritic Rules
- **Display Serif**: `Cormorant Garamond` (300, 400, 500, 600 + Italic) — monumental editorial headlines, giant background typography, chapter numerals (`I`–`VI`).
- **Body / UI Sans**: `Be Vietnam Pro` (300, 400, 500, 600) — crafted specifically for Vietnamese legibility and balanced tone-mark metrics.
- **Archival Mono**: `JetBrains Mono` (300, 400, 500) — coordinates, slide counters (`01 / 10`), dates, layer telemetry.
- **Diacritic Safety Rules**:
  - When animating Vietnamese text with GSAP `SplitText`, **NEVER** split by `chars` (it detaches stacked tone marks like `ệ`, `ữ`, `ắ`, `ả`). Split strictly by `lines` or `words`.
  - Every overflow-hidden line mask MUST include `padding-top: 0.14em; padding-bottom: 0.16em;` and generous line-height (`>= 1.05` display, `>= 1.6` body).

---

## 5. Seven-Act Narrative Architecture
1. **Preloader**: Minimal ivory curtain with serif monogram `Tạ Phương Anh`, archival subtitle, and real asset preload progress `00 → 100`. Exits smoothly with clip-path lift once critical hero textures and Google Fonts resolve.
2. **Act I — Hero (`#hero`)**: Full-viewport layered cutout hero. Monumental `Cormorant Garamond` typography (`PHƯƠNG ANH`) sits behind her real Python-segmented full-regalia cutout (`hero-regalia-cutout.png`), driven by `gsap.quickTo` pointer parallax with subtle crimson silk rule, K48 CTU colophon, and scroll cue.
3. **Act II — Story & 3D Multi-Plane Depth Stage (`#story`)**: Asymmetric Swiss spread pairing an interactive **Three.js Multi-Plane Cutout Depth Stage** (`bg-clean.webp` at `z = -0.55` + `cutout.png` at `z = +0.22` with custom rim-sheen shader + delicate 3D gold hairline frame & floating micro-motes) with `SplitText` Vietnamese editorial narrative and archival facts grid. Interactive switcher toggles between *Khung I: Bằng Tốt Nghiệp* (`DSC07912`) and *Khung II: Sắc Lụa Champagne* (`DSC07871`).
4. **Act III — The Flying Stole Cutout-Sandwich (`#stole`)**: Signature showcase! Three-layer physical sandwich: clean white colonnade plate (`flying-stole-bg-clean.webp`), giant ScrollTrigger-scrubbed typographic ribbon (`CAN THO UNIVERSITY · BUSINESS ADMINISTRATION · K48 · 2026`) gliding **physically behind** her body and airborne crimson stole, and crisp `flying-stole-cutout.png` on top. Includes interactive switcher (`Khung hình I / II`: `DSC08885` ↔ `DSC08899`) and an interactive **"Tách lớp 3D"** exploded-layer toggle tilting the stack in 3D perspective to reveal the real Python segmentation layers.
5. **Act IV — Pinned Horizontal Lookbook (`#gallery`)**: GSAP `ScrollTrigger` pinned horizontal gallery with **10 curated full-frame editorial photographs** across varied portrait/landscape aspect ratios, paired with a **DOM-synced Three.js WebGL shader canvas** that gently curves photographic paper planes by horizontal scroll velocity (`uVelocity`), renders cursor hover ripple, warm specular bloom, and aspect-ratio-safe `object-fit: cover` UV mapping (`uPlaneRes` vs `uImageRes`). Includes live `01 / 10` counter, hairline progress track, and click-to-open fullscreen Editorial Lightbox. Gracefully degrades to a smooth vertical/swipe editorial gallery on mobile (`< 768px`).
6. **Act V — Obsidian Rain Finale (`#finale`)**: Dramatic mood shift to obsidian velvet (`#141214`) with header ink adapting automatically to ivory. Full-bleed **Three.js Rain-Ripple Shader** over `16-rain-cap-finale.webp` sending concentric ripples across the rain-slicked courtyard reflections on cursor move. Paired with radiant closing portrait `17-closing-smile.webp`, closing Vietnamese tribute, and an interactive **"Tung Mũ Chúc Mừng"** action triggering both the Three.js 3D champagne/crimson burst AND `canvas-confetti` with persistent toss counter.
7. **Act VI — Archival Stationery Guestbook (`#wishes`)**: Warm ivory return with fine hairline stationery form (`Lưu Bút & Lời Chúc Tốt Nghiệp`), 4 curated initial Vietnamese wishes, relation pills (*Gia đình*, *Bạn học CTU*, *Đồng đội*, *Người thương*), `localStorage` persistence, and celebratory GSAP card reveal on submit.

---

## 6. Three.js & GSAP Engineering Architecture
- **Smooth Scroll**: `Lenis` coupled directly to `gsap.ticker` (`lagSmoothing(0)`) feeding `ScrollTrigger.update`, exposing shared scroll velocity & progress ref to shaders.
- **Shader Layer 1 (`AmbientStage`)**: Persistent transparent WebGL `Points` field of soft champagne dust motes, delicate iridescent soap-bubble rings (honoring `DSC08362.jpg`), and crimson-gold silk flecks reacting to scroll velocity & pointer parallax, plus `triggerCelebrationBurst()`.
- **Shader Layer 2 (`DepthPortraitCanvas`)**: Dual-plane parallax stage with aligned deterministic `cv2.inpaint` background plates so zero ghosting appears behind hair or gown edges during camera orbit, plus subtle specular rim sheen on the cutout plane.
- **Shader Layer 3 (`WebGLLookbookCanvas`)**: One shared off-DOM-flow WebGL canvas reading exact `getBoundingClientRect()` of each lookbook frame every animation frame, with `<img>` fallback seamlessly fading out once WebGL texture finishes decoding.
- **Shader Layer 4 (`RainRippleCanvas`)**: Interactive pointer-driven concentric water ripples across the obsidian rain-courtyard finale photo.
- **Performance & Accessibility**: Respect `prefers-reduced-motion`, clamp DPR (`Math.min(devicePixelRatio, 2)`), gracefully handle WebGL context loss or software WebGL, zero layout shifts (`aspect-ratio` reserved), full keyboard support on Lightbox (`ArrowLeft`, `ArrowRight`, `Escape`).

---

## 7. Explicit Anti-Slop Checklist
- [x] Zero generative AI images — 100% real photographs from `C:\Users\Admin\Downloads\20261024T135336Z-1-001`.
- [x] Zero emojis as UI icons — crisp `lucide-react` stroke icons only.
- [x] Zero floating meaningless 3D cubes/donuts/blobs — every WebGL effect honors her real photos (dust motes, soap bubbles, photographic paper bend, water ripples on wet concrete, 3D portrait separation).
- [x] Zero neon cyberpunk glows or glassmorphic SaaS card clutter.
- [x] Zero stretched or cropped faces (`object-fit: cover` with `object-position` focused on face + matching shader UV cover math).
- [x] Clean Vietnamese diacritics on every heading, caption, button, and form field.
- [x] Cohesive hairline editorial grid with disciplined negative space and clear visual hierarchy.
