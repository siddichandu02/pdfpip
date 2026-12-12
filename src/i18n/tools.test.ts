import { describe, expect, it } from 'vitest';
import { rankTools, SHELVES, TOOLS } from '../tools';
import { makeTranslator } from './context';
import { en } from './messages/en';
import { es } from './messages/es';
import { hi } from './messages/hi';
import { localShelf, localTool } from './tools';

describe('tool wording', () => {
  it('has a name and blurb for every tool and shelf, and nothing extra', () => {
    expect(Object.keys(en.tools).sort()).toEqual(TOOLS.map((t) => t.id).sort());
    expect(Object.keys(en.shelves).sort()).toEqual(SHELVES.map((s) => s.id).sort());
  });

  it('matches the registry in English', () => {
    for (const tool of TOOLS) {
      const text = en.tools[tool.id as keyof typeof en.tools];
      expect([tool.id, text.name, text.blurb]).toEqual([tool.id, tool.name, tool.blurb]);
    }
    for (const shelf of SHELVES) {
      expect(en.shelves[shelf.id]).toEqual({ name: shelf.name, line: shelf.line });
    }
  });

  it('swaps in the translated name and keeps English searchable', () => {
    const { t } = makeTranslator('es', es);
    const tools = TOOLS.map((tool) => localTool(tool, t, false));
    const merge = tools.find((x) => x.id === 'merge');
    expect(merge?.name).toBe('Unir PDF');
    expect(rankTools(tools, 'unir')[0]?.id).toBe('merge');
    expect(rankTools(tools, 'merge')[0]?.id).toBe('merge');
    expect(rankTools(tools, 'firmar')[0]?.id).toBe('sign');
  });

  it('finds tools by their Hindi names', () => {
    const { t } = makeTranslator('hi', hi);
    const tools = TOOLS.map((tool) => localTool(tool, t, false));
    expect(rankTools(tools, 'जोड़ें')[0]?.id).toBe('merge');
    const pages = SHELVES.find((s) => s.id === 'pages');
    if (!pages) throw new Error('no pages shelf');
    expect(localShelf(pages, t, false).name).toBe('पेज सजाएँ');
  });

  it('leaves English untouched', () => {
    const { t } = makeTranslator('en', en);
    for (const tool of TOOLS) expect(localTool(tool, t, true)).toBe(tool);
  });
});
