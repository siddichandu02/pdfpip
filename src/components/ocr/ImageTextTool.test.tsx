import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MotionConfig } from 'framer-motion';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { I18nProvider, loadMessages } from '../../i18n';
import type { OcrPicture } from '../../lib/ocr/engine';
import type { OcrWord } from '../../lib/ocr/text';
import { getTool, type ToolInfo } from '../../tools';
import type { OcrJob } from '../../workers/useOcrJob';
import { ImageTextTool } from './ImageTextTool';

vi.mock('../drop/preview', () => ({
  isPdf: () => false,
  makePreview: vi.fn(async () => ({ url: null, pages: null })),
}));

const state = vi.hoisted(() => ({
  job: { status: 'idle' } as OcrJob,
  pictures: [] as OcrPicture[],
  unopened: [] as string[],
  start: vi.fn(),
  reset: vi.fn(),
  load: vi.fn(),
}));
vi.mock('../../workers/useOcrJob', () => ({
  useOcrJob: () => ({
    job: state.job,
    clock: null,
    start: state.start,
    reset: state.reset,
    pictures: state.pictures,
    unopened: state.unopened,
  }),
}));
vi.mock('../../lib/ocr/langData', () => ({ loadLang: state.load }));

const tool = getTool('image-to-text') as ToolInfo;
const ui = () => (
  <MemoryRouter>
    <MotionConfig reducedMotion="always">
      <ImageTextTool tool={tool} />
    </MotionConfig>
  </MemoryRouter>
);

const photo = (name: string) => new File([new Uint8Array(64)], name, { type: 'image/png' });
const word = (text: string, sure = 95): OcrWord => ({
  text,
  sure,
  x: 0.1,
  y: 0.1,
  w: 0.1,
  h: 0.05,
});
const picture = (name: string): OcrPicture => ({
  name,
  blob: new Blob(['x']),
  width: 100,
  height: 80,
});

async function setup(files: File[]) {
  const user = userEvent.setup();
  const view = render(ui());
  await user.upload(screen.getByTestId('file-input'), files);
  const button = await screen.findByRole('button', { name: /^Read (the text|\d)/ });
  return { user, button, ...view };
}

/** Show the finished desk. */
function finish(pages: { name: string; words: OcrWord[][] }[]) {
  state.pictures = pages.map((p) => picture(p.name));
  state.job = {
    status: 'done',
    unreadable: [],
    pages: pages.map((p, i) => ({
      name: p.name,
      picture: i,
      paragraphs: p.words.length ? [p.words] : [],
    })),
  };
  const user = userEvent.setup();
  render(ui());
  return user;
}
const box = () => screen.getByRole<HTMLTextAreaElement>('textbox');

beforeEach(() => {
  state.job = { status: 'idle' };
  state.pictures = [];
  state.unopened = [];
  state.start.mockReset();
  state.reset.mockReset();
  state.load.mockReset().mockImplementation(async (code: string) => ({ code, data: [] }));
  vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:photo');
  vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
});

describe('before reading', () => {
  it('reads in English by default, with turns the visitor made', async () => {
    const { user, button } = await setup([photo('a.png'), photo('b.png')]);
    expect(button).toHaveAccessibleName('Read 2 photos');
    await user.click(screen.getByRole('button', { name: 'Turn b.png right' }));
    await user.click(screen.getByRole('button', { name: 'Turn b.png right' }));
    await user.click(button);
    expect(state.start.mock.calls[0]?.[0]).toMatchObject([
      { file: { name: 'a.png' }, turn: 0 },
      { file: { name: 'b.png' }, turn: 2 },
    ]);
    expect(state.start.mock.calls[0]?.[1]).toEqual(['eng']);
  });

  it('gets languages ready as they are picked, three at most', async () => {
    const { user, button } = await setup([photo('a.png')]);
    expect(state.load).toHaveBeenCalledWith('eng', expect.any(Function));
    await user.click(screen.getByRole('checkbox', { name: 'Hindi, हिन्दी' }));
    await user.click(screen.getByRole('checkbox', { name: 'French, Français' }));
    expect(state.load).toHaveBeenCalledWith('hin', expect.any(Function));
    expect(screen.getByRole('checkbox', { name: 'Spanish, Español' })).toBeDisabled();
    expect(await screen.findByText(/Three is the most/)).toBeInTheDocument();
    await user.click(button);
    expect(state.start.mock.calls[0]?.[1]).toEqual(['eng', 'hin', 'fra']);
  });

  it('says when a language could not be downloaded', async () => {
    state.load.mockRejectedValue(new Error('offline'));
    await setup([photo('a.png')]);
    expect(await screen.findByText(/English could not be downloaded/)).toBeInTheDocument();
  });
});

