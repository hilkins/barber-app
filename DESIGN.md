# Design Direction — Quincy's Barbershop

## Aesthetic: "Barbershop Classique"

A refined, premium barbershop aesthetic. Warm cream backgrounds, near-black charcoal typography, amber gold accents. Feels like a luxury grooming establishment — precise, unhurried, confident.

---

## Typography

| Role | Font | Weight | Usage |
|------|------|--------|-------|
| Display / Headings | **Cormorant Garamond** | 300 (light), 400, 600 | Page titles, section headings, nav logo |
| Body / UI | **Jost** | 300, 400, 500 | Body text, labels, buttons, UI elements |
| Mono | Geist Mono | 400 | Code / data |

**Key rules:**
- Page/section titles: `font-serif font-light` — large, elegant, airy
- Gold italic serif for salon name logo in navbars
- Body text: `font-sans` Jost at 300–400 weight
- Buttons/labels: `font-sans text-xs tracking-widest uppercase`
- Italic serif for subtitles and decorative quotes

---

## Color Palette

```css
/* Brand tokens */
--gold:        oklch(0.715 0.098 78)   /* amber gold — primary accent */
--gold-light:  oklch(0.92 0.04 78)     /* pale gold for subtle tints */
--charcoal:    oklch(0.165 0.005 85)   /* near-black with warm tone */

/* Semantic */
--background:  oklch(0.982 0.006 85)   /* warm cream page background */
--foreground:  oklch(0.165 0.005 85)   /* charcoal body text */
--card:        oklch(0.993 0.003 85)   /* near-white warm card bg */
--muted:       oklch(0.96 0.008 85)    /* light warm gray section bg */
--muted-foreground: oklch(0.50 0.014 78) /* warm medium gray text */
--border:      oklch(0.90 0.012 78)    /* warm separator */
--ring:        var(--gold)             /* focus ring = gold */
--accent:      var(--gold)             /* accent = gold */
```

---

## Signature Motifs

### Gold hairline rule
A short `3rem × 1.5px` gold bar used under titles, above sections.
```html
<div class="gold-rule" />             <!-- centered with mx-auto for titles -->
<div class="gold-rule mx-auto" />
```

### Grain texture overlay
Subtle noise texture on dark/hero sections for depth.
```html
<section class="grain-overlay relative ...">
  <div class="relative z-10">...</div>  <!-- content must be z-10 -->
</section>
```

### Header / Navbar pattern
All navbars (public, admin, barber) use the same charcoal (`var(--charcoal)`) background.
- Logo: `font-serif font-light italic text-xl` in `var(--gold)`
- Nav links: `rgba(255,255,255,0.65)`, hover brightens
- CTA "Réserver" button: gold background, charcoal text

---

## Layout Patterns

### Public navbar
```
[charcoal bg] Quincy's (gold serif italic)   Nos coiffeurs | Réserver (gold btn) | icon
```

### Admin / Barber navbar
```
[charcoal bg] Quincy's (gold serif italic)   link(s)   ← Retour au site
```

### Section headers
```
[serif light title]
[gold-rule]
```

### Hero section (landing page)
```
[charcoal bg + grain overlay]
  eyebrow: "Coiffure · Style · Élégance" (gold, xs, tracking-wide, uppercase)
  H1: "Quincy's" (serif, light, 7xl) + "Barbershop" (serif, italic, 3xl, gold)
  [gold-rule centered]
  subtitle: serif italic, warm white/60
  CTA: gold bg button, uppercase tracking-wide
```

---

## Component Conventions

- **Buttons (primary):** gold bg, charcoal text, `rounded-sm`, `text-sm tracking-widest uppercase`
- **Tabs active state:** gold bottom border `2px solid var(--gold)`, charcoal text, weight 500
- **Tabs inactive:** transparent border, muted-foreground text, weight 400
- **Cards:** `var(--card)` bg, `var(--border)` border, `rounded-sm`
- **Dropdowns (ProfileMenu):** warm card bg, warm border, `rounded-sm`, warm hover state
- **Stats:** large number in serif or sans medium, small uppercase label below
- **Modal/dialog overlays:** `bg-black/30 backdrop`, white card with `rounded-2xl shadow-2xl`

---

## Salon Name

**Quincy's Barbershop**
- Displayed in navbars as: `Quincy's` (just first name, gold italic serif)
- Page `<title>`: `Quincy's Barbershop`
- Hero H1: "Quincy's" large + "Barbershop" gold italic below
