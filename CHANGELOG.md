# Changelog

All notable changes to PDFPip are listed here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and versions follow
[Semantic Versioning](https://semver.org/).

## [Unreleased]

## [1.2.0] - 2026-12-17

PDFPip now speaks Spanish and Hindi, takes files shared from other apps, has a
page of its own for every tool, and is checked for speed and looks on every
push. Still nothing is sent to a server.

### Added

- **Share to PDFPip and Open with PDFPip**: once the app is installed, PDFs
  and photos can be shared to it from other apps on Android, or opened with it
  from the desktop in Chrome and Edge. They land on the home page with the
  tools that can open them and a small tag saying where they came from. Shared
  files are passed along by the offline copy on the device and are removed as
  soon as the page takes them.
- **Languages**: the site now speaks English, Spanish and Hindi. Pick one from
  the globe in the header; it starts in your browser's language and remembers
  your choice on this device. The home page (drop card, file story, install
  card), the tool list, tool names, page titles, the search sheet, crash and
  load error screens, big file heads-ups, the lost page and the footer are
  translated, along with the parts every tool shares: the drop area and its
  messages, the file list, the undo slip, the wait screen and the done card.
  All twenty-six tools are fully translated, page range mistakes and error
  messages included (even the ones that name your file), and so are the
  Privacy, Questions and About pages. Questions can be searched in your own
  language, with or without accents.
  Search still finds a tool by its English name. Spanish and Hindi sit in
  their own small files, so the page loads only the language you use, and all
  three work offline.
- **Quick tour**: on a first visit the home page shows three short stops:
  where to drop a file, where every tool lives, and how to check that nothing
  is uploaded. Skip it any time (Escape works too); "Show me around" in the
  footer plays it again.
- **Pip's badges**: six small milestones (first file, first merge, ten
  results, five different tools, a file made offline, a late night file).
  New ones unfold on the done card, and the full shelf is on the About page.
  They are counted in this browser only, show up in the Privacy page's list of
  saved settings, and can be cleared there or on the shelf.
- **A page for every tool**: each tool now has its own address
  (`/pdfpip/tools/merge/` and so on) with its own title, description and link
  preview picture, so search results and shared links say which tool they
  open. The sitemap lists all of them. Opening one starts the app on that
  tool, offline too.
- **Component catalog**: `npm run stories` opens a Storybook with every shared
  component, Pip in every pose and prop, and each tool's wait scene playing on
  a loop, with dark and light themes and all three languages in the toolbar.
- Every tool now gives a heads-up when the files are big for the device you
  are on (a little sooner on phones with less memory), not only Merge.
- If a tool breaks while you use it, Pip shows a crash screen with a
  "Start over" button and the error details to copy for a bug report,
  instead of a blank page. The rest of the site has the same safety net.

### Changed

- Every push now runs Lighthouse on home and four tool pages, with budgets
  for accessibility, paint times, layout shift and download size, and a check
  that nothing is fetched from another site. Tool pages must also score 80 or
  more for speed.
- The README shows the 3D scenes: new GIFs of Merge and Redact, fresh
  screenshots, and a table comparing PDFPip with a typical online PDF site.
- Merge opens one file at a time, and the photo batch tools read each photo
  only when its turn comes, so big piles need much less memory.
- Every push also compares a picture of home and of every tool page, light
  and dark, on a phone and a laptop, with the stored one.

### Fixed

- On a slow connection the footer no longer jumps on phones while a tool is
  still loading.
- Long tool names (such as "Redimensionar y recortar" in Spanish) fit on small
  phones instead of running off the edge.
- The "0 bytes sent" check on tool pages no longer breaks its words over two
  lines in Spanish.
- On phones narrower than 360px the header shows just Pip's head as the logo,
  so the search, language, sound and theme buttons keep their full size.

## [1.1.0] - 2026-12-11

