# Don't Believe Me, Just Watch

Short animated scripture films: illustrated Bible pages brought to life, with World English Bible subtitles. This is the companion to [Come and See Bible Companion](https://comeandseebiblecompanion.com).

Plain static HTML, CSS, and JavaScript. There is no build step.

## Cloudflare Pages

- Production branch: `main`
- Framework preset: **None**
- Build command: leave empty
- Build output directory: `/` (the repository root)
- Root directory: leave blank

Then add the custom domain `dontbelievemejustwatch.com`.

Every file in this repo must stay under Cloudflare Pages’ 25 MiB limit. Chapter films are not stored here.

## Add a title video to a volume

1. Put the mp4 and a poster jpg in `assets/video/`. Keep each file under 25 MiB.
2. In `data/films.json`, set that volume’s `video` and `poster` to paths starting with `/assets/video/`.

```json
"the-law": {
  "video": "/assets/video/the-law-title.mp4",
  "poster": "/assets/video/the-law-title.jpg"
}
```

Every volume’s home tile is its cover. The covers in `assets/covers/` are the companion’s volume fronts, named from `data/bible.json`. If a volume has no cover file, the page draws a title card instead.

Leave `video` as `""` and tapping that volume opens its table of contents. With a video set, tapping the volume on the home page plays the title film, with sound and a Skip button, and then opens the contents when the film ends. On a sideways phone the film fills the screen. The home page does not autoplay. Opening a volume address directly shows the contents with no title film.

## Add a chapter film

Host the video somewhere else. Do not commit it to this repo. Then add the chapter in `data/films.json`. Book ids and chapter counts are in `data/bible.json`.

A chapter value can be a URL:

```json
"chapters": {
  "matthew": {
    "1": "https://example.com/films/matthew-1.mp4"
  }
}
```

Or a video and a poster:

```json
"chapters": {
  "john": {
    "3": {
      "video": "https://example.com/films/john-3.mp4",
      "poster": "https://example.com/films/john-3.jpg"
    }
  }
}
```

That chapter becomes a link to its film page, with previous and next chapter links. Any chapter you leave out, or set to `""`, stays **coming soon** and is not a link.

Book order follows the Come and See Bible Companion contents. The Gospels introduction and the Prophecy insert are not books, so they are not listed under Gospels and Acts.

## Font

Spectral is used for the titles, under the SIL Open Font License. The license is `assets/fonts/Spectral-OFL.txt`.
