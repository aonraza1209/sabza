import { describe, expect, it } from '@jest/globals';
import {
  LIGHT_LEVELS,
  lightFit,
  lightForm,
  lightNeedsFor,
  lightRange,
  type LightFormInput,
} from '../light';

const fits = (species: string) => LIGHT_LEVELS.map((l) => lightFit(l, lightNeedsFor(species)!));

describe('what a type needs', () => {
  it.each([
    ['English ivy', ['copes', 'copes', 'good', 'too_bright']],
    ['Peace lily', ['copes', 'copes', 'good', 'too_bright']],
    ['Golden pothos', ['copes', 'copes', 'good', 'too_bright']],
    ['Money tree', ['too_dark', 'copes', 'good', 'too_bright']],
    ['Rubber plant', ['copes', 'copes', 'good', 'copes']],
  ])('%s, from low light to direct sun', (type, expected) => expect(fits(type)).toEqual(expected));
  it('is unknown for other types', () => {
    for (const type of ['', 'Fern', 'Baby rubber plant']) expect(lightNeedsFor(type)).toBeNull();
  });
  it('splits the other levels into copes with and avoid', () => {
    expect(lightRange(lightNeedsFor('Money tree')!)).toEqual({
      copes: ['medium'],
      avoid: ['low', 'direct'],
    });
  });
});

describe('light form', () => {
  const typed: LightFormInput = { spot: '', best: 'bright', lowest: 'low', strongest: 'bright', tip: ' Turn it. ' }; // prettier-ignore
  const wrong = (change: Partial<LightFormInput>) =>
    lightForm.safeParse({ ...typed, ...change }).error?.issues.map((i) => i.path[0]);
  it('turns what was chosen into what is saved', () => {
    expect(lightForm.parse(typed)).toEqual({
      spot: null,
      needs: { best: 'bright', lowest: 'low', strongest: 'bright', tip: 'Turn it.' },
    });
    expect(lightForm.parse({ ...typed, spot: 'low', best: '' })).toEqual({
      spot: 'low',
      needs: null,
    });
  });
  it('keeps darkest, best and strongest in order', () => {
    expect(wrong({ best: 'low', lowest: 'medium' })).toEqual(['lowest']);
    expect(wrong({ best: 'direct' })).toEqual(['strongest']);
    expect(wrong({ best: '', lowest: 'direct', strongest: 'low' })).toBeUndefined();
    expect(wrong({ tip: 'x'.repeat(201) })).toEqual(['tip']);
  });
});
