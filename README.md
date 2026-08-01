# Overwatch Tally — marketing site

Two-page static site. No build step, no npm — open `index.html` or serve the folder with any static server.

```
index.html      cinematic scroll-driven homepage
pricing.html    tiers, comparison table, FAQ
style.css       all styles (tokens → reset → type → layout → components → sections → utilities → media queries)
script.js       all behavior (Lenis smooth scroll, GSAP scrubbing, telemetry rail, counters, nav, FAQ)
assets/video/   scene posters (real .mp4 renders drop in here)
assets/img/     og.jpg, favicons
```

## Video assets — in place

The three Seedance 2.0 renders are generated and live (1080p H.264, silent, 16:9), each with a real 1920×1080 poster frame extracted from the clip:

```
assets/video/scene-01-dawn-feed.mp4    10s  11.2 MB   + .poster.jpg
assets/video/scene-02-the-measure.mp4  12s   8.5 MB   + .poster.jpg
assets/video/scene-03-the-herd.mp4     10s  11.5 MB   + .poster.jpg
```

On desktop the hero pins and scrubs Scene 1, How It Works scrubs Scene 2, and In the Field scrubs Scene 3; below 900px posters/short loops are used instead. To re-render a clip, overwrite the MP4 + poster pair at the same path — no code changes needed.

**Optional optimization:** the brief targets ≤4 MB web-optimized versions. The masters above work as-is; to compress once ffmpeg is installed:

```bash
ffmpeg -i assets/video/scene-01-dawn-feed.mp4 -c:v libx264 -crf 28 -preset slow -movflags +faststart -an assets/video/scene-01-dawn-feed.web.mp4
```

(repeat per scene, then rename over the originals if the quality holds up).

## Before launch — search for `REPLACE`

Every placeholder is marked with an HTML comment containing `REPLACE`:

- canonical + `og:url` domains (both pages) — currently `overwatchtally.com`
- the four stats-strip figures (`data-stat="placeholder"`)
- the In the Field operation snapshot (head count, sensor count, what changed)
- all tier prices (`$—/mo`) and tier contents
- contact + support emails, social link slots
- `assets/img/og.jpg` is generated placeholder art — replace with a real 1200×630 image