Sixteen new tools, for twenty-six in all, and every wait scene now plays in
3D, with Pip holding and using a real tool in each one. Still nothing is sent
to a server.

### Added

- **Organize PDF**: put pages from one or more PDFs in any order on a drag and
  drop board, copy pages, turn them, remove them and add blank pages (sized
  like their neighbour). Works with the keyboard and with a long press on
  touch screens. Pip shuffles the pages like a card dealer while it saves.
- **Add page numbers**: number every page in one of six spots, as 1, Page 1,
  1 of 9, Page 1 of 9 or roman numbers, small, medium or large, from any start
  number, with the option to leave a cover page clean. A live preview with a
  magnifier shows the result first. Pip stamps each page with a rubber stamp.
- **Watermark PDF**: put words or a picture (PNG, JPG, WebP or GIF) over every
  page, in five colours, from faint to solid, at any angle from -90 to 90
  degrees, once in the middle or tiled across the page. The preview matches
  the saved file. Pip paints each page with a paint roller.
- **PDF to images**: save every page, or the pages you pick, as PNG or JPG at
  72, 150 or 300 dpi, with the real pixel size shown before saving and a JPG
  quality slider. Several pages come in a ZIP named in page order. Pip
  photographs each page with an instant camera and pegs the prints on a line.
- **Extract images**: pull the pictures out of a PDF. They show on a light
  table first, so you can leave some out; tiny icons and lines are skipped by
  default. JPEG photos come out exactly as stored, everything else as PNG
  with its transparency. Pip fishes each picture out of the page and drops it
  in a bucket.
- **Edit PDF metadata**: change the title, author, subject and keywords a
  PDF carries, keep or remove the app names, dates and extra entries, or
  remove everything at once for a clean copy. Old values and the hidden XMP
  copy are deleted from the file. Pip peels the old label off a folder and
  writes a new one.
- **Fill PDF form**: type into a form on the page itself or as a plain list,
  then lock the answers in (flatten) or keep the form fillable. Flattened
  copies keep links and lose every field. Pip fills in a clipboard with a
  pencil longer than Pip is tall.
- **Redact PDF**: draw black boxes by hand, or find a word and cover it on
  every page. Covered pages become pictures and everything underneath is
  deleted from the file, hidden copies included. A check of the saved file
  stops anything that did not come out clean. Pip swipes a fat black marker
  and the letters fall out into a bin.
- **Image to text**: read the words in photos and screenshots, in nine
  languages (up to three at once), on your own device. The photo and its text
  sit side by side: click a word to find it, step through the doubtful ones,
  fix them, then copy or save as .txt. Language packs are served from this
  site and kept for offline use once downloaded. Pip slides a magnifying
  glass over the photo and the letters hop into a notebook.
- **QR code maker**: links, text and Wi-Fi networks as QR codes, in three shapes,
  your own colours and with a logo in the middle. The code builds itself as you
  type and is test scanned on your device, with the smallest size to print it
  at. Saves PNG and SVG. Pip builds it from toy blocks and scans it.
- **Watermark image**: words in any language or a logo on a batch of photos, once
  (drag it anywhere, or pick one of nine spots) or tiled, with size, strength,
  angle, font, colour and edge. Auto colour reads each photo and picks white or
  ink. A film strip shows every photo with its mark first. Pip cranks the photos
  under a printing drum.
- **Collage maker**: up to twelve photos on a live board in five shapes. The first
  layout crops as little as it can, with grids and big-photo layouts after it. Drag
  photos to swap or move them, drag the gaps to resize, plain or printed-photo
  style, blurred photo or colour background. Pip pins the photos to a cork board
  and the lights come on.
- **Screenshot beautifier**: frame a screenshot in a light or dark browser window
  or a phone (tall screenshots start in the phone), on six colour blends, plain
  colours, a blur of the screenshot or a see-through background, with padding,
  corners, shadow and square, 4:5 or 16:9 shapes. Saves PNG or JPG at its own
  size or double. Pip builds a frame around the picture and hangs it on the wall.
