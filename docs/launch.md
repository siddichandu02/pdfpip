# Launch post drafts

Drafts for announcing PDFPip 1.0. Edit before posting; nothing here has been
posted yet. Check each community's self-promotion rules first (most subreddits
want you to be an active member and to post on a set day or in a set thread).

Links to use:

- Site: https://siddichandu02.github.io/pdfpip/
- Code: https://github.com/siddichandu02/pdfpip
- Merge story GIF: `docs/media/merge-story.gif`
- Screenshots: `docs/media/home-dark.png`, `docs/media/split.png`, `docs/media/phone-home.png`

---

## Reddit

### r/privacy (or r/PrivacyGuides, check their rules first)

**Title:** I made free PDF and image tools that never send your files anywhere

**Body:**

Every time I needed to merge two PDFs or shrink a passport photo, the top
search results wanted me to send the file to their server. For a lease, a
payslip or an ID scan that always felt wrong.

So I built PDFPip: merge, split, rotate, sign and compress PDFs, turn photos
into a PDF, and compress, convert, resize or strip the location data from
images. Everything runs in your browser tab. Nothing is sent to a server.

You don't have to take my word for it:

- every tool page has a live check that reads your browser's own request log
  and shows how many bytes went to other sites (it should say 0);
- it works offline: load the page, turn off Wi-Fi, and the tools still work;
- the code is open source (MIT), and there are no accounts, ads, cookies or
  analytics.

Site: https://siddichandu02.github.io/pdfpip/
Code: https://github.com/siddichandu02/pdfpip

Happy to answer questions about how it works, and I'd love to hear what
breaks or what tool you'd want next.

### r/webdev (Showoff Saturday)

**Title:** PDFPip: 10 PDF and image tools that run fully client-side (React, pdf-lib, Web Workers)

**Body:**

I've been building a set of PDF and image tools where the file never leaves
the browser. Some notes on how it's put together, in case it's useful:

- **pdf-lib in Web Workers** for merge, split, rotate, sign and compress, with
  progress reported from real stages (reading, working, saving) rather than a
  timer.
- **pdf.js** for page thumbnails, limited to a few renders at a time so long
  documents don't flood the main thread.
- **OffscreenCanvas** in workers for photo work; HEIC is decoded on the device.
  Older Safari (before 16.4) has no OffscreenCanvas, so those tools say so
  instead of failing quietly.
- **Offline first:** a service worker keeps every tool working with no
  connection, and the app can be installed.
- **Wait states** are little animated scenes with a paper fox instead of
  spinners (SVG + Framer Motion, with optional three.js paper helpers; plain
  fades with reduced motion).
- Tested with Vitest + Testing Library and Playwright, including axe scans of
  every page in both themes.

Live: https://siddichandu02.github.io/pdfpip/
Code: https://github.com/siddichandu02/pdfpip

Feedback on the UX very welcome, especially on phones.

### r/SideProject

**Title:** PDFPip: private PDF tools with a paper fox that acts out every job

**Body:**

PDFPip is a free set of PDF and image tools that stay on your device. The
part I had the most fun with: instead of a spinner, Pip the folded-paper fox
acts out each job. It flips pages like pancakes to merge them, slices a loaf
of pages to split, and spins a page like pizza dough to rotate it.

10 tools, works offline, no sign-up, open source.

https://siddichandu02.github.io/pdfpip/

---

## Product Hunt

**Name:** PDFPip

**Tagline (60 chars max):** Free PDF and image tools that stay on your device

**Topics:** Privacy, Productivity, Open Source, Design Tools

**Description (260 chars max):**
Merge, split, rotate, sign and compress PDFs, and compress, convert, resize or
clean photos, all inside your browser. Files are never sent to a server. Works
offline, no account, open source. A paper fox acts out every job.

**Gallery order:**

1. Home in dark mode (`home-dark.png`)
2. Merge story GIF (`merge-story.gif`)
3. Split preview (`split.png`)
4. Phone view (`phone-home.png`)
5. Home in light mode (`home-light.png`)

**Maker's first comment:**

Hi everyone, I'm Chandu. I built PDFPip because I was tired of sending private
documents to random websites just to merge or shrink them.

Everything happens in your browser: the files are read, changed and saved on
your own device. Each tool page has a live check showing that 0 bytes went
anywhere, and the whole thing keeps working with your Wi-Fi off.

I also wanted waiting to be a bit more fun, so Pip, a paper fox, acts out
each job instead of a spinner.

It's free and open source. I'd love to hear which tool you'd want next, and
anything that feels rough, especially on phones.

---

## Short post (Mastodon, Bluesky, X)

PDFPip 1.0 is out: free PDF and image tools that never send your files
anywhere. Merge, split, sign, compress, convert, all in your browser, works
offline, open source. And a paper fox acts out every job.
https://siddichandu02.github.io/pdfpip/
