# Wine page design: principles, standards and page styles

How B&M wine pages should look and read, so every page we build is consistent, fast and beautiful, whoever
builds it (B&M staff, the AI writer, or a developer adding a style). Written December 2026, when Jens asked for
picture-led pages that tell the winery's story, and a portfolio of looks for each winery to pick from.

The private portfolio shows every style side by side: `/winery-tests/styles` (with the private key, or a B&M
staff login).

## 1. Principles (from research)

The evidence is summarised in the project's research notes (December 2026). What it means for a page:

1. **The wine comes first.** In the one real-world study of wine tap pages, 63% of visitors never scrolled past
   the first screen, and a visit lasted about 18 seconds. Shoppers' must-haves were grape, region and style. So
   the first phone screen always shows: the bottle, its name, the grape, region and vintage, a food pairing,
   "tastes like", and the price. Product stories beat brand stories, so the winery's story comes second.
2. **Then the winery's story, told with real people and real places.** Short chapters, each one photo and
   40 to 60 words, about 300 words in all. Order, where the winery's site has them: the place and how it is
   farmed (sustainability matters to almost half of these shoppers), the people (named, with faces), how this
   wine is made, the history.
3. **Pictures do the work.** People look at real photos of people and places and ignore decoration. Every
   style is built around the winery's own photos: a wide photo of the place at the top, one photo per story
   chapter, a short photo wall. Photo rows: 5 photos or fewer, the next one peeking in, never moving on their
   own.
4. **Premium means quiet.** Muted colours, simple layouts, serif type and lots of space read as higher
   quality. Loud contrast and gimmicky "fun" touches read as cheap. Dark looks helped red wines only.
5. **Video is optional.** Few people press play. Videos sit low on the page, load only when tapped, and never
   carry information that isn't also in words.
6. **One sign-up, after the wine facts.** Few fields, a clear reason (news, new releases, invitations), never a
   discount that undercuts the shops selling the bottle.
7. **A little story at the age check.** The age check shows a photo of the place and one line of the winery's
   story; that made shoppers rate both the wine and the winery higher in a 2024 study.
8. **Fast on a phone over cellular.** One large photo at the top (loaded first), everything else loads as you
   scroll. No video autoplay, no animation libraries, no web fonts beyond the two we have.

## 2. Content standards for a wine page

Everything comes from the winery's own website (CLAUDE.md, "Pictures" and the AI rules in
`src/lib/ai/winery.ts`), and the winery approves every word and picture at Publish.

| Part | Standard |
| --- | --- |
| Top | Bottle photo (never cropped), cut out of its background so it stands on the page by itself; wine name, region line, price exactly as the winery's site shows it, bottle sizes |
| The wine | One short line that sums it up, the site's description, flavours (up to 10), Grape, Vintage, Region, Food pairing; alcohol, awards and rating only as the winery's own site shows them for this vintage |
| Our story (`winery-story`) | 2 to 4 chapters, 40 to 60 words each, one photo each, real names and places, a one-line intro |
| Photos (`photos`) | Up to 5 more photos of the place and its people: vineyard, harvest, cellar, tasting room, food. No bottle shots, logos or people who might be under 25 |
| Our wines (`family`) | The winery's other wines or brands as buttons, under the picture of the winery |
| Come visit (`visit-us`) | Opens with one photo of the tasting room, terrace or guests from the visit page; address, hours and tastings exactly as the visit page shows them; map loads only when tapped |
| Links (`site-links`) | Up to 12 useful pages of the winery's site, in its own menu order and words |
| Sign-up | "Register this bottle", one sentence on news and invitations, first name and email |

Never on a page: reviews or review quotes, discounts or sales, health claims, anything aimed at under-21s,
pictures from any site other than the winery's own.

### Picture standards (Dec 14 2026)

The AI picks pictures by their web address and description without seeing them, so every copied picture is
looked at by the server before it goes on a page (`src/lib/ai/picture-checks.ts`):

- **Big enough**: at least 480 pixels on its long side, so it is sharp on a phone.
- **A photo, not a graphic**: no logos, icons or illustrations (mostly see-through, or very few colours), and no
  thin banner strips (wider than 3.2 to 1, or taller than 2.2 to 1).
- **No bottle shots** in the story, photo wall or visit: the page already shows the bottle. An open-source
  model finds the main subject; one tall, solid, bottle-shaped object on a plain background is skipped.
- **No repeats**: a picture that looks the same as one already on the page is skipped.
- **Faded edges**: website photos that fade into the page (see-through edges) have the fade cut off and are put
  on white.
