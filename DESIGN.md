---
name: João Alves
description: A survey sheet of a geophysicist turned data scientist; live contour fields on paper, graphite ink, indigo index lines.
colors:
  paper: "#faf7f1"
  paper-deep: "#f1ece2"
  ink: "#1e2430"
  ink-soft: "#545a66"
  rule: "rgba(30, 36, 48, 0.16)"
  indigo: "#3a2c8c"
  indigo-deep: "#2a1f6b"
  marker: "#f2d44a"
typography:
  display:
    fontFamily: "Bricolage Grotesque, Helvetica Neue, Arial, sans-serif"
    fontSize: "clamp(3rem, 1.9rem + 5.4vw, 6rem)"
    fontWeight: 800
    lineHeight: 0.95
    letterSpacing: "-0.04em"
  headline:
    fontFamily: "Bricolage Grotesque, Helvetica Neue, Arial, sans-serif"
    fontSize: "clamp(2.2rem, 1.7rem + 2.4vw, 3.6rem)"
    fontWeight: 700
    lineHeight: 1.05
    letterSpacing: "-0.03em"
  title:
    fontFamily: "Bricolage Grotesque, Helvetica Neue, Arial, sans-serif"
    fontSize: "clamp(1.6rem, 1.4rem + 1vw, 2.2rem)"
    fontWeight: 700
    lineHeight: 1.05
    letterSpacing: "-0.03em"
  subtitle:
    fontFamily: "Bricolage Grotesque, Helvetica Neue, Arial, sans-serif"
    fontSize: "clamp(1.25rem, 1.15rem + 0.5vw, 1.5rem)"
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: "-0.02em"
  lede:
    fontFamily: "Bricolage Grotesque, Helvetica Neue, Arial, sans-serif"
    fontSize: "clamp(1.25rem, 1.15rem + 0.5vw, 1.5rem)"
    fontWeight: 400
    lineHeight: 1.45
  body:
    fontFamily: "Bricolage Grotesque, Helvetica Neue, Arial, sans-serif"
    fontSize: "clamp(1.02rem, 0.97rem + 0.25vw, 1.15rem)"
    fontWeight: 400
    lineHeight: 1.6
  label:
    fontFamily: "Bricolage Grotesque, Helvetica Neue, Arial, sans-serif"
    fontSize: "clamp(0.84rem, 0.8rem + 0.15vw, 0.92rem)"
    fontWeight: 400
    lineHeight: 1.6
  mono:
    fontFamily: "Spline Sans Mono, ui-monospace, SFMono-Regular, Menlo, monospace"
    fontSize: "0.82em"
    fontWeight: 400
    letterSpacing: "0"
    fontFeature: "tnum"
rounded:
  focus: "2px"
  soft: "18px"
  pill: "999px"
spacing:
  gutter: "clamp(1.25rem, 4vw, 3.5rem)"
  container: "76rem"
  section: "clamp(4.5rem, 10vw, 8rem)"
  section-head: "clamp(2rem, 4vw, 3.5rem)"
  row: "clamp(1.75rem, 3vw, 2.5rem)"
components:
  button-primary:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.paper}"
    rounded: "{rounded.pill}"
    padding: "0.7rem 1.4rem"
    height: "3rem"
  button-primary-hover:
    backgroundColor: "{colors.indigo}"
    textColor: "{colors.paper}"
  button-ghost:
    backgroundColor: "rgba(250, 247, 241, 0.7)"
    textColor: "{colors.ink}"
    rounded: "{rounded.pill}"
    padding: "0.7rem 1.4rem"
    height: "3rem"
  button-ghost-hover:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.paper}"
  button-primary-on-ink:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.pill}"
    padding: "0.7rem 1.4rem"
  button-primary-on-ink-hover:
    backgroundColor: "{colors.marker}"
    textColor: "{colors.ink}"
  filter-chip:
    backgroundColor: "transparent"
    textColor: "{colors.ink}"
    rounded: "{rounded.pill}"
    padding: "0.45rem 1rem"
    height: "2.5rem"
  filter-chip-active:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.paper}"
  tag:
    backgroundColor: "transparent"
    textColor: "{colors.ink-soft}"
    rounded: "{rounded.pill}"
    padding: "0.2rem 0.6rem"
  nav-link:
    textColor: "{colors.ink}"
    typography: "{typography.body}"
  nav-link-active:
    textColor: "{colors.indigo}"
---

# Design System: João Alves

## Overview

**Creative North Star: "The Survey Sheet"**