describe('the reading desk', () => {
  it('shows the text and finds a word picked on the photo', async () => {
    const user = finish([{ name: 'note.png', words: [[word('Dear'), word('fox')], [word('hi')]] }]);
    expect(screen.getByRole('heading', { name: 'Your text is ready' })).toBeInTheDocument();
    expect(box()).toHaveValue('Dear fox\nhi');
    expect(box()).toHaveAttribute('spellcheck', 'false');
    await user.click(screen.getByRole('button', { name: 'Find “fox”' }));
    expect(box().selectionStart).toBe(5);
    expect(box().selectionEnd).toBe(8);
    expect(screen.getByText(/Nothing looked doubtful/)).toBeInTheDocument();
  });

  it('walks the doubtful words and goes round again', async () => {
    const user = finish([
      { name: 'n.png', words: [[word('ok'), word('rn', 40), word('fine'), word('c1', 50)]] },
    ]);
    expect(screen.getByText(/2 doubtful words/)).toBeInTheDocument();
    const next = screen.getByRole('button', { name: 'Check the next one' });
    await user.click(next);
    expect(box().value.slice(box().selectionStart, box().selectionEnd)).toBe('rn');
    await user.click(next);
    expect(box().value.slice(box().selectionStart, box().selectionEnd)).toBe('c1');
    await user.click(next);
    expect(box().value.slice(box().selectionStart, box().selectionEnd)).toBe('rn');
  });

  it('keeps fixes when the line breaks change and back', async () => {
    const user = finish([{ name: 'n.png', words: [[word('one')], [word('two')]] }]);
    await user.type(box(), '!');
    await user.click(screen.getByRole('radio', { name: 'Paragraphs' }));
    expect(box()).toHaveValue('one two');
    await user.click(screen.getByRole('radio', { name: 'As in the photo' }));
    expect(box()).toHaveValue('one\ntwo!');
  });

  it('copies, or selects the text when the browser says no', async () => {
    const user = finish([{ name: 'n.png', words: [[word('one')]] }]);
    const write = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue();
    await user.click(screen.getByRole('button', { name: 'Copy text' }));
    expect(write).toHaveBeenCalledWith('one');
    expect(await screen.findByRole('button', { name: 'Copied' })).toBeInTheDocument();
    write.mockRejectedValue(new Error('denied'));
    await user.click(screen.getByRole('button', { name: 'Copied' }));
    expect(await screen.findByText(/blocked copying/)).toBeInTheDocument();
    expect(box().selectionEnd).toBe(3);
  });

  it('switches between photos and saves them all in one file', async () => {
    state.unopened = ['broken.png'];
    const user = finish([
      { name: 'a.png', words: [[word('first')]] },
      { name: 'b.png', words: [[word('second')]] },
    ]);
    expect(screen.getByText(/Left out broken.png/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'b.png' }));
    expect(box()).toHaveValue('second');
    const save = screen.getByRole('link', { name: 'Save as .txt' });
    expect(save).toHaveAttribute('download', 'text-from-2-photos.txt');
    const write = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue();
    await user.click(screen.getByRole('button', { name: 'Copy all' }));
    expect(write).toHaveBeenCalledWith('a.png\n\nfirst\n\n\nb.png\n\nsecond\n');
  });

  it('says what to try when there were no words', async () => {
    const user = finish([{ name: 'sky.png', words: [] }]);
    expect(screen.getByRole('heading', { name: 'No words found' })).toBeInTheDocument();
    expect(screen.queryByRole('textbox')).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Try again' }));
    await waitFor(() => expect(state.reset).toHaveBeenCalled());
  });
});

describe('in another language', () => {
  async function inLocale(locale: 'es' | 'hi') {
    await loadMessages(locale);
    return (
      <I18nProvider initial={locale}>
        <MemoryRouter>
          <MotionConfig reducedMotion="always">
            <ImageTextTool tool={tool} />
          </MotionConfig>
        </MemoryRouter>
      </I18nProvider>
    );
  }

  afterEach(() => {
    localStorage.clear();
    document.documentElement.lang = 'en';
  });

  it('asks about the photos and languages in Spanish', async () => {
    const user = userEvent.setup();
    render(await inLocale('es'));
    await user.upload(screen.getByTestId('file-input'), [photo('a.png'), photo('b.png')]);
    expect(await screen.findByRole('button', { name: 'Leer 2 fotos' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: '¿Están derechas?' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Girar b.png a la derecha' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'PDF a imágenes' })).toBeInTheDocument();
    await user.click(screen.getByRole('checkbox', { name: 'hindi, हिन्दी' }));
    await user.click(screen.getByRole('checkbox', { name: /^francés/ }));
    expect(await screen.findByText(/Tres es el máximo/)).toBeInTheDocument();
  });

  it('shows the finished text in Hindi', async () => {
    state.pictures = [picture('a.png'), picture('b.png')];
    state.unopened = ['c.png'];
    state.job = {
      status: 'done',
      unreadable: [],
      pages: [
        { name: 'a.png', picture: 0, paragraphs: [[[word('Hello'), word('wrld', 40)]]] },
        { name: 'b.png', picture: 1, paragraphs: [[[word('Bye')]]] },
      ],
    };
    render(await inLocale('hi'));
    expect(screen.getByRole('heading', { name: 'आपका टेक्स्ट तैयार है' })).toBeInTheDocument();
    expect(
      screen.getByText('2 फ़ोटो से 3 शब्द इसी डिवाइस पर पढ़े गए, कहीं भेजे नहीं गए।'),
    ).toBeInTheDocument();
    expect(screen.getByText('c.png छोड़ दी गई: यह खुल नहीं सकी।')).toBeInTheDocument();
    expect(screen.getByText('1 संदिग्ध शब्द, पीले रंग में।')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'सब कॉपी करें' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '“wrld” देखें' })).toBeInTheDocument();
  });

  it('says what it looked for in Spanish when nothing was found', async () => {
    state.pictures = [picture('a.png')];
    state.job = {
      status: 'done',
      unreadable: [],
      pages: [{ name: 'a.png', picture: 0, paragraphs: [] }],
    };
    render(await inLocale('es'));
    expect(screen.getByRole('heading', { name: 'No se encontraron palabras' })).toBeInTheDocument();
    expect(screen.getByText(/^Buscamos inglés en esta foto/)).toBeInTheDocument();
  });
});
