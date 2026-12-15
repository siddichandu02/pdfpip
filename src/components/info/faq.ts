/*
 * The questions on the FAQ page. The shape (topics, questions, how many
 * paragraphs each answer has) lives here; the words live in the `faqPage`
 * messages, so `faqIn` builds the page in the visitor's language. Answers are
 * plain paragraphs so they can be searched.
 */
import type { Key } from '../../i18n/context';
import { en } from '../../i18n/messages/en';

/** A question on the FAQ page. */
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

type QuestionId = keyof typeof en.faqPage.q;
type TopicId = keyof typeof en.faqPage.topics;

/** Topics in order, each with its questions in order. */
const SHAPE: readonly { id: TopicId; entries: readonly QuestionId[] }[] = [
  { id: 'privacy', entries: ['uploaded', 'sure', 'copy', 'confidential'] },
  { id: 'files', entries: ['size', 'password', 'heic', 'quality', 'location'] },
  { id: 'using', entries: ['offline', 'browsers', 'cost', 'keyboard', 'bug'] },
];

const answers = en.faqPage.a as Readonly<Record<string, string>>;

/** The answer keys for a question: `id`, then `id2`, `id3` for more paragraphs. */
function answerKeys(id: QuestionId): Key[] {
  const keys: Key[] = [`faqPage.a.${id}` as Key];
  for (let n = 2; answers[`${id}${n}`] !== undefined; n++) keys.push(`faqPage.a.${id}${n}` as Key);
  return keys;
}

/**
 * The questions in the language `t` speaks. Search words always include the
 * English ones too, so "heic" or "pdf" find the same answers everywhere.
 */
export function faqIn(t: (key: Key) => string, english = false): FaqTopic[] {
  return SHAPE.map((topic) => ({
    id: topic.id,
    title: t(`faqPage.topics.${topic.id}`),
    entries: topic.entries.map((id) => {
      const own = t(`faqPage.words.${id}`);
      const base = en.faqPage.words[id];
      return {
        id,
        q: t(`faqPage.q.${id}`),
        a: answerKeys(id).map((k) => t(k)),
        words: english || own === base ? own : `${own} ${base}`,
      };
    }),
  }));
}

/** The questions in English, for tests and anything outside the page. */
export const FAQ: readonly FaqTopic[] = faqIn((key) => {
  let node: unknown = en;
  for (const part of key.split('.')) node = (node as Record<string, unknown>)[part];
  return typeof node === 'string' ? node : key;
}, true);

const fold = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^\p{L}\p{M}\p{N} ]+/gu, ' ');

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
