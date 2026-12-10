import { describe, expect, it } from 'vitest';
import { BENCHMARK_PROMPTS, COMMAND_VOCABULARY, spokenWords, voskGrammar } from './voice-benchmark-vocabulary';

describe('voskGrammar', () => {
  it('puts every word in one phrase so their order stays free, and keeps the unknown token', () => {
    expect(JSON.parse(voskGrammar(['listo', 'peso']))).toEqual(['listo peso', '[unk]']);
  });

  it('uses the command vocabulary by default, without repeated words', () => {
    const [phrase] = JSON.parse(voskGrammar()) as string[];
    const words = phrase!.split(' ');
    expect(words).toEqual([...COMMAND_VOCABULARY]);
    expect(new Set(words).size).toBe(words.length);
  });
});

describe('benchmark prompts', () => {
  const vocabulary = new Set(COMMAND_VOCABULARY);

  it.each(BENCHMARK_PROMPTS.filter((p) => p.kind === 'command').map((p) => p.text))('"%s" fits the closed vocabulary', (text) => {
    expect(spokenWords(text).filter((word) => !vocabulary.has(word))).toEqual([]);
  });

  it('keeps free-dictation phrases that the closed vocabulary cannot follow', () => {
    const dictation = BENCHMARK_PROMPTS.filter((p) => p.kind === 'dictation');
    expect(dictation.length).toBeGreaterThan(0);
    for (const prompt of dictation) {
      expect(spokenWords(prompt.text).some((word) => !vocabulary.has(word))).toBe(true);
    }
  });
});
