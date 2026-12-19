/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { suite, test } from 'node:test';
import * as assert from 'node:assert';
import { getDefaultHTMLDataProvider, getLanguageService, ITagData, IAttributeData, newHTMLDataProvider, TextDocument } from '../htmlLanguageService.js';

import { testCompletionFor } from './completionUtil.js';
import { assertHover2 } from './hoverUtil.js';
import { IValueSet, LanguageServiceOptions } from '../htmlLanguageTypes.js';

suite('HTML Custom Tag Provider', () => {
	const tags: ITagData[] = [
		{
			name: 'foo',
			description: {
				kind: 'markdown',
				value: 'The `<foo>` element'
			},
			attributes: [
				{
					name: 'bar',
					description: {
						kind: 'markdown',
						value: 'The `<foo bar>` attribute'
					},
					values: [
						{
							name: 'baz',
							description: {
								kind: 'markdown',
								value: 'The `<foo bar="baz">` attribute'
							}
						}
					]
				},
				{
					name: 'duplicateAttr'
				}
			]
		},
		{
			name: 'Bar',
			description: {
				kind: 'markdown',
				value: 'The `<Bar>` element'
			},
			attributes: [
				{
					name: 'Xoo'
				}
			]
		}
	];

	const globalAttributes: IAttributeData[] = [
		{ name: 'fooAttr', description: { kind: 'markdown', value: '`fooAttr` Attribute' } },
		{ name: 'xattr', description: { kind: 'markdown', value: '`xattr` attributes' }, valueSet: 'x' },
		{ name: 'duplicateAttr' }
	];

	const valueSets: IValueSet[] = [
		{
			name: 'x',
			values: [
				{
					name: 'xval',
					description: {
						kind: 'markdown',
						value: '`xval` value'
					}
				}
			]
		}
	];

	const provider = newHTMLDataProvider('test', {
		version: 1,
		tags,
		globalAttributes,
		valueSets
	});
	const languageOptions: LanguageServiceOptions = { customDataProviders: [provider] };

	getLanguageService({ customDataProviders: [provider] });

	test('Completion', () => {
		testCompletionFor('<|', {
			items: [
				{ label: 'foo', documentation: { kind: 'markdown', value: 'The `<foo>` element' }, resultText: '<foo' },
				{ label: 'Bar', documentation: { kind: 'markdown', value: 'The `<Bar>` element' }, resultText: '<Bar' }
			]
		}, undefined, languageOptions);

		testCompletionFor('<foo |', {
			items: [
				{
					label: 'bar',
					documentation: { kind: 'markdown', value: 'The `<foo bar>` attribute' },
					resultText: `<foo bar="$1"`
				},
				{
					label: 'fooAttr',
					documentation: { kind: 'markdown', value: '`fooAttr` Attribute' },
					resultText: `<foo fooAttr="$1"`
				},
				{
					label: 'xattr',
					documentation: { kind: 'markdown', value: '`xattr` attributes' },
					resultText: `<foo xattr="$1"`
				},
				{
					label: 'duplicateAttr',
					resultText: `<foo duplicateAttr="$1"`
				}
			]
		}, undefined, languageOptions);

		testCompletionFor('<foo bar=|', {
			items: [
				{
					label: 'baz',
					documentation: { kind: 'markdown', value: 'The `<foo bar="baz">` attribute' },
					resultText: `<foo bar="baz"`
				}
			]
		}, undefined, languageOptions);

		testCompletionFor('<foo xattr=|', {
			items: [
				{
					label: 'xval',
					documentation: { kind: 'markdown', value: '`xval` value' },
					resultText: `<foo xattr="xval"`
				}
			]
		}, undefined, languageOptions);

		testCompletionFor('<Bar |', {
			items: [
				{
					label: 'Xoo'
				}
			]
		}, undefined, languageOptions);

		// test global attributes
		testCompletionFor('<other |', {
			items: [
				{
					label: 'fooAttr',
					documentation: { kind: 'markdown', value: '`fooAttr` Attribute' },
					resultText: `<other fooAttr="$1"`
				},
				{
					label: 'xattr',
					documentation: { kind: 'markdown', value: '`xattr` attributes' },
					resultText: `<other xattr="$1"`
				}
			]
		}, undefined, languageOptions);

		testCompletionFor('<other xattr=|', {
			items: [
				{
					label: 'xval',
					documentation: { kind: 'markdown', value: '`xval` value' },
					resultText: `<other xattr="xval"`
				}
			]
		}, undefined, languageOptions);
	});

	test('Completions prioritize custom attributes declared on the current tag', () => {
		const custom = newHTMLDataProvider('components', {
			version: 1.1,
			tags: [{ name: 'x-stepper', attributes: [{ name: 'value' }, { name: 'size' }] }],
			globalAttributes: [{ name: 'acme-global' }]
		});
		const dynamic = {
			getId: () => 'dynamic',
			isApplicable: () => true,
			provideTags: () => [{ name: 'X-Stepper', attributes: [{ name: 'TICKS' }] }],
			provideAttributes: () => [{ name: 'ticks' }],
			provideValues: () => []
		};
		const ls = getLanguageService({ customDataProviders: [custom, dynamic] });
		const doc = TextDocument.create('test://test/index.html', 'html', 0, '<X-Stepper >');
		const position = doc.positionAt(doc.getText().indexOf('>'));
		const htmlDoc = ls.parseHTMLDocument(doc);
		const list = ls.doComplete(doc, position, htmlDoc);
		const labels = list.items.sort((a, b) => (a.sortText ?? a.label).localeCompare(b.sortText ?? b.label)).map(item => item.label);
		assert.deepStrictEqual(labels.slice(0, 3), ['size', 'ticks', 'value']);
		assert.ok(labels.includes('acme-global'));
		assert.ok(labels.includes('class'));

		const disabled = ls.doComplete(doc, position, htmlDoc, { components: false, dynamic: false });
		assert.ok(disabled.items.every(item => item.sortText === undefined));
		assert.ok(!disabled.items.some(item => item.label === 'size'));
	});

	test('Explicit default data does not promote built-in attributes', () => {
		const ls = getLanguageService();
		const doc = TextDocument.create('test://test/index.html', 'html', 0, '<input >');
		const position = doc.positionAt(doc.getText().indexOf('>'));
		const htmlDoc = ls.parseHTMLDocument(doc);
		const complete = () => ls.doComplete(doc, position, htmlDoc).items;

		const builtIn = getDefaultHTMLDataProvider();
		const original = complete().map(item => item.label);
		ls.setDataProviders(false, [builtIn]);
		const stock = complete();
		assert.deepStrictEqual(stock.map(item => item.label), original);
		assert.ok(stock.every(item => item.sortText === undefined));

		const custom = newHTMLDataProvider(builtIn.getId(), {
			version: 1.1,
			tags: [{ name: 'input', attributes: [{ name: 'zoom' }] }]
		});
		ls.setDataProviders(false, [builtIn, custom]);
		const items = complete();
		const labels = items.sort((a, b) => (a.sortText ?? a.label).localeCompare(b.sortText ?? b.label)).map(item => item.label);
		assert.deepStrictEqual(labels.slice(0, 3), ['zoom', 'accept', 'accesskey']);
	});

	test('Hover', () => {
		assertHover2('<f|oo></foo>', { kind: 'markdown', value: 'The `<foo>` element' }, 'foo', languageOptions);

		assertHover2('<foo |bar></foo>', { kind: 'markdown', value: 'The `<foo bar>` attribute' }, 'bar', languageOptions);
		assertHover2('<foo |xattr></foo>', { kind: 'markdown', value: '`xattr` attributes' }, 'xattr', languageOptions);

		assertHover2('<foo bar="|baz"></foo>', { kind: 'markdown', value: 'The `<foo bar="baz">` attribute' }, '"baz"', languageOptions);
		assertHover2('<foo xattr="|xval"></foo>', { kind: 'markdown', value: '`xval` value' }, '"xval"', languageOptions);

		assertHover2('<foo foo="xval" xattr="|xval"></foo>', { kind: 'markdown', value: '`xval` value' }, '"xval"', languageOptions);
	});
});
