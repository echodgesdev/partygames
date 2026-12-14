import { test, eq } from './harness.js';
import { cleanItems, fillNames, pasteLines } from '../js/ui/list-editor.js';

test('cleanItems: trims and drops empty rows', () => {
  const rows = [{ second: '', text: ' a ' }, { second: '', text: '  ' }, { second: '', text: 'b' }];
  eq(cleanItems(rows, false), ['a', 'b']);
});

test('cleanItems with a secondary field keeps a row that has either part', () => {
  const rows = [{ second: ' 9:00 ', text: ' Cake ' }, { second: '', text: 'Games' }, { second: '10', text: '' }, { second: ' ', text: ' ' }];
  eq(cleanItems(rows, true), [['9:00', 'Cake'], ['', 'Games'], ['10', '']]);
});

test('pasteLines splits on any line ending and drops blanks', () => {
  eq(pasteLines('a\r\n b \n\n  \nc'), ['a', 'b', 'c']);
  eq(pasteLines(''), []);
});

test('fillNames trims, drops blanks, cuts each name and caps the count', () => {
  eq(fillNames([' Ann ', '', 'Bobby', null, 'Cy'], 3, 2), ['Ann', 'Bob']);
  eq(fillNames(['Ann', 'Bo']), ['Ann', 'Bo']);
});
