/**
 * English wording, the source every other language follows. Keys are grouped
 * by where they show up. {name} marks a slot filled in by the page; a block
 * with `one` / `other` is a sentence that changes with a count.
 */
export const en = {
  site: {
    homeLabel: 'PDFPip, home',
    github: 'Source code on GitHub (opens in a new tab)',
    findTool: 'Find a tool',
    searchTools: 'Search tools',
    nav: 'Main',
    tools: 'Tools',
    skip: 'Skip to content',
  },
  theme: {
    toLight: 'Switch to light theme',
    toDark: 'Switch to dark theme',
  },
  sound: {
    label: 'Sound effects',
    on: 'Sound effects on',
    off: 'Sound effects off',
  },
  language: {
    button: 'Language: {name}',
    menu: 'Choose a language',
    note: 'Tool screens are still being translated.',
  },
  footer: {
    line: 'Your files are yours. We never see them.',
    promise: 'Our promise',
    promises: {
      device: 'Stays on your device',
      tracking: 'No tracking',
      accounts: 'No accounts',
    },
    allTools: 'All tools',
    source: 'Source on GitHub',
    license: 'MIT license',
  },
  pages: {
    privacy: 'Privacy',
    faq: 'Questions',
    about: 'About',
    notFound: 'Page not found',
    lab: 'Pip lab',
    siteNav: 'About this site',
  },
  home: {
    titleStart: 'Every PDF and image tool you need,',
    titleEnd: 'right in your browser.',
    intro:
      'Merge, split, compress, sign and convert. Your files are processed on your device and never sent to a server.',
    showCheck: 'How can I check?',
    hideCheck: 'Hide the check',
    allTools: 'All tools',
    tipStart: 'Tip:',
    tipDrop: 'drop a file at the top',
    tipChoose: 'choose a file at the top',
    tipEnd: 'and we’ll suggest the right tool.',
  },
  browser: {
    all: 'All',
    pdf: 'PDF',
    image: 'Image',
    toolType: 'Tool type',
    count: { one: '{count} tool', other: '{count} tools' },
    showing: 'Showing {shown} of {total} tools',
    matching: 'Tools matching {query}',
    jump: 'Jump to a shelf',
    search: 'Search tools',
    clearSearch: 'Clear search',
    noneOfType: {
      pdf: 'No PDF tool called “{query}”',
      image: 'No image tool called “{query}”',
    },
    otherMatches: {
      pdf: { one: '1 PDF tool matches.', other: '{count} PDF tools match.' },
      image: { one: '1 image tool matches.', other: '{count} image tools match.' },
    },
    showOther: {
      pdf: 'Show PDF tools',
      image: 'Show image tools',
    },
    noneCalled: 'No tool called “{query}” yet',
    noneHere: 'No tools here yet',
    tryShorter: 'Try a shorter word like “pdf” or “photo”, or look through every tool.',
    showAll: 'Show all tools',
    recent: 'Opened lately',
    clearRecent: 'Clear the tools opened lately',
    clear: 'Clear',
    newBadge: 'New',
  },
  promises: {
    label: 'How your files are handled',
    tab: {
      title: 'Works in this tab',
      body: 'Your browser reads and edits the file. It is never sent to a server.',
    },
    signup: {
      title: 'No sign-up',
      body: 'Open a tool and drop a file in. There is no account to create.',
    },
    kept: {
      title: 'Nothing kept',
      body: 'Close the tab and your files are gone. No history, no copies.',
    },
  },
  hero: {
    ask: 'What should we do with it?',
    pickAnother: 'Pick another',
    pdfs: { one: '{count} PDF', other: '{count} PDFs' },
    images: { one: '{count} image', other: '{count} images' },
    both: '{pdfs} and {images}',
    total: '{files}, {size} in total',
    shared: 'Shared from another app',
    opened: 'Opened with PDFPip',
    drop: 'Drop a file to start',
    choose: 'Choose a file to start',
    dropOrChoose: 'Drop a file to start or choose one',
    letGo: 'Let go',
    hint: 'A PDF or a photo.',
    browse: 'Browse your files',
    cantOpenType: "{type} files can't be opened yet.",
    cantOpenOne: "This file can't be opened yet.",
    cantOpenMany: "These files can't be opened yet.",
    tryInstead: 'Try a PDF or a JPG, PNG, HEIC or WebP photo.',
  },
  pageDrop: {
    hint: 'Drop {what} on a glowing card, or anywhere to see every option',
    cantOpen: "That file can't be opened yet. Try a PDF or a photo.",
    pdfs: { one: 'the PDF', other: '{count} PDFs' },
    photos: { one: 'the photo', other: '{count} photos' },
    files: { one: 'your file', other: 'your {count} files' },
  },
  palette: {
    label: 'Search tools and actions',
    placeholder: 'What do you want to do?',
    results: 'Results',
    count: { one: '{count} result', other: '{count} results' },
    groups: { recent: 'Opened lately', tools: 'Tools', actions: 'Actions', pages: 'Pages' },
    building: 'Being built right now',
    none: 'Nothing called “{query}” yet',
    noneTip: 'Try “pdf”, “photo” or “passport”.',
    move: 'to move',
    open: 'to open',
    close: 'to close',
    themeDetail: 'Change how the site looks. It remembers your pick.',
    soundOn: 'Turn sound effects on',
    soundOff: 'Turn sound effects off',
    soundDetail: 'Soft paper sounds when files land, leave and finish.',
    shortcuts: 'Keyboard shortcuts',
    shortcutsDetail: 'Every key that does something on this site.',
    home: 'Go to all tools',
    homeDetail: 'The home page with every tool.',
    install: 'Install the app',
    installIos: 'Add to Home Screen',
    installDetail: 'Its own window, works with no connection.',
    installed: 'Added to your apps',
    installedDetail: 'It opens in its own window and works offline.',
    privacyDetail: 'How your files stay on your device, with a live check.',
    faqDetail: 'Answers about privacy, file limits and offline use.',
    aboutDetail: 'Who makes PDFPip, meet Pip, open source credits.',
  },
  shelves: {
    pages: {
      name: 'Arrange pages',
      line: 'Put pages together, take them apart, turn them around.',
    },
    edit: {
      name: 'Edit and sign',
      line: 'Add numbers, marks and signatures, or hide what should stay private.',
    },
    convert: { name: 'Convert and extract', line: 'Move between PDFs, photos and text.' },
    shrink: {
      name: 'Shrink and clean up',
      line: 'Smaller files, the right size, no hidden location data.',
    },
    make: {
      name: 'Make something new',
      line: 'Collages, icons, GIFs, palettes and QR codes from your photos.',
    },
  },
  tools: {
    merge: {
      name: 'Merge PDF',
      blurb: 'Combine several PDFs into one file, in the order you choose.',
    },
    split: { name: 'Split PDF', blurb: 'Pull out page ranges or single pages into new PDFs.' },
    rotate: {
      name: 'Rotate pages',
      blurb: 'Turn sideways pages upright and drop the ones you do not need.',
    },
    organize: {
      name: 'Organize PDF',
      blurb: 'Move, copy and remove pages, add blank ones, and mix pages from several PDFs.',
    },
    'page-numbers': {
      name: 'Add page numbers',
      blurb: 'Number every page in the corner you like, with your own style and start number.',
    },
    watermark: {
      name: 'Watermark PDF',
      blurb: 'Lay words or your logo over every page, faint or bold, straight or tilted.',
    },
    'pdf-to-images': {
      name: 'PDF to images',
      blurb: 'Save every page, or just the ones you pick, as a sharp PNG or JPG.',
    },
    'extract-images': {
      name: 'Extract images',
      blurb: 'Pull out the photos and pictures inside a PDF, at the quality they were stored.',
    },
    'edit-metadata': {
      name: 'Edit PDF metadata',
      blurb: 'Change the title, author and keywords a PDF carries, or remove them all.',
    },
    'fill-form': {
      name: 'Fill PDF form',
      blurb: 'Type into a PDF form, tick its boxes and lock it in.',
    },
    redact: {
      name: 'Redact PDF',
      blurb: 'Black out names and numbers so they are deleted, not just covered.',
    },
    'images-to-pdf': {
      name: 'Images to PDF',
      blurb: 'Turn photos and scans into a single, tidy PDF.',
    },
    sign: { name: 'Sign PDF', blurb: 'Draw or type your signature and place it on any page.' },
    'compress-pdf': {
      name: 'Compress PDF',
      blurb: 'Shrink a PDF so it fits in an email or a web form.',
    },
    'compress-image': {
      name: 'Compress image',
      blurb: 'Make photos smaller while keeping them sharp.',
    },
    convert: { name: 'Convert image', blurb: 'Switch between HEIC, PNG, WebP and JPG.' },
    resize: { name: 'Resize and crop', blurb: 'Fit photos to a passport, profile or banner size.' },
    exif: {
      name: 'Remove EXIF',
      blurb: 'See and strip the location and camera details hidden in a photo.',
    },
    'image-watermark': {
      name: 'Watermark image',
      blurb: 'Put your name or logo on a whole batch of photos at once.',
    },
    collage: {
      name: 'Collage maker',
      blurb: 'Arrange up to 12 photos on one page and save it as a picture.',
    },
    screenshot: {
      name: 'Screenshot beautifier',
      blurb: 'Put a screenshot in a browser or phone frame on a colourful background.',
    },
    palette: {
      name: 'Colour palette',
      blurb: 'Find the main colours in a photo and copy them as hex, CSS or Tailwind.',
    },
    favicon: {
      name: 'Favicon maker',
      blurb: 'Turn a logo into a favicon and app icons in every size, with the manifest.',
    },
    'images-to-gif': {
      name: 'Images to GIF',
      blurb: 'Turn photos into an animated GIF, with the speed and looping you pick.',
    },
    'image-to-text': {
      name: 'Image to text',
      blurb: 'Read the words in photos and screenshots so you can copy them.',
    },
    'qr-code': {
      name: 'QR code maker',
      blurb: 'Turn a link, text or your Wi-Fi into a code anyone can scan.',
    },
  },
} as const;

export type Messages = typeof en;
