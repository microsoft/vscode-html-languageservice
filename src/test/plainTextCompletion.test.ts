/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import * as assert from 'node:assert/strict';
import { test } from 'node:test';
import { getLanguageService, InsertTextFormat, Range, TextDocument } from '../htmlLanguageService.js';

function suggestion(marked: string, label: string, snippetSupport?: boolean) {
	const service = getLanguageService({
		clientCapabilities: { textDocument: { completion: { completionItem: { snippetSupport } } } }
	});
	const document = TextDocument.create('file:///test.html', 'html', 1, marked.replace('|', ''));
	const position = document.positionAt(marked.indexOf('|'));
	const result = service.doComplete(document, position, service.parseHTMLDocument(document));
	const item = result.items.find(item => item.label === label);
	assert.ok(item);
	return item;
}

test('plain-text clients can complete attributes that need no value placeholder', () => {
	const disabled = suggestion('<input dis|>', 'disabled', false);
	assert.strictEqual(disabled.insertTextFormat, InsertTextFormat.PlainText);
	assert.deepStrictEqual(disabled.textEdit, { range: Range.create(0, 7, 0, 10), newText: 'disabled' });

	const existing = suggestion('<input cl|="x">', 'class', false);
	assert.strictEqual(existing.insertTextFormat, InsertTextFormat.PlainText);
	assert.deepStrictEqual(existing.textEdit, { range: Range.create(0, 7, 0, 9), newText: 'class' });
});

test('attribute value placeholders and the default format stay intact', () => {
	const item = suggestion('<input cl|>', 'class', false);
	assert.strictEqual(item.insertTextFormat, InsertTextFormat.Snippet);
	assert.strictEqual(item.textEdit?.newText, 'class="$1"');
	for (const support of [true, undefined]) {
		assert.strictEqual(suggestion('<input dis|>', 'disabled', support).insertTextFormat, InsertTextFormat.Snippet);
	}
});
