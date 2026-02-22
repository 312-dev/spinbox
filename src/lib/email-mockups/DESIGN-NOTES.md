# Email Template Design Notes

## Reference Analysis

Studied a set of modern email templates with these key design traits:

### What makes them work

1. **No container border** — content floats freely on the background. No card outlines, no box shadows framing the whole email. This feels more editorial and less "transactional SaaS."

2. **Oversized bold headings** — 28-36px, font-weight 800. The heading IS the design. It dominates the email and communicates the message even if nothing else is read.

3. **Large pill-shaped CTA buttons** — full-width or near-full-width, 18-20px padding, heavy font weight. The button is unmissable and feels tappable on mobile.

4. **Generous whitespace** — 40-56px gaps between sections. Breathing room makes the few elements feel intentional, not crammed.

5. **Minimal footer** — just a line of text and an unsubscribe link. No heavy footer boxes or dark backgrounds.

6. **Typography hierarchy** — only 3 levels: massive heading, medium body, tiny footer. No subheadings, no labels, no visual noise.

7. **Accent badges/tags** — small colored pill badges above headings to provide context ("Playlist Invite", "New Activity").

8. **Bold names in body text** — sender names and key nouns are `<strong>` with a lighter color, making body text scannable.

9. **Gradient accents** — thin gradient lines or gradient buttons add visual interest without adding complexity.

10. **Logo as punctuation, not hero** — logo is small and either at the very top or very bottom. It doesn't compete with the heading.

## Our 3 Mockup Approaches

### Mockup A: "Bold Dark"
- Full dark bg, no card at all
- Logo at top, thin gradient divider below
- 32px bold heading, generous spacing
- Full-width pill CTA button (solid brand blue)
- Closest to the center (dark) template in reference

### Mockup B: "Soft Glass"
- Dark bg with a subtle frosted-glass panel (no hard border)
- Green accent badge above heading
- Brand-blue colored accent on key word in heading
- Structured detail rows (From/Playlist/Members) — editorial feel
- Rounded-rectangle CTA (16px radius, not full pill)
- Closest to the right template in reference

### Mockup C: "Clean Contrast"
- Deepest minimalism — no card, no panel, no glass
- Brand pill tag at very top instead of logo
- 36px heading, the largest — with underline accent
- Gradient CTA button (sky blue → lighter blue)
- Logo at bottom as a sign-off
- Secondary "copy link" below button
- Closest to the left template in reference

## Color Palette Used (Arctic Aurora)

| Token | Value | Usage |
|-------|-------|-------|
| Background | `#081420` | Email body |
| Glass panel | `rgba(17,28,46,0.6)` | Mockup B panel |
| Brand | `#38BDF8` | Buttons, accents, underlines |
| Brand hover | `#7DD3FC` | Gradient end |
| Accent green | `#4ADE80` | Badge in Mockup B |
| Text primary | `#f1f5f9` / `#f8fafc` | Headings |
| Text body | `#94a3b8` | Body paragraphs |
| Text bold | `#cbd5e1` / `#e2e8f0` | Strong text in body |
| Text muted | `#64748b` / `#475569` | Footer, labels |

## Font Stack

Same as app: `-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif`

Logo wordmark uses `letter-spacing: -0.5px` (tight tracking, logo only).