The site is a field survey printed on warm paper. Still graphite contour lines cover the top of every page, drawn from a static noise field, with every fifth line drawn heavier in indigo as an index contour. The pointer tears the lines apart where it passes, following it directly with no lag, and on the home page a coordinate readout and scale bar give the ground its São Paulo location. Below the field, content sits on the same sheet as rows between hairline rules, the way a map legend or a field log is ruled. The one exception is the home page's auto-rolling project cards.

Density is editorial and calm: one grotesque family set large and tight for headings, generous body leading, long rows with a fixed mono column for dates. Colour is held back so the contour field and the yellow highlighter marks carry the accent. Depth comes only from the paper itself: a deeper paper band, one ink band at the close, and the live canvas behind the text.

The visual rejection the world was built against is the dark-mode "data scientist" template with neon charts and stock gradients. The site is light, printed and measured.

**Key Characteristics:**
- Live contour canvas behind every page head (hero, band, and dark variants), pointer-reactive.
- Warm paper surfaces, graphite ink text, indigo for links and index lines, yellow only as a highlighter.
- One family (Bricolage Grotesque) for everything; Spline Sans Mono only for coordinates, dates and scale figures.
- Content as ruled rows: a 1px ink rule opens a list, hairlines separate its rows.
- Flat sheet: no shadows anywhere.
- Pills for anything you press or filter; 18px soft corners only for figures and the empty-state frame.

## Colors

A warm paper-and-graphite palette with one cool indigo accent and a yellow highlighter used sparingly.

### Primary
- **Index Indigo** (`indigo`): the colour of index contours, text links, the active nav underline, CV list markers, the focus ring, and the primary button's hover fill. It marks what is navigable or structurally important.
- **Deep Indigo** (`indigo-deep`): link hover only.

### Secondary
- **Highlighter Yellow** (`marker`): text selection, the `<mark>` underlay on project results (a hard stop at 58% so it reads as a pen stroke under the lower half of the text), placeholder flags, and, on the ink band only, the stand-in for indigo: index contours, primary button hover, link hover and the focus ring.

