# Zach & Nono

A personal, mobile-first gallery of shared moments. Photos and album stories form a heart around the opening message. Drag to explore, tap a photo to see it up close, or pinch out to see the whole collection. The gallery uses a locally bundled copy of Newsreader. Its license is in `dist/assets/newsreader-OFL.txt`.

## Open the website

In this folder, run `npm start`, then open http://127.0.0.1:4173. Python 3 is required for the local server. The website itself needs no installation, build step, remote font requests, or external services. Serve the `dist` folder with any static web server; do not open the HTML directly because the album data is loaded as JSON.

- Drag with a mouse or one finger to explore.
- Scroll with a mouse or trackpad in either direction; Shift + wheel moves horizontally.
- Pinch, or Ctrl + wheel, to adjust the zoom.
- Tap any photograph to enlarge it.
- Arrow keys pan; Home returns to the opening message. Escape closes an enlarged photo.
- Reduced-motion preferences remove the animated snap and inertia.

## Edit the words

In `dist/albums.json`, each album has a `subtitle` and each photograph has a `caption`. Albums with longer stories also have a `paragraphs` list; keep its text consistent with the full `subtitle`. The longer stories use nearby text blocks with their own photos between or beside them. A `leadPhotoId` puts a chosen photograph above the title; the first-date story starts with the yellow-jumper picture. Edit those strings and refresh. The opening message is in `dist/index.html`.

The importer changes camera filenames such as `IMG_7608` into “Moment 7608”. Files with generated UUID names use “Memory 01” style captions until you replace them.

## Add a batch of photos

Make a folder for the batch. Inside it, use one folder per album. Match an existing album name to add to it, or choose a new name to create an album. For example:

```text
New photos/
  Food with Nono/
    Dinner in Leeds.jpg
  A weekend in Paris/
    The station.jpg
    Large/
      Our favourite view.jpg
```

From the repository, run:

```sh
python3 -m pip install Pillow
python3 scripts/import_photos.py "/path/to/New photos"
```

You can also put the album folders in `~/Downloads/Nono` and omit the path. For iPhone HEIC/HEIF originals, install `pillow-heif` alongside Pillow. JPEG, PNG and WebP work with Pillow alone.

If you keep loose originals in a folder called `New`, the importer skips exact copies of photos already filed in named albums. Other photos in that folder go into the New album.

Photos directly inside an album use the medium size. The optional `Large`, `Medium` and `Small` folders set the display size and create 640, 480 and 320 pixel previews respectively. Full-size views are capped at 1600 pixels. Both versions respect the original orientation and strip embedded metadata.

Imports append to the gallery, so each batch can contain just the new photos. Reusing the same album, subfolder and filename updates that photo in place and keeps hand-written captions, story text, lead photos, ordering and layout settings. Repeating an identical batch skips encoding. Originals stay in your source folder. Review the gallery with `npm start`, then commit `dist/albums.json` and the changes in `dist/assets/` together.

## Verification

Run `npm run check` and `npm test` for the gallery. The interaction tests cover touch and mouse navigation, tap versus drag, pinch anchoring, returning to one finger after a pinch, cancellation, and an expanded collection of 320 photos across 18 albums.

With Pillow installed, run `python3 tests/test_import_photos.py` to check adding photos and albums, keeping existing content and edited captions, and repeating the same import.

## Publishing

The GitHub Pages workflow validates the site and deploys `dist/` when `main` changes. The repository Pages setting must use GitHub Actions as its source. No build or dependency installation is required.
