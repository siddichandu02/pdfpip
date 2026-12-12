/** A question on the FAQ page. Answers are plain paragraphs so they can be searched. */
export interface FaqEntry {
  id: string;
  q: string;
  a: readonly string[];
  /** Extra words people might search with. */
  words?: string;
}

export interface FaqTopic {
  id: string;
  title: string;
  entries: readonly FaqEntry[];
}

export const FAQ: readonly FaqTopic[] = [
  {
    id: 'privacy',
    title: 'Privacy and safety',
    entries: [
      {
        id: 'uploaded',
        q: 'Are my files uploaded anywhere?',
        a: [
          'No. Every tool runs inside this browser tab, on your own processor. The site is a folder of plain files on GitHub Pages with no server program behind it, so there is nowhere a file could be sent.',
        ],
        words: 'upload server cloud send',
      },
      {
        id: 'sure',
        q: 'How can I be sure?',
        a: [
          'The privacy page shows a live reading from your browser of every request this page has made, and it would name any other site. You can also add a file, turn off your Wi-Fi and run the tool: it still finishes.',
          'The code is open on GitHub, so anyone can read exactly what it does.',
        ],
        words: 'proof trust verify check network',
      },
      {
        id: 'copy',
        q: 'Do you keep a copy of my files?',
        a: [
          'No. A file is held in this tab while you work on it and is gone when you close the tab. The only copy that stays is the one you save to your Downloads folder.',
        ],
        words: 'store delete keep history',
      },
      {
        id: 'confidential',
        q: 'Is it fine for contracts, IDs and other private papers?',
        a: [
          'Yes, that is what it is made for. Since nothing leaves your device, the only thing to think about is your device itself: who else uses it and where the saved file ends up.',
        ],
        words: 'confidential passport id bank tax secure sensitive',
      },
    ],
  },
  {
    id: 'files',
    title: 'Files and limits',
    entries: [
      {
        id: 'size',
        q: 'How big can my files be?',
        a: [
          'Each PDF can be up to 200 MB and each photo up to 50 MB. Work happens in your device’s memory, so a laptop handles more than a phone. Every tool gives a heads-up when your files are big for the device you are on, a little sooner on phones, and suggests smaller batches if the browser might run out of memory.',
        ],
        words: 'size limit large mb gb memory',
      },
      {
        id: 'password',
        q: 'Can it open a PDF with a password?',
        a: [
          'Not yet. When a PDF is locked, the tool shows how to make an unlocked copy: open it in your browser or PDF reader with the password, choose Print, then “Save as PDF”, and add that copy instead.',
        ],
        words: 'locked encrypted protected password',
      },
      {
        id: 'heic',
        q: 'Does it work with iPhone photos?',
        a: [
          'Yes. Every image tool opens HEIC photos and decodes them on your device. Convert image can turn them into JPG, PNG or WebP.',
        ],
        words: 'heic iphone apple photo',
      },
      {
        id: 'quality',
        q: 'Will compressing make my file look worse?',
        a: [
          'You choose. Compress PDF’s lightest level only tidies the file and changes nothing you can see, and it never hands back a file bigger than the one you gave it. Compress image shows your own photo before and after, with the real sizes, while you move the slider.',
        ],
        words: 'compress quality blurry smaller',
      },
      {
        id: 'location',
        q: 'What about the location saved in my photos?',
        a: [
          'Remove EXIF shows what a photo carries (where and when it was taken, the camera, the apps that edited it) and strips all of it. Compress image also leaves camera and location details out of the copies it makes.',
        ],
        words: 'exif gps location metadata camera',
      },
    ],
  },
  {
    id: 'using',
    title: 'Using PDFPip',
    entries: [
      {
        id: 'offline',
        q: 'Does it work offline?',
        a: [
          'Yes. After your first visit your browser keeps the whole app, so it opens and works with no connection. You can also install it: Chrome, Edge and Android offer it on the home page, and on iPhone or iPad you add it from Safari’s Share menu.',
          'Image to text is the one exception: its reader and language packs are a few megabytes each, so they are only downloaded when you first use them. After that they work offline too.',
        ],
        words: 'offline install app wifi internet pwa',
      },
      {
        id: 'browsers',
        q: 'Which browsers does it work in?',
        a: ['Recent versions of Chrome, Edge, Firefox and Safari, on computers and phones.'],
        words: 'browser chrome firefox safari edge phone android ios',
      },
      {
        id: 'cost',
        q: 'Is it really free?',
        a: [
          'Yes. No sign-up, no paid version, no limits on how often you use it. It is open source under the MIT license.',
        ],
        words: 'free price cost pay premium',
      },
      {
        id: 'keyboard',
        q: 'Can I use it from the keyboard?',
        a: [
          'Press Ctrl K (Cmd K on a Mac) on any page to find a tool by name or by what you want to do, and ? to see every shortcut.',
        ],
        words: 'keyboard shortcut keys search',
      },
      {
        id: 'bug',
        q: 'Something did not work. What can I do?',
        a: [
          'Reloading the page fixes most problems after an update. If it keeps happening, open an issue on GitHub and say which tool and browser you used. Please do not attach a private file.',
        ],
        words: 'bug error broken problem help report',
      },
    ],
  },
];

const fold = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9 ]+/g, ' ');

/** Topics with only the questions that match every word typed. */
export function searchFaq(topics: readonly FaqTopic[], query: string): FaqTopic[] {
  const words = fold(query).split(' ').filter(Boolean);
  if (words.length === 0) return [...topics];
  return topics
    .map((t) => ({
      ...t,
      entries: t.entries.filter((e) => {
        const hay = fold(`${e.q} ${e.a.join(' ')} ${e.words ?? ''}`);
        return words.every((w) => hay.includes(w));
      }),
    }))
    .filter((t) => t.entries.length > 0);
}