### Neutral
- **Survey Paper** (`paper`): the page surface and the text colour on the umber band.
- **Field Umber** (`umber`, #4a3324): the closing band surface on the home page, a warm earth brown.
- **Deep Paper** (`paper-deep`): alternating section bands (selected projects), the scrollbar track, the portrait placeholder.
- **Graphite Ink** (`ink`): body and heading text, contour lines, the primary button, and the 1px rule that opens every list.
- **Soft Graphite** (`ink-soft`): secondary text (descriptions, dates, captions, labels, footer), tag text, the scale bar.
- **Hairline** (`rule`): row separators, section dividers, page-head bottom edge, tag and filter outlines.

### Named Rules
**The Highlighter Rule.** Yellow is a pen, not a paint. On paper it appears only behind ink text (selection, mark underlay, placeholder flag); it is never a text colour on paper and never fills a surface larger than a label.

**The Index Line Rule.** Indigo is the index contour of the interface: links, current location, focus. It is a line colour first; the only place it fills is a primary button on hover.

**The Umber Band Swap.** On the umber closing band, paper becomes the text and button colour and yellow replaces indigo for index lines, hover and focus.

## Typography

**Display Font:** Bricolage Grotesque (with Helvetica Neue, Arial, sans-serif), variable optical size, width and weight
**Body Font:** Bricolage Grotesque (same stack)
**Label/Mono Font:** Spline Sans Mono (with ui-monospace, SFMono-Regular, Menlo, monospace)

**Character:** A single expressive grotesque that goes from a compressed, tight 800 headline down to a relaxed reading text, paired with a quiet mono that only ever speaks in numbers: coordinates, years, date ranges, the scale bar.

### Hierarchy
- **Display** (800, step 4, 0.95, -0.04em): page titles in the hero and page heads, and the closing band headline (max 14ch). The home hero additionally narrows to width 90.
- **Headline** (700, step 3, 1.05, -0.03em): section heads and the home intro statement.
- **Title** (700, step 2, 1.05, -0.03em): project names, prose section heads, CV section heads (with a 1px ink rule under them).
- **Subtitle** (700, step 1, 1.2, -0.02em): CV entry roles, article titles, empty-state heading, contact channel names (600).
- **Lede** (400, step 1, 1.45): the line under a page title, max 34ch in the hero and 46ch in page heads; also the first paragraph of the home intro.
- **Body** (400, step 0, 1.6): running text, held to 60-66ch. Secondary paragraphs drop to soft graphite.
- **Label** (400, step -1): definition terms, filter legends, captions, footer, status text; soft graphite, sentence case.
- **Mono** (400, 0.82em, tabular figures): dates in the left column of ruled rows, the coordinate readout, the scale-bar figure.

### Named Rules
**The Numbers-Only Mono Rule.** Spline Sans Mono sets coordinates, dates and measurements, nothing else. Words are always Bricolage.

**The Sentence Case Rule.** No uppercase tracked labels. Labels are small, soft-graphite sentence case.

## Layout

A single centred container (`container`, 76rem) with fluid side gutters (`gutter`). Page heads and the hero are full-bleed canvases with the text block anchored bottom-left: the hero fills the viewport (between 36rem and 64rem tall), inner page heads take about half (20rem to 30rem) and close with a hairline. Sections stack with fluid vertical padding (`section`) and are separated by a hairline when adjacent; a deep-paper band alternates where a section needs to stand apart.

Inside sections, content is ruled rows. A list opens with a 1px ink rule and each row closes with a hairline. Rows are grids with a fixed left column for the mono date or label (7.5rem for projects and articles, 9rem for about strata, 10rem for contact channels, 11rem for CV entries), then a flexible content column, sometimes a 15rem side column for tags and links. Two-column splits use uneven fractions (5:7 on the home intro, 4:7 on About with a sticky portrait).

Responsive behaviour: at 900px the splits and project rows collapse to one column and project meta runs inline; at 640px the nav becomes a menu that wipes down with a clip-path reveal, all ruled rows stack their date above the content, the facts strip goes vertical with hairlines, and the scale bar hides while the coordinate readout moves to the left gutter.

## Elevation & Depth

The system is completely flat: there is no `box-shadow` anywhere. Depth is conveyed by three things only: the tonal step from paper to deep paper, the single umber band that closes the home page, and the live contour canvas layered beneath the text, with a soft elliptical paper wash (radial gradient from 88% to 0% paper) drawn behind the text block so the headline always reads over the lines.

### Named Rules
**The Flat Sheet Rule.** Nothing floats. If an element needs separation, give it a hairline, a 1px ink rule, or a paper-deep band; never a shadow.

## Shapes

Three corner values and no others in the system. Interactive and taxonomic elements are full pills (`pill`): buttons, filter chips, tags. Framed content, the portrait, uses soft 18px corners (`soft`); project card images use 14px corners on a white ground with a hairline border. Everything else is square and defined by rules rather than boxes. The focus ring is a 2px indigo outline at 3px offset with a 2px radius. Icons are inline SVG line drawings (1.6-1.8 stroke, round caps), and the brand mark is a pair of hand-drawn nested contour rings around a filled point. It is the site's logo; master files live in `assets/logo/` (SVG in ink, paper and indigo, plus transparent 512px and 1024px PNGs).

## Components

### Buttons
Confident pills with a 1.5px ink outline, 600 weight, 3rem minimum height.
- **Shape:** full pill (`pill`), padding 0.7rem 1.4rem.
- **Primary:** ink fill, paper text. Hover fills indigo with paper text.
- **Ghost:** translucent paper fill (70%) so it sits over the contour field, ink text and outline. Hover inverts to ink fill.
- **On the umber band:** primary becomes paper fill with umber text and hovers to yellow; ghost becomes transparent with a 60% paper outline and hovers to paper fill.
- **Motion:** colour transitions 0.25s on the shared ease-out; a trailing arrow icon slides 3px right on hover; press nudges the button down 1px.

### Chips
- **Tags:** quiet pills with a hairline outline, 0.82rem soft-graphite text, no fill. Taxonomy only, not interactive.
- **Filter chips:** hairline-outlined pills (2.5rem tall) whose outline darkens to ink on hover; the pressed state fills ink with paper text. Grouped under a small sentence-case legend with a live count below.

### Ruled Rows (lists)
The system's container. Projects (on the Portfolio page), CV entries, about strata, contact channels and the facts strip all follow it: 1px ink rule on top of the list, hairline under each row, mono date column on the left, title in ink that turns indigo on hover. Project rows end with a semibold result line where the number is underlined with the yellow highlighter. Channel rows carry a diagonal arrow that slides 4px up-right on hover.

### Project Carousel (home)
A full-bleed row of project cards that rolls continuously (38px/s), aligned to the content column on the left. Each card: a 16:10 project image (white ground, 14px corners, hairline border that turns ink with a 3px lift on hover), a meta line (mono year plus topic), a 700-weight title and a short description; the whole card links to the repository. Two small hairline-outlined round chevron buttons sit in the section head beside the Pause pill (outline darkens to ink on hover) and glide the row one card back or forward (0.45s ease-out), as do the keyboard arrow keys; swiping or scrolling by hand also works and auto-roll resumes 2.5s later. A Pause/Play pill stops it; it starts paused with reduced motion. The track is duplicated (hidden from assistive tech) for a seamless loop.

### Portfolio Rows
Project rows lead with a 16:10 project image (12px corners, hairline border) in a 17rem column, then meta, title, description and result, then tags and the GitHub link.

### Scroll Reveal
Sections below the first viewport rise 16px, unblur from 3px and fade in over about 0.5s as they enter view, staggered 40ms between siblings (max 5 steps). Content already on screen at load never hides; with reduced motion nothing hides. The footer on the home page ends with a "Back to top" link (smooth scroll).

### Navigation
Top-right text links (Home, About, Portfolio, CV, Contact) in ink at 500 weight, on a solid paper header bar closed by a hairline so contours never run behind them. Hover and the current page draw a 2px indigo underline that grows from the left (0.35s); the current page link is also indigo. Below 640px a "Menu" button with a three-line icon reveals a paper panel with large 600-weight links, closed by a hairline.

### Contour Field (signature)
Rendered by the vendored contour-field library (MIT, Alex Gordienko, `js/vendor/contour-field.js`), configured in `js/contours.js`. Each section gets one continuous Gaussian elevation field built from a few rotated, anisotropic hills, traced with marching squares into a static SVG, so lines never cross. Lines are dimmer far from peaks, and hills are placed away from headline areas so text sits over faint terrain. Every fifth level is an index contour (heavier, slightly stronger). On devices with a fine pointer, a canvas takes over on first hover: a Gaussian hill (sigma 85) eases up under the cursor, new rings bloom around it while distant lines hold still, and nearby lines tint towards the accent colour. Touch and reduced-motion visitors keep the static SVG.
- **Hero** (home): ink lines, indigo tint, 34 levels, four hills weighted to the upper right; coordinate readout and scale bar.
- **Band** (inner page heads): paper lines with a yellow tint on a deep earth-tone band per page: moss #34422f (About), slate #253447 (Portfolio), oxblood #552826 (CV), teal #1d4440 (Contact); 26 levels, three hills.
- **Dark** (closing band): paper lines on umber with a yellow tint, 28 levels.
- **Behaviour:** the field is rebuilt to the section's exact size on resize (world width 720 to 1440 units).

## Do's and Don'ts

### Do:
- **Do** open every page with a contour field: hero on home, band on inner pages, dark on the umber band.
- **Do** build lists as ruled rows: 1px ink rule on top, hairline between rows, mono date column at a fixed width on the left.
- **Do** keep text links indigo with a 1px underline at 0.22em offset that thickens to 2px on hover.
- **Do** underline a concrete result figure with the yellow highlighter (`<mark>`, hard stop at 58%).
- **Do** use the single ease-out curve for all transitions and keep entrance motion to the one orchestrated hero moment.
- **Do** swap indigo for yellow and dark for paper on the umber band.

### Don't:
- **Don't** add shadows; separation comes from hairlines, ink rules and paper-deep bands.
- **Don't** set words in Spline Sans Mono; it is for coordinates, dates and measurements only.
- **Don't** use yellow as text on paper or as a large fill.
- **Don't** wrap content in floating cards outside the home project carousel; elsewhere the only framed box is the portrait.
- **Don't** introduce uppercase tracked labels above headings.
- **Don't** reach for a dark theme with neon chart colours; the sheet is paper.

## Institution Logos

USP, ANP and Itaú logos (`assets/orgs/`) sit inline before the organisation name in CV entries and the About timeline, at 1.35rem tall, decorative (empty alt) because the name follows as text.

## Languages

English pages live at the root and Brazilian Portuguese pages in `pt/`, generated by `python3 tools/build_pt.py` from the English pages (rerun it after any English edit). An inline head script sends Portuguese-language browsers to `pt/` and honours a saved choice; the header's EN | PT pill (ink fill on the current language, each option led by a small inline-SVG US or Brazil flag, 18×12px with a hairline outline) saves the choice in localStorage. The CV page offers two downloads as ruled rows (Industry CV, Academic CV), each ending in a round download icon; the Portuguese page serves the Portuguese industry PDF and labels the academic one as English-only. Each page declares `hreflang` alternates.
