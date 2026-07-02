# Design System Strategy: The Curated Ledger

## 1. Overview & Creative North Star
This design system is built to transcend the sterile, "templated" feel of modern fintech. Our Creative North Star is **"The Curated Ledger."** It treats financial transactions not as cold data points, but as shared human experiences. 

To achieve an "anti-AI" and hand-crafted feel, we move away from rigid, mathematical grids in favor of **Intentional Asymmetry**. This means using varying internal margins, overlapping glass elements, and editorial typography scales that prioritize "the story" of the spend over the "table" of the data. The goal is an indie-app aesthetic: light, breathable, and deeply intentional.

---

## 2. Color & Tonal Depth
We leverage a sophisticated palette where the deep Primary (`#1B1F3B`) provides authority, while the Accent (`#4F46E5`) injects modern energy.

### The "No-Line" Rule
Sectioning must never be achieved with 1px solid borders. Instead, boundaries are defined by background shifts. 
- Use `surface-container-low` for large background areas.
- Place `surface-container-lowest` (pure white) elements on top to create a natural, "physical" lift.
- To separate horizontal list items, use vertical whitespace (16px or 24px) rather than a divider line.

### Surface Hierarchy & Nesting
Treat the UI as a series of stacked sheets:
1.  **Base:** `background` (#F8F9FC)
2.  **Sectioning:** `surface-container-low` (Subtle grey shift)
3.  **Content Cards:** `surface` (#FFFFFF)
4.  **Floating Interaction:** Glassmorphic layer (Surface at 70% opacity + 20px Backdrop Blur)

### Signature Textures
While background gradients are forbidden, **Functional Gradients** are encouraged for primary CTAs. Transitioning from `primary` (#3525CD) to `primary_container` (#4F46E5) adds a "soulful" depth to buttons that flat colors cannot replicate.

---

## 3. Typography: Editorial Authority
We utilize **Inter** to create a high-contrast, editorial hierarchy. The contrast between large, bold headings and generous whitespace is what gives the system its "Premium Indie" vibe.

*   **Display/Headlines:** Used for total balances or screen titles. Use `headline-lg` (32px) or `headline-md` (28px). Character spacing should be set to -0.02em for a tighter, "printed" feel.
*   **Titles:** Use `title-md` (18px, Semi-bold) for card headings. These are the anchors of your layout.
*   **Body:** Use `body-md` (14px) for descriptions. Ensure a line height of at least 150% to maintain the "breathable" vibe.
*   **Currency (INR):** Always pair the ₹ symbol with `title-lg` or `headline-sm`. The symbol should be slightly lighter (`text-secondary`) than the amount to keep the focus on the value.

---

## 4. Elevation & Depth: Tonal Layering
Traditional drop shadows are too "generic." We achieve depth through a combination of light and transparency.

*   **The Layering Principle:** Depth is "stacked," not "shadowed." A card doesn't need a shadow if its surface color (`surface`) is brighter than the container it sits on (`surface-container-low`).
*   **Ambient Shadows:** For "floating" elements like a bottom navigation bar or a FAB, use a 12% opacity shadow with a 32px blur, tinted with the `primary` color (#1B1F3B). This creates a soft, natural glow rather than a muddy grey smudge.
*   **The Ghost Border:** For input fields and cards where containment is vital for accessibility, use the `outline_variant` at **20% opacity**. This provides a "hint" of a border without breaking the minimal aesthetic.
*   **Glassmorphism:** Apply to top navigation bars and modal overlays. Use `surface_container_lowest` at 80% opacity with a `blur(16px)`. This allows the colors of the list items below to "bleed" through, softening the UI.

---

## 5. Components

### Buttons
*   **Primary:** Full-width, 48px height, 12px radius. Use the `primary_container` fill. Typography: `label-md` in pure white, centered. 
*   **Secondary:** Ghost style. No fill. 1.5px border using `outline_variant` at 40% opacity. 
*   **Action Chips:** 32px height, 999px radius (pill-shaped). Use `surface-container-high` for the background to make them feel "pressed" into the surface.

### Inputs
*   **Styling:** 48px height, 16px radius, 1.5px border (`outline`). 
*   **Interaction:** On focus, the border weight remains 1.5px but shifts to `accent` (#4F46E5). Label text should float above the input in `label-sm` using `accent`.

### Cards (The "Split" Card)
*   **Structure:** White surface, 16px radius, no shadow. 
*   **Asymmetry:** Instead of a centered layout, align the "Amount Owed" to the top right and the "Person/Group" to the bottom left. This breaks the "perfect grid" and feels more hand-designed.
*   **No Dividers:** Separate "People" in a split list by using 12px of vertical padding and a subtle `surface-container-low` background on every second item.

### Hand-Crafted Elements (Unique to this system)
*   **The "Progress Scribble":** For bill split progress, use a stroke-based circular loader with a 1.5px weight, avoiding the heavy, thick progress bars of traditional fintech.
*   **Indie-Style Avatars:** Instead of perfect circles, use "squircular" shapes (16px radius) for user profile photos.

---

## 6. Do’s and Don’ts

### Do:
*   **Do** use asymmetrical padding (e.g., 24px left, 20px right) in unique layouts to create a human feel.
*   **Do** use `Text Secondary` (#6B7280) for all non-essential labels to maintain a high-contrast, clean look.
*   **Do** use the INR symbol (₹) as a design element—don't be afraid to make it large and light.

### Don’t:
*   **Don’t** use 100% opaque, 1px solid black or dark grey borders. 
*   **Don’t** use "Card within a Card" layouts unless the inner card uses a glassmorphic blur.
*   **Don’t** use generic system icons. Ensure all icons follow the 1.5px stroke width and outlined style to match the typography weight.
*   **Don’t** use heavy gradients on backgrounds; the "Modern" look comes from clean, flat `background` tones and glass transparency.