- **Colour palette**: the main colours of up to 8 photos (3 to 12 of them),
  ordered by how much they are used, light to dark or as a rainbow, with a ring
  on the photo showing where each one is. Click a chip to copy its hex, see RGB,
  HSL and how readable text is on it, pick extra colours from the photo or by
  code, and copy the palette as CSS, Tailwind, Sass or JSON. Saves a zip with a
  palette card and all four files. Pip pours the colours into paint cans.
- **Favicon maker**: one logo or picture becomes favicon.ico (16, 32 and 48
  inside), 16 and 32 pixel PNGs, the 180 pixel Apple icon, 192 and 512 pixel
  Android icons and a maskable one, plus site.webmanifest and the tags to paste
  into a page. Fit the whole picture or fill the square, add padding, round the
  corners up to a circle and pick a background. A live preview shows the icon in
  a browser tab, on iPhone and Android home screens and at every size. Pip zaps
  the picture smaller with a shrink ray until it fits in a browser tab.
- **Images to GIF**: up to 60 photos become one animated GIF, in the order of
  the list. Pick the speed, play forever, three times or once, bounce back to
  the start and pause on the last photo. Photos show whole on a background or
  fill the frame, at 320, 480 or 720 pixels; "Smooth colours" keeps skies from
  banding. A live preview with a film strip plays it as it will be saved. Pip
  flips through a flipbook of your photos.

### Changed

- **3D Pip looks as sharp and bright as the rest of the page**: the 3D
  layers draw at the screen's full density (up to 2x) and step down only if
  frames get slow. New lighting brings 3D Pip's colours in line with the flat
  drawing, folds in shadow keep the paper's own colour, and page pictures in
  the scenes are drawn at twice the resolution with smoother filtering. The
  Pip lab shows both side by side.
- **Home page**: the tools now sit on five shelves by what they are for
  (arrange pages, edit and sign, convert, shrink, make something new), with a
  row of shelf names to jump straight to one. Search looks through every tool,
  best match first, and the PDF and Image buttons count the matches; when only
  the other type has a match, one button takes you there. Tools added lately
  wear a small "New" sticker until you open them, and the tool count ticks up
  the first time the grid comes into view.
- **Merge wait scene in 3D**: Pip now stands on a stool beside a tall glass jar
  of coloured liquid and stirs it with a long spoon. Your pages splash in, sink
  and dissolve, the liquid changes colour as the work goes on, bubbles and warm
  specks rise, and the finished document rises up out of the jar. Without
  WebGL, or with reduced motion, the flat scene plays as before.
- **Split wait scene in 3D**: Pip, in a paper chef's hat, saws a loaf made of your
  pages on a wooden board. Each slice tips over into a row as the work goes on,
  crumbs fly and a little steam rises off the loaf, then Pip twirls the knife and
  strikes a proud pose.
- **Rotate wait scene in 3D**: Pip, in a chef's hat, stands by a little pizza
  oven and spins your pages like pizza dough. Each page is handed up as a
  crumpled ball, spreads out flat as it spins, gets tossed for a somersault now
  and then, and lands on a wooden peel turned on its side. Flour flies off the
  edges and the oven glows and breathes embers.
- **Sign wait scene in 3D**: Pip stands at a little writing desk with a quill
  and dips it in a glass ink well (the ink ripples and a drop falls back off
  the nib). It writes a looped signature across your page as the work goes on,
  goes back for a second dip halfway, and the fresh ink shines wet before it
  dries. A candle flickers on the desk. After a flourish underneath, the quill
  goes back in the well and Pip presses a wax seal next to the name.
