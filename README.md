<p align="center">
  <img src="public/favicon.svg" width="72" height="72" alt="">
</p>

<h1 align="center">PDFPip</h1>

<p align="center">
  Free PDF and image tools that stay on your device.<br>
  Everything runs in your browser, so your files are never sent anywhere.
</p>

<p align="center">
  <a href="https://siddichandu02.github.io/pdfpip/"><strong>Open PDFPip</strong></a>
  &nbsp;·&nbsp;
  <a href="https://siddichandu02.github.io/pdfpip/#/privacy">How privacy works</a>
  &nbsp;·&nbsp;
  <a href="https://siddichandu02.github.io/pdfpip/#/faq">Questions</a>
  &nbsp;·&nbsp;
  <a href="CONTRIBUTING.md">Contributing</a>
  &nbsp;·&nbsp;
  <a href="docs/ARCHITECTURE.md">How it's built</a>
  &nbsp;·&nbsp;
  <a href="CHANGELOG.md">Changelog</a>
</p>

<picture>
  <source media="(prefers-color-scheme: light)" srcset="docs/media/home-light.png">
  <img src="docs/media/home-dark.png" alt="The PDFPip home page: a big headline, a drop area for a file and a short animated story of a file staying on the device.">
</picture>

## Twenty-six tools, all on your device

| PDF                                                                 | Images                                                                        |
| ------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| **Merge PDF**: join PDFs in the order you choose                    | **Compress image**: smaller JPG or WebP with a live before and after          |
| **Split PDF**: extract pages, split into parts or split every page  | **Convert image**: HEIC, PNG, WebP, JPG or GIF to JPG, PNG or WebP            |
| **Rotate pages**: turn pages and drop the ones you do not need      | **Resize and crop**: passport, Instagram, LinkedIn and more, or your own size |
| **Sign PDF**: draw or type a signature and place it exactly         | **Remove EXIF**: see what a photo gives away, then strip it                   |
| **Compress PDF**: three levels, never hands back a bigger file      | **Images to PDF**: one page per photo, upright and with margins               |
| **Organize PDF**: move, copy and mix pages, add blank ones          | **Image to text**: read the words in photos, in nine languages                |
| **Add page numbers**: six spots, five styles, skip the cover        | **QR code maker**: links, text and Wi-Fi, with your colours and logo          |
| **Watermark PDF**: words or a logo, any angle, centred or tiled     | **Watermark image**: your name or logo on a whole batch of photos             |
| **PDF to images**: each page as a PNG or JPG, at 72, 150 or 300 dpi | **Collage maker**: up to 12 photos on one page, with gaps you can drag        |
| **Extract images**: the photos inside a PDF, as they were stored    | **Screenshot beautifier**: a browser or phone frame on a colourful background |
| **Edit PDF metadata**: change the title and keywords, or wipe them  | **Colour palette**: the main colours of a photo, as hex, CSS or Tailwind      |
| **Fill PDF form**: type on the page, tick boxes, flatten            | **Favicon maker**: favicon.ico, app icons and the manifest from one logo      |
| **Redact PDF**: black boxes that delete what they cover             | **Images to GIF**: photos into an animated GIF, at the speed you pick         |

