# Design System Specification: Nocturnal Elegance

## 1. Overview & Creative North Star
**Creative North Star: The Digital Curator**

This design system is not a template; it is an editorial experience. It moves away from the "boxy" nature of standard SaaS dashboards and toward the feel of a high-end digital gallery. We achieve this through **Atmospheric Depth** and **Intentional Asymmetry**. 

By leveraging a "Deep Slate" foundation, we avoid the harshness of pure black, opting instead for a hand-crafted, midnight-indigo environment. The system breaks the rigid grid by using overlapping elements, varying container heights, and a typography scale that prioritizes "Display" moments—ensuring the UI feels curated, not just populated.

---

## 2. Colors & Tonal Architecture
The palette is rooted in cold slates and electric indigos, designed to feel premium and high-contrast while maintaining visual comfort.

### The "No-Line" Rule
Traditional 1px borders are a relic of low-fidelity design. In this system, **sectioning is achieved through background shifts.** Do not use lines to separate header from body or sidebar from content. Instead, transition from `surface` to `surface-container-low` to define boundaries.

### Surface Hierarchy & Nesting
Treat the UI as a series of stacked, physical layers. 
*   **Base:** `surface` (#0b1326)
*   **Nesting:** Place a `surface-container-highest` card (#2d3449) inside a `surface-container` (#171f33) area to create natural, "carved" depth. 

### The "Glass & Gradient" Rule
To inject "soul" into the interface:
*   **Glassmorphism:** Use `surface_variant` at 60% opacity with a `24px` backdrop-blur for floating navigation or modals.
*   **Signature Gradients:** Main CTAs should not be flat. Apply a subtle linear gradient from `primary` (#c0c1ff) to `primary_container` (#8083ff) at a 135° angle to create a "lit from within" glow.

---

## 3. Typography
We utilize **Inter** not as a functional workhorse, but as a stylistic anchor.

*   **Display & Headlines:** Use `display-lg` and `headline-lg` with tight letter-spacing (-0.02em). These should act as the "hero" of the layout, often placed with asymmetrical padding to create an editorial look.
*   **The Contrast Rule:** Use `on_surface` (#dae2fd) for primary storytelling and `on_surface_variant` (#c7c4d7) for utility text. 
*   **Labels:** `label-md` should always be uppercase with +0.05em tracking when used for category tags to provide an authoritative, metadata-heavy feel.

---

## 4. Elevation & Depth
We eschew traditional drop shadows in favor of **Tonal Layering** and **Ambient Light**.

*   **The Layering Principle:** Depth is "stacked." 
    *   *Lowest:* `surface_container_lowest` (#060e20) for background-level utility.
    *   *Highest:* `surface_bright` (#31394d) for interactive elements.
*   **Ambient Shadows:** When a floating state is required (e.g., a dropdown), use a shadow with a `40px` blur, `0%` spread, and `8%` opacity. The shadow color must be sampled from `surface_container_lowest`—never pure black.
*   **The "Ghost Border" Fallback:** If a container requires a boundary for accessibility, use `outline_variant` at **15% opacity**. A solid, 100% opaque border is strictly prohibited.
*   **Glassmorphism:** For modals, use `surface_variant` (#2d3449) with 40% transparency and a heavy backdrop blur. This ensures the background "bleeds" through, making the UI feel like one cohesive ecosystem.

---

## 5. Components

### Buttons
*   **Primary:** Indigo gradient (`primary` to `primary_container`). 16px (`lg`) roundness. No border. Text is `on_primary` (#1000a9).
*   **Secondary:** Ghost style. `outline` border at 20% opacity. On hover, fill with `surface_container_high`.
*   **Tertiary:** Text-only using `primary` token, bold weight.

### Cards & Lists
*   **The Divider Ban:** Never use a horizontal line to separate list items. Use 12px of vertical white space or alternate background tones (`surface-container-low` vs `surface-container-lowest`).
*   **Card Styling:** Use `lg` (16px) corner radius. Apply a 1px "Ghost Border" only on the top edge to simulate a highlight from an overhead light source.

### Input Fields
*   **State:** Default state is `surface_container_high`.
*   **Focus:** Transition background to `surface_container_highest` and apply a 1px `primary` ghost border. 
*   **Typography:** Input text uses `body-lg`; helper text uses `label-sm`.

### Additional Component: The "Curator" Chip
*   A selection chip using `secondary_container` with a `primary` dot indicator (4px) on the left. This reinforces the "hand-crafted" metadata aesthetic.

---

## 6. Do’s and Don’ts

### Do
*   **Do** use asymmetrical margins (e.g., 80px left, 40px right) for headline sections to create an editorial flow.
*   **Do** use `surface_tint` at low opacities (3-5%) as an overlay on large images to integrate them into the dark slate environment.
*   **Do** prioritize vertical rhythm. If in doubt, add more whitespace.

### Don’t
*   **Don’t** use pure #000000 for shadows or backgrounds. It breaks the "soft" premium feel.
*   **Don’t** use 1px solid dividers. Use tonal shifts.
*   **Don’t** use high-saturation reds for errors. Use the `error` (#ffb4ab) token, which is desaturated to sit elegantly within the indigo palette.