- **Compress wait scene in 3D** (PDF and image): Pip sits on an overstuffed
  suitcase with its legs over the edge, bouncing the lid down while it tugs
  the zip along by its leather strap. The zip teeth close behind the pull,
  the clothes bulging out of the gap get pushed back in, air puffs out on
  every bounce and the luggage tag with your first page swings. At the end
  the lid slaps shut, the case settles a little smaller, a "smaller" sticker
  lands on the front and Pip stands up on the lid to cheer.
- **Images to PDF wait scene in 3D**: an open scrapbook leans on a stand on
  a craft desk. Pip holds your photos as a little fan, with a tomato pin
  cushion strapped to its wrist like a tailor's. For each photo it plucks a
  pin, slides the next print onto it, walks it over and pushes the pin into
  its spot on the page, with a pinch of glitter; the fan gets thinner as the
  book fills. At the end the book claps shut in a puff of paper dust, a
  ribbon runs down the cover, a bow pops on and Pip turns round to cheer.
- **Convert wait scene in 3D**: Pip tosses your photo through the open door
  of a washing machine, catches the handle as the door swings back and
  pushes it shut, then holds it shut while the machine shimmies. Behind the
  domed glass the drum turns, your photo tumbles in sloshing water that
  shifts from soapy blue to the tool colour, foam rides the surface, bubbles
  rise and the photo slowly takes on its new colours, while the ring of
  lights round the door fills with the real progress. At the end the water
  drains, Pip pulls the door open, suds spill out and the photo flies onto
  the washing line dripping, with a tag naming its new format. Pip throws a
  peg to clip the other corner and cheers.
- **Resize wait scene in 3D**: your photo is pinned to a green cutting mat
  on a board leaning against a tailor's table, with the new size chalked on
  as a dashed pattern. Pip, in round spectacles with a tape measure round
  its neck, stands on a low step and cuts round the pattern with giant
  shears. The blades snip, the cut follows the real progress, paper snippets
  flutter down and each finished side curls off the mat. At the end the
  offcuts drop away, the cut piece floats off the board with a size tag on a
  string, and Pip snips the air and cheers.
- **Remove EXIF wait scene in 3D**: your photo stands on an easel with the
  date and camera tags hanging off it, and Pip, up on a crate, holds the
  location tag that pings like a map pin. With a telescopic litter grabber
  Pip unhooks each tag in turn, swings it over the shredder and lowers it
  into the slot; the rollers spin, paper dust puffs out and strips in the
  tag's colour pile up in the see-through bin while the little screen counts
  down. The location tag goes last, taken straight from Pip's own paw. At
  the end Pip puts on a pair of sunglasses, a glint runs across the lenses,
  the photo's frame lights up and Pip cheers.
- **Organize wait scene in 3D**: Pip deals at a little card table under a
  hanging lamp, in a dealer's visor and striped arm garters. Your pages lie
  face down in a messy spread; Pip rakes each one in with a telescopic
  croupier's rake, picks it up, turns it over to show the page and flicks it
  spinning across the felt onto the neat pile, where it lands with a puff.
  A flip placard and a stack of chips count the pile as it grows. At the
  end the pile squares itself, a paper band wraps round it, the mark under
  it lights up and Pip cheers with the rake held high.
- **Page numbers wait scene in 3D**: Pip stands at a stamping desk with a big
  numbering stamp, a tally counter in its other paw. Your pages wait in a
  stack on a board that leans back under a desk lamp. For each page Pip dabs
  the stamp on the ink pad (the felt gives and the rubber comes up shiny),
  swings it over, lines up the corner you picked and thumps it down: the
  number appears wet where it hit, a ring of ink and a few specks fly out,
  the stamps on the rack behind rattle and the counter clicks up. The page
  then flies over to a wire tray. The little plate on the stamp flips to
  show the number coming next, and a page you left without a number just
  gets a hover and a shake of the head. At the end the stamp goes back to
  stand on its pad, the pile squares up and sparkles and Pip cheers.
