import { expect, it } from 'vitest';
import { LAB_LANGUAGES, DRILL_SENTENCES, SPEAKING_PROMPTS, sentenceById, promptById } from '../../data/labs/languageLabCatalogue';

it('keeps saved language activity identifiers unique and resolvable', () => {
  const items = [...DRILL_SENTENCES, ...SPEAKING_PROMPTS];
  expect(new Set(items.map(item => item.id)).size).toBe(items.length);
  for (const item of items) {
    expect(item.id).not.toContain(':');
    expect(sentenceById(item.id) ?? promptById(item.id)).toBe(item);
  }
});

it('provides graded listening and timed speaking choices in every teaching language', () => {
  for (const { id } of LAB_LANGUAGES) {
    const levels = DRILL_SENTENCES.filter(item => item.language === id).map(item => item.level);
    expect(levels).toEqual(expect.arrayContaining(['A2', 'B1']));
    const prompts = SPEAKING_PROMPTS.filter(item => item.language === id && item.speakSeconds > 0);
    expect(prompts.length).toBeGreaterThanOrEqual(2);
  }
});