- **The bottle**: its background is taken away by the same model (`src/lib/ai/bottle-cutout.ts`), so it stands
  on the page's own colour or photo. Only the background goes: the bottle, its label and colours stay exactly
  as the winery photographed them. The cut-out is checked (one clear object, clean edges, bottle-shaped, not a
  scene); if any check fails, the original photo stays. The editor shows "Bottle on its own / Original photo"
  so the winery can switch back.

A person still glances at each test page's pictures before it is shown to anyone: the checks catch the common
mistakes, not a wrong caption.

## 3. The page styles

Every style draws the same content (`LandingContent`) from the same page model; only the look changes, so a
page can switch style at any time without losing anything. The list, with names and descriptions for staff, is
`src/lib/page-styles.ts`.

| Style | Look | Suits |
| --- | --- | --- |
| **Classic** | The bottle on the brand's colour, tidy white cards below | Any wine, every other market (clothing, beauty, electronics), wineries without many photos |
| **Estate** | Light and airy; a big vineyard photo across the top, the bottle in front, the story in large photos | Most wineries; family estates with a vineyard and a tasting room |
| **Cellar** | Dark and dramatic but quiet; the bottle lit in a pool of light, gold hairlines, cinematic photos | Red wines and premium bottles (about $40 and up); not whites or rosé |
| **Journal** | A wine magazine: nameplate, huge cover line, numbered chapters, drop caps, captions, a pull quote | Wineries with a long history or a strong founder or family story |
| **Postcard** | Bright and swipeable: a tall photo card, chunky fact tiles, rows of photo cards to swipe | Everyday, fun and younger-audience wines: rosé, sparkling, cans |

### Estate
- Hero: the place photo fills about half of the first screen and fades into a warm ivory page; brand name or
  logo over it; the bottle stands in front of the photo's lower edge with a soft shadow. Without a photo, a
  sunlit field with gentle hills in the brand's colour.
- First screen: region, price and sizes, then a 2x2 "essentials" grid with hairlines and "Tastes like" in
  italics, then the two buttons and "Contact us".
- Type: Fraunces at its large optical size for headings, Inter for reading.
- Colour: warm ivory, dark warm ink; the brand colour for headings and small labels (darkened automatically
  when too pale to read); the accent for the main button.
- Sections are open "chapters", not boxes: a small label with a thin rule, a big serif heading, lots of space.
- Jump links: soft pills in a row that scrolls sideways and sticks under a frosted bar.
- Story: each chapter's photo large, alternating full width, bleeding off the right, then the left.
- Photos: a swipe row with the next photo peeking in, with captions. Our wines: a list with hairlines and
  round arrows. Links: a two-column list. Visit: on a lightly tinted panel.
- The sign-up comes straight after "The wine".

### Cellar
- Colour: a near-black page with a little of the brand colour mixed in, ivory text; the accent becomes a
  "lit gold" (always light enough to read on dark), used only for hairlines, labels, the price, icons and the
  main button.
- Hero: the bottle in the centre with a soft glow, a pool of light and a floor shadow; the place photo blurred
  and darkened far behind; the brand name in spaced capitals between fine rules.
- First screen: name, italic line, price between hairlines, size chips, the essentials as a ruled list, a
  solid gold button and an outlined one.
- Sections have no boxes: a rule with a tiny diamond between sections, a small gold label over a serif heading.
- Jump links: "On this page" as a two-column ruled list, like a wine list.
- Story: each chapter a full-width photo fading into the dark with its caption in italics over it.
- Photos: a swipe row of tall photos. Our wines: the winery photo darkened with the title over it, then a
  ruled list. Sign-up: a softly lit panel inside a double gold border.

### Journal
- Masthead: the brand set like a magazine nameplate over a thin double rule, with a dateline (region ·
  vintage).
- Cover: the place photo edge to edge with an italic caption and "From {brand}"; the bottle rises over it;
  the wine name as a huge cover line, the one-line summary as an italic deck.
- First screen: a ruled "The essentials" box (price, grape, region, vintage, pairing, tastes like, sizes), one
  solid and one outlined button.
- Type: Fraunces for headings and reading, Inter only for small labels and the form.
- Colour: paper tinted toward the brand colour, near-black ink, one brand colour for kickers, rules, chapter
  numbers and drop caps (the accent is used if the brand colour is too pale).
- Chapters: big numbers 01, 02…, a small-caps kicker, a serif heading, a drop cap on the first paragraph.
- Jump links: a numbered "On this page" contents list with dotted leaders.
- Story: photos alternate full width and inset in a ruled frame, each with a caption; a pull quote between
  chapters. Photos: one large, two small, captioned. Our wines: an index with dotted leaders. Visit: an
  "If you go" box. Sign-up: a double-ruled "subscription card".