- **Watermark wait scene in 3D**: Pip, in a folded paper painter's hat,
  works at an easel with a paint roller on a telescopic pole and a little
  paint can swinging from its other paw. For each page it dips the roller in
  a tray on a crate (the paint ripples and the roller soaks up the colour),
  carries it up to the top of the page and rolls down in overlapping
  strokes. Your own watermark (your words, colour, angle and layout, or your
  picture) appears above the roller with a wet shine along the fresh edge,
  drips run ahead of it and specks flick off the drum. Finished pages fly
  over to a drying stand. A clip lamp lights the easel with dust drifting in
  its glow. At the end the roller goes down to lean on the crate, the stand
  sparkles and Pip cheers.
- **PDF to images wait scene in 3D**: Pip, in a little newsboy cap, stands
  behind an instant camera on a tripod with a cable release bulb in its paw.
  Your page stands on a copy stand across the floor. For each page the focus
  ring turns, Pip squeezes the bulb, the camera kicks back and the flash
  lights up the page, and the ready light goes red while it recharges. The
  print slides up out of the slot on top; Pip takes it, winds back and flicks
  it up onto the clothesline, where a coloured peg catches it and it swings
  while it develops from dark to your page. At the end the prints hang
  straight, the line sparkles and Pip cheers.
- **Extract images wait scene in 3D**: your page lies on the bank as a
  little pond under moving water, with a lily pad drifting across it and
  reeds swaying at the back. Pip, in a bucket hat with a fly on the band,
  sits on an upturned crate with a fishing rod. For each picture the hook
  is cast out with a plop, nibbles twitch the float, then a bite pulls it
  under with a splash. Pip strikes and winds the reel while a card with
  your real picture rises out of the water, dripping. The rod swings over
  the tin bucket and the line pays out until the card drops in; the water
  inside slops and the counter on the front goes up. At the end the rod
  leans on the bucket, the bucket sparkles and Pip cheers.
- **Edit PDF metadata wait scene in 3D**: Pip works at a low office desk
  with a pencil tucked behind its ear and a mug of tea steaming in its other
  paw. It pinches the old label on the folder's tab, peels it off, crumples
  it and lobs it into the wire bin across the desk (it bounces off the scraps
  and the bin wobbles). Then it takes the marker out of the pencil cup and
  writes your new title on a fresh label on the clipboard, letter by letter,
  shuffling along as the words grow (a tick when you removed everything).
  The marker goes back in the cup, Pip lifts the label off the sheet,
  carries it over, presses it onto the tab and smooths it flat. At the end it
  pats the tab twice, a glint runs across the label and Pip cheers.
- **Fill form wait scene in 3D**: Pip stands by a clipboard on a little
  easel in a green see-through eyeshade, a pink eraser in one paw and a
  pencil longer than itself in the other. It writes each answer in loopy
  joined-up handwriting in step with the work, shuffling along as the line
  grows, with graphite dust drifting off the point and a small sparkle as
  each answer is finished, then ticks the box on the last row. It runs the
  pencil back down the answers to check them over; when the answers are
  being locked in, each field box melts into the paper as the pencil
  passes. At the end it holds the pencil up and cheers. The helper sweeps
  shavings by the sharpener the whole time.
- **Image to text wait scene in 3D**: Pip, in a checked deerstalker, reads
  your photo on an easel through a big brass magnifying glass, with a torch
  in its other paw lighting the spot. The letter under the glass shows big
  in the lens, and every letter it passes hops out of the glass and lands in
  an open notebook on a crate, a little crooked. Then the glass passes over
  the notebook, each letter straightens up as it goes by, and the glass
  draws an underline. At the end a tick shows in the lens and Pip holds the
  glass up and cheers. The helper keeps carrying letter tiles.
- **QR wait scene in 3D**: Pip stands on a striped play rug with a wicker
  basket of toy blocks on its arm. It picks a block out, winds up and tosses
  it, and the block tumbles into its slot in a wall on a low table with a
  bounce and a puff of dust. Each block carries its own piece of your real
  code, so the wall becomes the code row by row. Then Pip sets the basket
  down and scans the wall with a phone, whose screen fills in the code as
  the beam goes down. At the end the phone shows a tick, the blocks close
  up and lose their toy colours in a little wave, your logo presses into
  the middle and Pip cheers.