Details for each tool are [further down](#tools).

## A story instead of a spinner

While a file is being worked on, Pip, a folded paper fox, acts out the job with a few paper
helpers: pages get stirred into a jar for Merge, a loaf of pages gets sliced for Split, a
suitcase gets sat on for Compress. Every scene is drawn in 3D (three.js) and Pip really holds
its tools: a spoon, a marker, a quill, a magnifying glass. The progress bar follows the real
steps (reading, working, saving), and when it is done the card turns over to show the download.
Without WebGL, or with reduced motion turned on, the same story plays as a calm 2D scene. All
of them can be watched without a file in the
[Pip lab](https://siddichandu02.github.io/pdfpip/#/lab/pip).

<table>
  <tr>
    <td width="50%"><img src="docs/media/merge-story.gif" alt="Merging two PDFs: Pip stands on a stool and stirs a tall glass jar with a wooden spoon while paper helpers toss the pages into the bubbling liquid. The progress bar walks through reading, joining and saving, then the card flips to show Your PDF is ready with a Download button."></td>
    <td width="50%"><img src="docs/media/redact-story.gif" alt="Redacting a PDF: Pip holds a marker and draws a black bar over each line on an easel while a helper sweeps the scraps into a bin. The progress bar walks through opening, blacking out and clearing what was underneath, then the card flips to show Your redacted PDF is ready."></td>
  </tr>
  <tr>
    <td>Merge: Pip stirs your pages together in a jar.</td>
    <td>Redact: Pip blacks out each line, then the scraps go in the bin.</td>
  </tr>
</table>

<table>
  <tr>
    <td width="60%"><img src="docs/media/split.png" alt="Split PDF in light mode: three mode cards with Split into parts picked, ranges 1-3, 4-6, 7-8, a You will get preview of three files and the page grid coloured by the file each page goes to."></td>
    <td width="40%"><img src="docs/media/phone-home.png" alt="The home page on a phone: the headline, the drop area with the 3D Pip juggling pages, and the story of what happens to a file."></td>
  </tr>
  <tr>
    <td>Split PDF shows the files you will get before you press the button.</td>
    <td>Every tool works on a phone too.</td>
  </tr>
</table>

## Why

Most "free" online PDF and image tools send your files to a server to do the work. PDFPip
processes them locally, in your browser, using Web Workers. Your files are never sent anywhere, and
there are no analytics, no trackers and no third-party requests at runtime. Fonts are self-hosted.

|                         | PDFPip                                                 | A typical online PDF site                |
| ----------------------- | ------------------------------------------------------ | ---------------------------------------- |
| Where your files go     | Nowhere. They are read and changed in your browser     | Sent to the site's servers               |
| Works with Wi-Fi off    | Yes, once the page has loaded (or installed)           | No                                       |
| Account                 | None                                                   | Often needed for bigger files            |
| Daily limits            | None                                                   | Often a few tasks a day on the free tier |
| Size limits             | Your device's memory (200 MB per PDF, 50 MB per photo) | Set by the plan you pay for              |
| Watermark on the result | Never                                                  | Sometimes on the free tier               |
| Ads and trackers        | None, not even analytics                               | Common                                   |
| Source code             | Open, MIT licensed                                     | Closed                                   |
| Price                   | Free                                                   | Free tier, paid plans                    |

The [privacy page](https://siddichandu02.github.io/pdfpip/#/privacy) shows the trip a file takes
(all of it on your device), a live reading of every request the page has made, and the few
settings kept in your browser, with a button to forget them. There is also a
[questions page](https://siddichandu02.github.io/pdfpip/#/faq) and an
[about page](https://siddichandu02.github.io/pdfpip/#/about) with the open source credits.

## Tools

- **Merge PDF**: join PDFs in the order you choose.
- **Split PDF**: three ways to cut a PDF. Extract pages into one new PDF, split into parts (your own ranges, every N pages or N equal parts, zipped), or split every page into its own PDF. A live preview shows each file that will come out, and pages on the grid take the colour of the file they go to.
- **Rotate pages**: turn pages and drop the ones you do not need.
- **Organize PDF**: every page of one or more PDFs on one board. Drag pages into any order (hold a page on a phone), copy them, turn them, remove them, or add blank pages anywhere. Pages from different files carry a coloured letter, so mixing two PDFs page by page stays easy to follow. Keyboard: Shift + arrows move a page, D copies, B adds a blank page, R turns, Delete removes, Ctrl + Z undoes.
- **Add page numbers**: put numbers in any corner or the middle of the top or bottom edge, as 1, Page 1, 1 of 9, Page 1 of 9 or roman numbers, in three sizes. Pick the first number and leave a cover page clean. A live preview with a magnifier shows the real page with its number before you save. Pages saved sideways get level numbers too.
- **Watermark PDF**: lay words (CONFIDENTIAL, DRAFT or your own) or a picture such as a logo over every page. Pick the colour, how strong it is, its size and its angle on a small dial, and place it once in the middle or tile it across the page. The live preview draws exactly what gets saved.
- **PDF to images**: save every page, or only the pages you tap on the contact sheet or type (like 1-3, 5), as PNG or JPG. Pick Screen (72 dpi), Standard (150 dpi) or Print (300 dpi); each choice shows the real pixel size of your page. One page comes back as a single picture, more come in a ZIP with names that sort in page order.
- **Extract images**: pull out the photos and pictures inside a PDF. Every picture shows on a light table with its size and the pages it is on; tap one to leave it out, and tiny ones like icons and lines are skipped unless you ask for them. Photos stored as JPEG come out byte for byte, with nothing re-saved, and other pictures are saved as PNG (see-through parts stay see-through). A picture used on several pages is saved once.
- **Edit PDF metadata**: see and change what a PDF says about itself: its title, author, subject and keywords, plus the apps that made it, the dates and any extra entries other apps left behind. A folder label on the side shows the result as you type. "Remove all" saves a clean copy with nothing left inside. The old values are deleted from the file, not just hidden, and the hidden XMP copy of the details goes too. The pages themselves are not touched.
- **Fill PDF form**: type straight onto the page, or fill the form in as a list (easier on a phone). Text boxes, tick boxes, radio buttons, drop-downs and lists all work, "Next empty field" takes you through what is left, and a pencil shows how far along you are. Then lock the answers in, which turns them into plain page content (flattening), or keep the form fillable. Adobe-only (XFA) forms and letters outside the Western alphabet are not supported yet, and totals a form works out by script are not updated.
- **Redact PDF**: drag black boxes over names and numbers, cover a word everywhere it is written, or cover whole pages. Each covered page becomes a picture with the boxes painted into its pixels, and its old text, pictures, links and fields are deleted from the file, along with document details, bookmarks, attachments, scripts and reading tags, which can repeat what was covered. Other pages keep their text. Covered pages can no longer be searched or read aloud, and words inside scans have to be boxed by hand.
- **Images to PDF**: one page per image, A4, Letter or sized to the photo, with margins.
  Phone photos are turned upright using their EXIF orientation.
- **Sign PDF**: draw or type a signature, drag it into place on one page or all of them. Zoom
  in up to 400% (buttons, Ctrl + scroll or a pinch) to line it up exactly with the signature line;
  the page is redrawn sharply at every zoom and a magnifier follows the signature while you drag.
- **Compress PDF**: three levels, from a lossless tidy-up to re-saving large photos as smaller
  JPEGs. Shows the size before and after, and never hands back a bigger file.
- **Compress image**: a quality slider, JPG/WebP output and size presets, with a live before
  and after view of your own photo. Several photos come back in one ZIP, and camera and
  location details are left out of the new copies.
- **Convert image**: HEIC, PNG, WebP, JPG or GIF to JPG, PNG or WebP. iPhone HEIC photos are
  decoded in the browser too (the decoder, heic2any, is bundled with the site and only loads
  when a HEIC photo is added). Several photos come back in one ZIP.
- **Resize and crop**: passport, Instagram, story, LinkedIn banner, profile photo and YouTube
  sizes, or your own numbers. Drag or pinch the photo under the frame (arrow keys work too) to
  choose what stays, or keep the whole photo and just scale it. Warns when a photo is too small
  for the size and would look soft. Add several photos to cut them all to one size: each is
  centred, and a strip of previews lets you move the frame on any of them.
- **Remove EXIF**: see what a photo gives away before you share it (where it was taken, when,
  whose it is, the camera, the apps that edited it) on a small globe and a plain list, then
  strip all of it. JPG, PNG and WebP are cut losslessly, so every pixel stays the same and the
  photo keeps its colour profile and stays upright. HEIC is saved as JPG. The cleaned photo is
  read again on the device to check nothing is left.
- **Watermark image**: your name (in any language, in three fonts) or your logo on a whole batch of
  photos, at full size. Drag it anywhere or tile it across. Auto colour picks white on dark photos and
  ink on light ones, a logo's white background can be made see-through, and a film strip shows every
  photo with its mark before you save.
- **Collage maker**: up to twelve photos on a square, portrait, story or wide page. The first layout crops
  as little as it can; others are grids or one big photo. Drag a photo onto another to swap them, drag the
  gaps to resize, zoom in, pick spacing, corners, printed-photo borders and a background. Saves JPG or PNG
  up to 4800 pixels.
- **Screenshot beautifier**: put a screenshot in a light or dark browser window (with your own address in
  the bar) or a phone, on one of six soft colour blends, a plain colour, a blur of the screenshot itself
  or nothing at all. Set the padding, corners, shadow and picture shape (snug, square, 4:5 or 16:9); the
  preview is drawn by the same code that saves the file. Saves PNG or JPG at the screenshot's own size or
  double.
- **Colour palette**: find the 3 to 12 main colours of up to eight photos, worked out in a colour space
  that matches how eyes see, with a ring on the photo where each colour sits. Click a chip to copy its hex
  code; see RGB, HSL and whether text on it passes WCAG contrast. Click the photo to pick any other colour
  (or type a code), sort by amount, lightness or hue, leave out white and black, and copy the palette as
  CSS variables, a Tailwind config, Sass or JSON. Saves a zip with a palette card PNG and all four files.
- **Favicon maker**: turn a logo into every icon a site needs: favicon.ico (16, 32 and 48 pixel pictures
  inside), 16 and 32 pixel PNGs, the 180 pixel Apple touch icon, 192 and 512 pixel Android icons and a
  maskable icon that keeps to Android's safe zone. Show the whole picture or fill the square, set padding,
  round the corners into a circle and pick a background. The preview shows the icon in a browser tab, on
  iPhone and Android home screens and at every size, with the 16 pixel one up close. The zip also has
  site.webmanifest and the tags to paste into your page's head.
- **Images to GIF**: turn up to 60 photos into one animated GIF, in the order of the list. Set the speed
  (0.05 to 2 seconds a frame), play forever, three times or once, bounce back to the start, and pause on
  the last photo. Photos show whole on a background of your choice or fill the frame, at 320, 480 or 720
  pixels on the long side. "Smooth colours" adds a fine grain so skies and skin do not band in the 256
  colours a GIF frame holds. A live preview plays it exactly as it will be saved, with a film strip of
  every frame.
- **Image to text**: read the words in photos and screenshots in English, Spanish, French, German,
  Italian, Portuguese, Dutch, Polish or Hindi, up to three at a time. Turn sideways photos first,
  then check the result next to the photo: click a word to find it in the text, and doubtful words
  are marked. Copy it or save it as a text file, with the photo's line breaks or as paragraphs. The
  reader and its language packs come from this site, are downloaded the first time you use them and
  work offline after that.
- **QR code maker**: a link, any text or a Wi-Fi network becomes a code you can shape, colour and put
  a logo in. Every code is test scanned on the device while you design it and again before you save
  it as PNG and SVG. The words themselves are in the code: no short links, so it never expires and
  nobody counts the scans.

Compress image, Convert image, Resize and crop, Remove EXIF and Watermark image all take batches. The results come
back in one ZIP, and the finished card lists each file with its own save button for when you only need one or two.

Every image tool opens iPhone HEIC photos, decoded on the device. Compress image saves them as
JPG, and Images to PDF puts them on the page as JPEG so the PDF stays photo-sized.

## Offline and install

After the first visit the whole app (every tool, its workers and the fonts) is kept in your
browser, so it opens and works with no connection. It can also be installed: Chrome, Edge and
Android show an "Install app" offer on the home page, and on iPhone or iPad you add it from
Safari's Share menu. The offline copy only holds the app's own files, never anything you open.

Once installed, PDFPip also shows up where you send files from. On Android, share a PDF or a
photo from any app and pick PDFPip; on a desktop with Chrome or Edge, right-click a file and
choose "Open with" PDFPip. Either way the files land on the home page with the tools that can
open them. A shared file is handed over by the offline copy on your device, never by a server.

## Keyboard

Press <kbd>Ctrl</kbd> <kbd>K</kbd> (<kbd>⌘</kbd> <kbd>K</kbd> on a Mac) on any page to search
every tool by name or by what you want to do ("join", "passport", "gps"). The tools you opened
lately come first, and are also listed above the tool grid on the home page. They are kept in
your browser's local storage and nowhere else. Press <kbd>?</kbd> to see every shortcut.

## Languages

PDFPip speaks English, Spanish (Español) and Hindi (हिन्दी). It starts in your browser's language
and the globe in the header switches it; your pick is kept in local storage. The home page, tool
names and the footer are translated today, and the tool screens are being translated next. Hindi
uses the Devanagari font already on your device (Noto Sans Devanagari, Nirmala UI or Kohinoor), so
nothing is downloaded from a font service.

## Sound

The speaker next to the theme switch turns on small sound effects: a soft pop when a file is
added, a paper swish when one is removed, a chime when a job is done. They are made in the browser
with the Web Audio API (no audio files) and are off until you turn them on.

## On a phone

Swipe a file to the left to remove it (Undo brings it back). When the list gets long, the main
button stays at the bottom of the screen so you never have to scroll to find it. Sheets such as
the shortcuts list slide up from the bottom and close when you pull them down. Pinch to zoom
works where you place a signature or crop a photo.

## Develop

Requires Node 22 or newer.

```bash
npm install
npm run dev          # start the dev server
npm run lint         # ESLint + Prettier check
npm run test         # unit tests (Vitest)
npm run test:e2e     # end-to-end tests (Playwright, builds first)
npm run test:visual  # screenshots of every page, in Docker
npm run lighthouse   # speed, accessibility and size budgets (after a build)
npm run build        # type-check and production build
npm run media        # retake the README screenshots and GIFs (after a build)
```

Bug reports, ideas and pull requests are welcome. [CONTRIBUTING.md](CONTRIBUTING.md) explains how
the project is laid out and what a change needs before it is merged, and
[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) walks through how a file goes from the drop area to
a worker and back to a download, and how the wait scenes and the 3D Pip work.

## Stack

React 18, Vite, TypeScript (strict), Tailwind CSS, Framer Motion, React Router, pdf-lib, pdfjs-dist,
exifr (reading photo details), heic2any, Tesseract (reading text from photos),
three.js (the 3D paper helpers in the wait animations, loaded only when a tool has files),
Vitest, Testing Library and Playwright. Deployed to GitHub Pages by GitHub Actions on every push to
`main`.

## Name

The project was called Privacy Toolkit until November 2026. Saved settings (theme, recent tools)
carry over to the new name on their own.

## License

[MIT](LICENSE)
