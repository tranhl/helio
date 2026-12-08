import { expect, test } from 'vitest';
import { iconRuns } from './icons.ts';

test('a line names an icon in braces, and it is drawn there, held to the word after it', () => {
  expect(iconRuns('No microphone. Try again from {gear} Settings.')).toEqual([
    { text: 'No microphone. Try again from ' },
    { icon: 'gear', word: ' Settings.' },
  ]);
  expect(iconRuns('Turn it up in {gear} Settings, under Sound cues.')).toEqual([
    { text: 'Turn it up in ' },
    { icon: 'gear', word: ' Settings,' },
    { text: ' under Sound cues.' },
  ]);
  expect(iconRuns('{check}{cross}')).toEqual([
    { icon: 'check', word: '' },
    { icon: 'cross', word: '' },
  ]);
});

test('a line with no icons is its words, and a name in braces that is no icon stays as written', () => {
  expect(iconRuns('Waiting for the microphone…')).toEqual([{ text: 'Waiting for the microphone…' }]);
  expect(iconRuns('')).toEqual([]);
  expect(iconRuns('a {spanner} b {gear} c')).toEqual([{ text: 'a {spanner} b ' }, { icon: 'gear', word: ' c' }]);
});