- **Collage wait scene in 3D**: a cork board stands on an easel with a dark
  string of fairy lights along the top. Pip, in a sweatband, stands on a rag
  rug with your photos fanned in one paw and a cup of darts on that wrist.
  For each photo it pulls out a dart, spears the front photo through its top
  edge, sights along the dart, winds up and throws. The dart lobs across with
  the photo fluttering under it and thunks into its spot, where it quivers
  while the photo swings and cork crumbs puff out. Each photo wakes more of
  the bulbs, and the helper screws them in. At the end a wave of light runs
  along the string, every bulb glows and Pip cheers with a hop.
- **Screenshot beautifier wait scene in 3D**: your screenshot lies on a
  framer's turntable on a stand. Pip, in a tool belt with a pouch of nails,
  stands on a low step beside it with a claw hammer. The turntable turns each
  bare side round to Pip, who pushes the rim along with its free paw; a
  frame stick hops over from the helper and lands a little proud, and Pip
  knocks in two nails, each with a slow lift and a sharp tap that sends up a
  spark and a puff of sawdust as the stick settles flush. Meanwhile the
  coloured background blooms out from behind the screenshot with a shimmer
  round its edge. At the end the framed picture lifts off and goes up on the
  nail on the wall, swings and settles, a picture light comes on with dust
  drifting in its beam, a glint runs across the glass and Pip cheers with the
  hammer held high.
- **Color palette wait scene in 3D**: your photo stands on an easel and a row
  of open paint cans waits on a drop cloth. Pip, in a folded paper painter's
  hat and up on a spattered stool, holds a giant eyedropper in one paw and a
  deck of paint chips in the other. For each colour it dips the glass tip to
  a spot on the photo, where a ring glows and specks of colour rise as the
  bulb lets go and the paint climbs the glass; then it swings round and
  squeezes, and the paint arcs over into its can with a splash and a splat on
  the cloth. Full cans get their lids and a drip down the side, and that
  colour's chip in the deck takes it on. At the end the deck fans open in the
  palette's real colours and Pip holds it up with a hop.
- **Favicon maker wait scene in 3D**: your picture stands on a lab pedestal
  with a size gauge behind it, a browser window waits along the top and a
  rack of little shelves stands at the right. Pip, goggles up on its brow,
  holds a paper ray gun in both paws. Before each zap the coils light up one
  by one and sparks spiral into the muzzle; then the beam fires with rings
  running down it, sparks burst off the picture, the gun kicks and the
  picture squashes down to its next icon size while a copy of that size hops
  onto its labelled shelf. At the end the tiniest icon flies up into the
  browser tab, the tab's title fills in with a ping, and Pip cheers and blows
  the smoke off the muzzle.
- **Make GIF wait scene in 3D**: a spiral-bound flipbook stands on a little
  easel with a film strip hanging above it. Pip, in a director's beret, claps
  a clapperboard (the chalk number counts the frames) before each page, then
  pinches the page's corner, rises on its toes to lift it and flicks it over
  the spiral, where it bends as it swings round to hang behind the book. Your
  photo underneath drops into its frame on the film strip. At the end the
  last page goes over, a wrap clap, and Pip thumbs through the book so the
  pictures move like the GIF will, with pages fluttering over, speed lines
  and a play head running along the strip, then cheers.
- **Watermark image wait scene in 3D**: a little printing press. Your photos
  lie on a tilted press bed, waiting in a pile at one end. Pip, in a folded
  newspaper hat, turns the flywheel, and an inked drum rolls over each photo,
  with your logo or words appearing exactly where the drum has passed and a
  wet shine along the fresh ink. Each finished print pops off the end and
  flies up to a drying line, where a peg snaps shut on it, while Pip points
  up at it. At the end the last print goes up, Pip lets go of the wheel and
  cheers. Every wait scene now has its 3D version.