### Postcard
- Hero: a tall card with 28px corners; the place photo fills the top with the bottle standing in it; it fades
  into a solid block of the brand colour holding the name, region, the price as a pill and size pills. Without
  a photo, the brand colour with a soft postmark pattern.
- Type: Inter at heavy weights with tight tracking; one touch of soft italic serif on "Tastes like".
- Colour: white page; the brand colour and accent as solid blocks and soft tints, with text colours worked out
  from how light each brand colour is.
- First screen: the one-line summary, a 2x2 grid of fact tiles, "Tastes like" chips, two big pill buttons.
- Jump links: a sticky, sideways-scrolling row of icon chips.
- Story: a row of tall photo cards (the next one peeking in), each marked "1 / 3"; the heading has a "Swipe"
  hint. Photos: a row of square photos. Our wines: a row of tinted tiles with arrows. Links: pill buttons.
  Visit: a tinted card with the map, and tastings as small cards to swipe.

### Classic
The original page (since October 2026): the bottle on a gradient of the brand's colour, big buttons, a
"Jump to" grid of icon buttons, and white cards on a tinted page.

## 4. Picking a style

- Default for a new winery: **Estate**.
- Red wine at about $40 or more, or a reserve bottling: **Cellar**.
- A famous history or founder (a winery founded in the 1800s, a family in its third generation): **Journal**.
- Rosé, sparkling, cans, or a playful brand: **Postcard**.
- Few or no photos on the winery's site, or not a wine: **Classic**.

B&M staff pick the style on the "Build all their wines" page (every page of that batch starts in it), and it
can be changed on any page in the editor (Step 5, "Page style").

## 5. How it is built

| Piece | File |
| --- | --- |
| The list of styles (ids, names, descriptions, swatches) | `src/lib/page-styles.ts` |
| The page's style: `theme.style`; the place photo: `hero.backdropUrl` (optional) | `src/lib/landing.ts` |
| Everything a style needs, worked out once (sections to show, buttons, jump links, wine essentials, place photo, all photos) | `src/components/landing/page-model.ts` |
| Shared building blocks (section bodies, certificate, links, photo mosaic) | `src/components/landing/parts.tsx` |
| Classic, and the switch to the other styles | `src/components/landing/landing-view.tsx` |
| The picture-led styles | `src/components/landing/styles/<style>*.tsx` |
| The style picker in the editor | `src/components/landing/style-picker.tsx` |
| The AI writer's story chapters, photo wall and visit (with their pictures from the winery's own site) | `src/lib/ai/winery.ts`, `src/lib/ai/site-photos.ts` |
| Picture checks, and the bottle cut-out (`hero.imageCutout`, `imageOriginalUrl`, `imageCutoutUrl`) | `src/lib/ai/picture-checks.ts`, `src/lib/ai/bottle-cutout.ts`, `src/lib/ai/hero-cutout.ts` |
| The five test wineries' stories, and their page styles | `src/lib/winery-tests/*.json`, `TEST_STYLES` in `src/lib/winery-tests/index.ts` |

The place photo at the top of the picture-led styles is `hero.backdropUrl` if set, otherwise the picture of the
winery above its family of wines, otherwise the first story photo. It isn't repeated further down the page.

### Adding a style
1. Add its id, name, tagline, "suits", what shoppers notice and three swatch colours to `PAGE_STYLES`.
2. Write `src/components/landing/styles/<id>.tsx` exporting a component that takes `{ m: PageModel }`, and add
   it to `STYLE_PAGES` in `styles/index.ts`.
3. It must show everything Classic shows: the "You tapped the sticker" pill, logo or brand name, the bottle,
   price and sizes, the wine essentials, the quick buttons and "Contact us", the Genuine product certificate
   (all three states), jump links to every section and the sign-up, every section type in `landing.ts`, the
   sign-up form, the "Tap the sticker any time" note and the footer; and in the editor preview, the "needs
   review" marks and the "Picture from your website" labels.
4. It must still look good with no photos at all, with a pale and a dark brand colour, a 70-character wine
   name, and no price. Check it on `/winery-tests/demo?style=<id>` (add `&draft=1` for the editor preview and
   `&primary=…&accent=…` for other colours) and on a test winery page.
5. Server component only, CSS and inline SVG only, the first photo loaded first and the rest lazily, text
   contrast AA, touch targets at least 44px.
