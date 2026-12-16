/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { suite, test } from 'node:test';
import * as assert from 'node:assert';
import * as htmlLanguageService from '../htmlLanguageService.js';
import { TextDocument } from '../htmlLanguageService.js';

interface OffsetWithText {
  0: number;
  1: string;
}

export function testMatchingTagPosition(
  value: string,
  expected: OffsetWithText[],
  parseOptions?: { createNodesForOrphanEndTags?: boolean },
  method: 'findLinkedEditingRanges' | 'findOnTypeRenameRanges' = 'findLinkedEditingRanges'
): void {
  const originalValue = value;

  let offset = value.indexOf('|');
  value = value.substr(0, offset) + value.substr(offset + 1);

  const ls = htmlLanguageService.getLanguageService();

  const document = TextDocument.create('test://test/test.html', 'html', 0, value);
  const position = document.positionAt(offset);
  const htmlDoc = ls.parseHTMLDocument(document, parseOptions);

  const syncedRegions = ls[method](document, position, htmlDoc);
  if (!syncedRegions) {
    if (expected.length > 0) {
      assert.fail(`No linked editing ranges for ${originalValue} but expecting\n${JSON.stringify(expected)}`);
    } else {
      return;
    }
  }

  const actual: OffsetWithText[] = syncedRegions.map(r => {
    return [document.offsetAt(r.start), document.getText(r)];
  });

  assert.deepStrictEqual(actual, expected, `Actual\n${JSON.stringify(actual)}\ndoes not match expected:\n${JSON.stringify(expected)}`);
}

suite('HTML Linked Editing', () => {
  test('Linked Editing', () => {
    testMatchingTagPosition('|<div></div>', []);
    testMatchingTagPosition('<|div></div>', [[1, 'div'], [7, 'div']]);
    testMatchingTagPosition('<d|iv></div>', [[1, 'div'], [7, 'div']]);
    testMatchingTagPosition('<di|v></div>', [[1, 'div'], [7, 'div']]);
    testMatchingTagPosition('<div|></div>', [[1, 'div'], [7, 'div']]);

    testMatchingTagPosition('<div>|</div>', []);
    testMatchingTagPosition('<div><|/div>', []);

    testMatchingTagPosition('<div></|div>', [[1, 'div'], [7, 'div']]);
    testMatchingTagPosition('<div></d|iv>', [[1, 'div'], [7, 'div']]);
    testMatchingTagPosition('<div></di|v>', [[1, 'div'], [7, 'div']]);
    testMatchingTagPosition('<div></div|>', [[1, 'div'], [7, 'div']]);

    testMatchingTagPosition('<div></div>|', []);
    testMatchingTagPosition('<div><div|</div>', []);
    testMatchingTagPosition('<div><div><div|</div></div>', []);

    testMatchingTagPosition('<div| ></div>', [[1, 'div'], [8, 'div']]);
    testMatchingTagPosition('<div| id="foo"></div>', [[1, 'div'], [16, 'div']]);

    testMatchingTagPosition('<|></>', [[1, ''], [4, '']]);
    testMatchingTagPosition('<><div></div></|>', [[1, ''], [15, '']]);
  });

  for (const method of ['findLinkedEditingRanges', 'findOnTypeRenameRanges'] as const) {
    const parseOptions = { createNodesForOrphanEndTags: true };

    for (const [name, input] of [
      ['nested orphan', '<div></sp|an></div>'],
      ['trailing orphan', '<div></div></sp|an>'],
      ['orphan after text', 'text</sp|an>'],
      ['orphan after newline', '\n</sp|an>']
    ]) {
      test(`${method}: ${name} has no linked pair`, () => {
        testMatchingTagPosition(input, [], parseOptions, method);
      });
    }

    test(`${method}: orphan at offset zero has no linked pair`, () => {
      testMatchingTagPosition('</sp|an>', [], parseOptions, method);
    });

    test(`${method}: no orphan opt-in keeps the default behavior`, () => {
      testMatchingTagPosition('<div></sp|an></div>', [], undefined, method);
    });

    test(`${method}: paired tags remain linked with orphan opt-in`, () => {
      testMatchingTagPosition('<di|v></div>', [[1, 'div'], [7, 'div']], parseOptions, method);
      testMatchingTagPosition('</span><di|v></div>', [[8, 'div'], [14, 'div']], parseOptions, method);
    });

    test(`${method}: self-closing tags have no linked pair`, () => {
      testMatchingTagPosition('<di|v/>', [], parseOptions, method);
    });
  }
});