### Fixed

- The privacy page and the README no longer talk about "uploads": the files
  were never sent anywhere, and the words now say so.
- Search engines get a robots.txt, a sitemap and a canonical address. They
  are left out of the offline copy, which only keeps what the app needs.
- The Pip lab no longer jumps to the bottom of the page on phones when it
  opens.

## [1.0.0] - 2026-11-29

The first stable release. Ten PDF and image tools that run entirely in your
browser: nothing is sent to a server, there are no accounts and no trackers.

### Tools

- **Merge PDF**: join several PDFs in the order you choose (drag, arrow keys or
  buttons to reorder), with first-page thumbnails and page counts.
- **Split PDF**: extract pages into one new PDF, split into parts (every page,
  every N pages, N equal parts or custom ranges) or one PDF per page. A
  "You will get" preview shows every file before you press the button.
- **Rotate pages**: turn single pages or all of them, remove the ones you do
  not need, with R / Shift+R / Delete on the keyboard.
- **Images to PDF**: A4, Letter or fit-to-image pages, orientation and margins,
  with a live page preview. Phone photos are turned upright.
- **Sign PDF**: draw or type a signature, then place it on one page or every
  page in a zoomable page view (buttons, Ctrl + wheel, pinch, keyboard nudges
  and a magnifier while dragging).
- **Compress PDF**: three strengths; if a file cannot get smaller you keep the
  original.
- **Compress image**: quality slider, JPG or WebP, size presets and a
  before/after slider on your own photo with real sizes.
- **Convert image**: HEIC, PNG, WebP, GIF and JPG to JPG, PNG or WebP. HEIC is
  opened on your device.
- **Resize and crop**: passport, social and banner presets or your own numbers,
  with a drag, pinch and keyboard cropper.
- **Remove EXIF**: see the location and camera details a photo carries, then
  save clean copies.

Image tools take many files at once and hand them back in one ZIP.

### The experience

- Pip, a folded-paper fox, acts out every job instead of a spinner (pancakes
  for Merge, a loaf of pages for Split, pizza dough for Rotate, a quill for
  Sign and more), with progress tied to real steps. Pip's paper helpers are
  drawn in 3D where the browser supports it.
- A done card that flips over to reveal the download, and a friendly error card
  that says what went wrong and how to fix it.
- Drop a file anywhere on the home page and PDFPip suggests the right tools.
- Command palette (Ctrl/Cmd + K), a keyboard shortcuts sheet (?), recently
  opened tools and undo for removed files.
- Dark and light themes, optional sound effects, and a few small surprises.

### Privacy

- Every file is processed on your device, in Web Workers.
- A live check on every tool page reads the browser's own request log and
  shows that 0 bytes went to other sites.
- Works offline once loaded, and can be installed as an app.
- A privacy page with a diagram of a file's trip, a FAQ and an About page.

### Accessibility and devices

- WCAG AA checked with automated scans of every page in both themes, full
  keyboard support, visible focus and screen reader announcements.
- Reduced motion is respected everywhere.
- Phone layouts with bottom sheets, swipe to remove and 44 px touch targets,
  tested from 360 px wide up.
- End-to-end tests run in Chromium, with optional Firefox and WebKit runs.
  Photo tools explain clearly when a browser is too old to redraw images.

[Unreleased]: https://github.com/siddichandu02/pdfpip/compare/v1.2.0...HEAD
[1.2.0]: https://github.com/siddichandu02/pdfpip/compare/v1.1.0...v1.2.0
[1.1.0]: https://github.com/siddichandu02/pdfpip/compare/v1.0.0...v1.1.0
[1.0.0]: https://github.com/siddichandu02/pdfpip/releases/tag/v1.0.0
