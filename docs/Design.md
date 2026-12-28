---
tags:
  - yallamanga
  - design
updated: 2026-12-27
---

# Design

**Soft poster with a fading cover.** The person picked the middle of three pitches (Pop poster), asked for it simpler and softer, then asked for the right one's (Night shelf) fading cover and display to be worked in.

Shapes follow **Luma** from [shadcn/ui](https://ui.shadcn.com) (MIT). Kuma is the layout reference; its branding and artwork are never copied.

**Three colors only: ink, cream paper and one soft red.** The look follows the phone unless Light or Dark is picked at the top of You. All values are tokens at the top of `css/app.css`.

| Role | Light | Dark |
|---|---|---|
| Page | `#f8f3e6` | `#0f0e0c` |
| Card, sheet | `#fffbf2` | `#1b1916` |
| Control on a sheet | `#f0e8d6` | `#292621` |
| Text | `#1d1a17` | `#f8f3e4` |
| Second text | `#6b6353` | `#a9a192` |
| Main button | ink | cream |
| Red fill (progress, badge, held word) | `#f4715c` | same |
| Red text and icons | `#c2331f` | `#ff8672` |
| Raccoon card | `#f69783` | `#f08a76` |

Exceptions: site logos, the colored word parts, and whatever is inside people's own books.

- Type: **Baloo 2** (rounded, 700) for screen titles, book titles on Home, card headings and rank numbers. System font or Inter for everything else.
- Home: the current cover fills the top and fades into the page, title over the fade, one button. The first page is used so it stays sharp.
- One soft red card on a screen at most, and the raccoon lives there.
- No tilts, thick outlines, action lines or doodles. That was too styled.
- The manga reader is always black with dark controls. Books follow the chosen look.
- **Motion:** everything arrives on a long ease (.34s) and leaves quickly (.2s), sheets, dropdowns, reader, study and messages alike. A cover grows into its page or title and shrinks back on leaving (`js/motion.js`). Tabs come in from their own side, pages glide in from the side they were turned from. Only a fade when the device asks for less motion.
- **Dropdowns** are the app's own (`js/menu.js`), never the browser's. The real select stays underneath and keeps the value.
- Delete never sits on a list row.
- Site logos are the sites' own marks from `simple-icons`, unchanged. Never draw one. Bangumi shows initials.

## Mascot
**The Sneak**, a raccoon who steals words. Chosen after several tries that "looked AI". Taken from the person's own references: a chibi cat in a hoodie, an ink wanderer, a chibi girl sticker.

- Big head, small body, dark hoodie. **Sharp face, sly rather than cute:** wedge head, pointed cheek fur, mask slanting out to the edges, white brow stripes, half-shut eyes, whiskers, spiky tuft, smirk. No blush. The round, cuter face was turned down.
- Thin brown pen lines that lift and leave gaps. Flat color, one shade.
- Never: mirrored stock-art faces, circle hands, thick ink with lots of props, dot shading.
- Poses in `img/`: sneak (Home), read (Vocab, Discover, first run, loading), got (word saved, cards done), nap (all caught up), empty (no words, no results, empty shelf), face (You, app icon). One raccoon on screen at a time where possible.
- Drawn by `tools/mascot/` in the source zip. No name yet.

Earlier looks: heavy ink and paper; then dark with hand lettering and doodles.

New screens: [[Build a new screen]].
