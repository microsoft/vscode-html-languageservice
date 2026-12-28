
/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { suite, test } from 'node:test';
import * as assert from 'node:assert';
import { TextDocument } from '../htmlLanguageTypes.js';
import * as htmlLanguageService from '../htmlLanguageService.js';
import { getDocumentContext } from './testUtil/documentContext.js';

suite('HTML Link Detection', () => {

	const ext2lang: { [ext: string]: string } = {
		html: 'html',
		hbs: 'handlebars'
	};

	function testLinkCreation(modelUrl: string, tokenContent: string, expected: string | null): void {
		const langId = ext2lang[modelUrl.substr(modelUrl.lastIndexOf('.') + 1)] || 'html';
		const document = TextDocument.create(modelUrl, langId, 0, `<a href="${tokenContent}">`);
		const ls = htmlLanguageService.getLanguageService();
		const links = ls.findDocumentLinks(document, getDocumentContext());
		assert.equal(links[0] && links[0].target, expected);
	}

	function testLinkDetection(value: string, expectedLinks: { offset: number, length: number, target: string; }[]): void {
		const document = TextDocument.create('file:///test/data/abc/test.html', 'html', 0, value);
		const ls = htmlLanguageService.getLanguageService();
		const links = ls.findDocumentLinks(document, getDocumentContext());
		assert.deepEqual(links.map(l => ({ offset: l.range.start.character, length: l.range.end.character - l.range.start.character, target: l.target })), expectedLinks);
	}

	test('Link creation', () => {
		testLinkCreation('http://model/1.html', 'javascript:void;', null);
		testLinkCreation('http://model/1.html', ' \tjavascript:alert(7);', null);
		testLinkCreation('http://model/1.html', ' #relative', 'http://model/1.html');
		testLinkCreation('http://model/1.html', 'file:///C:\\Alex\\src\\path\\to\\file.txt', 'file:///C:\\Alex\\src\\path\\to\\file.txt');
		testLinkCreation('http://model/1.html', 'http://www.microsoft.com/', 'http://www.microsoft.com/');
		testLinkCreation('http://model/1.html', 'https://www.microsoft.com/', 'https://www.microsoft.com/');
		testLinkCreation('http://model/1.html', '//www.microsoft.com/', 'http://www.microsoft.com/');
		testLinkCreation('http://model/x/1.html', 'a.js', 'http://model/x/a.js');
		testLinkCreation('http://model/x/1.html', './a2.js', 'http://model/x/a2.js');
		testLinkCreation('http://model/x/1.html', '/b.js', 'http://model/b.js');
		testLinkCreation('http://model/x/y/1.html', '../../c.js', 'http://model/c.js');

		testLinkCreation('file:///C:/Alex/src/path/to/file.html', 'javascript:void;', null);
		testLinkCreation('file:///C:/Alex/src/path/to/file.html', ' \tjavascript:alert(7);', null);
		testLinkCreation('file:///C:/Alex/src/path/to/file.html', ' #relative', 'file:///C:/Alex/src/path/to/file.html');
		testLinkCreation('file:///C:/Alex/src/path/to/file.html', 'file:///C:\\Alex\\src\\path\\to\\file.txt', 'file:///C:\\Alex\\src\\path\\to\\file.txt');
		testLinkCreation('file:///C:/Alex/src/path/to/file.html', 'http://www.microsoft.com/', 'http://www.microsoft.com/');
		testLinkCreation('file:///C:/Alex/src/path/to/file.html', 'https://www.microsoft.com/', 'https://www.microsoft.com/');
		testLinkCreation('file:///C:/Alex/src/path/to/file.html', '  //www.microsoft.com/', 'http://www.microsoft.com/');
		testLinkCreation('file:///C:/Alex/src/path/to/file.html', 'a.js', 'file:///C:/Alex/src/path/to/a.js');
		testLinkCreation('file:///C:/Alex/src/path/to/file.html', '/a.js', 'file:///a.js');

		testLinkCreation('https://www.test.com/path/to/file.html', 'file:///C:\\Alex\\src\\path\\to\\file.txt', 'file:///C:\\Alex\\src\\path\\to\\file.txt');
		testLinkCreation('https://www.test.com/path/to/file.html', '//www.microsoft.com/', 'https://www.microsoft.com/');
		testLinkCreation('https://www.test.com/path/to/file.html', '//www.microsoft.com/', 'https://www.microsoft.com/');

		// invalid uris are ignored
		testLinkCreation('https://www.test.com/path/to/file.html', '%', null);

		// Bug #18314: Ctrl + Click does not open existing file if folder's name starts with 'c' character
		testLinkCreation('file:///c:/Alex/working_dir/18314-link-detection/test.html', '/class/class.js', 'file:///class/class.js');

		testLinkCreation('http://foo/bar.hbs', '/class/class.js', 'http://foo/class/class.js');
		testLinkCreation('http://foo/bar.hbs', '{{asset foo}}/class/class.js', null);
		testLinkCreation('http://foo/bar.hbs', '{{href-to', null); // issue https://github.com/microsoft/vscode/issues/134334
	});

	test('Link detection', () => {
		testLinkDetection('<img src="foo.png">', [{ offset: 10, length: 7, target: 'file:///test/data/abc/foo.png' }]);
		testLinkDetection('<a href="http://server/foo.html">', [{ offset: 9, length: 22, target: 'http://server/foo.html' }]);
		testLinkDetection('<img src="">', []);
		testLinkDetection('<LINK HREF="a.html">', [{ offset: 12, length: 6, target: 'file:///test/data/abc/a.html' }]);
		testLinkDetection('<LINK HREF="a.html\n>\n', []);
		testLinkDetection('<a href=http://www.example.com></a>', [{ offset: 8, length: 22, target: 'http://www.example.com' }]);

		testLinkDetection('<html><base href="docs/"><img src="foo.png"></html>', [{ offset: 35, length: 7, target: 'file:///test/data/abc/docs/foo.png' }]);
		testLinkDetection('<html><base href="http://www.example.com/page.html"><img src="foo.png"></html>', [{ offset: 62, length: 7, target: 'http://www.example.com/foo.png' }]);
		testLinkDetection('<html><base href=".."><img src="foo.png"></html>', [{ offset: 32, length: 7, target: 'file:///test/data/foo.png' }]);
		testLinkDetection('<html><base href="."><img src="foo.png"></html>', [{ offset: 31, length: 7, target: 'file:///test/data/abc/foo.png' }]);
		testLinkDetection('<html><base href="/docs/"><img src="foo.png"></html>', [{ offset: 36, length: 7, target: 'file:///docs/foo.png' }]);

		testLinkDetection('<a href="mailto:<%- mail %>@<%- domain %>" > <% - mail %>@<% - domain %> </a>', []);

		testLinkDetection('<link rel="icon" type="image/x-icon" href="data:@file/x-icon;base64,AAABAAIAQEAAAAEAIAAoQgAAJgA">', []);
		testLinkDetection('<blockquote cite="foo.png">', [{ offset: 18, length: 7, target: 'file:///test/data/abc/foo.png' }]);
		testLinkDetection('<style src="styles.css?t=345">', [{ offset: 12, length: 16, target: 'file:///test/data/abc/styles.css' }]);
		testLinkDetection('<a href="https://werkenvoor.be/nl/jobs?f%5B0%5D=activitydomains%3A115&f%5B1%5D=lang%3Anl">link</a>', [{ offset: 9, length: 79, target: 'https://werkenvoor.be/nl/jobs?f%5B0%5D=activitydomains%3A115&f%5B1%5D=lang%3Anl' }]);
		testLinkDetection('<a href="jobs.html?f=bar">link</a>', [{ offset: 9, length: 15, target: 'file:///test/data/abc/jobs.html' }]);
	});

	test('Local targets', () => {
		testLinkDetection('<body><h1 id="title"></h1><a href="#title"</a></body>', [{ offset: 35, length: 6, target: 'file:///test/data/abc/test.html#1,14' }]);
		testLinkDetection('<body><h1 id="title"></h1><a href="file:///test/data/abc/test.html#title"</a></body>', [{ offset: 35, length: 37, target: 'file:///test/data/abc/test.html#1,14' }]);
		testLinkDetection('<body><h1 id="title"></h1><a href="#body"</a></body>', [{ offset: 35, length: 5, target: 'file:///test/data/abc/test.html' }]);
	});

	for (const documentUri of ['file:///test/data/abc/test.html', 'https://example.com/abc/test.html']) {
		for (const base of ['test.html', 'test.html#old', documentUri]) {
			for (const id of ['caf\u00e9', 'caf%C3%A9']) {
				test(`Original fragment identifies literal ID with URL resolver: ${documentUri}, ${base}, ${id}`, () => {
					const href = `#${id}`;
					const value = `<base href="${base}"><h1 id="caf\u00e9"></h1><p id="caf%C3%A9"></p><a href="${href}">link</a>`;
					const document = TextDocument.create(documentUri, 'html', 0, value);
					const links = htmlLanguageService.getLanguageService().findDocumentLinks(document, {
						resolveReference: (ref, base) => new URL(ref, base).href
					});
					assert.deepEqual(links, [{
						range: { start: document.positionAt(value.indexOf(href)), end: document.positionAt(value.indexOf(href) + href.length) },
						target: `${documentUri}#1,${value.indexOf(`"${id}"`) + 1}`
					}]);
				});
			}
		}
		for (const base of ['https://other.example/docs/', 'other.html']) {
			test(`URL resolver retains external fragment resolution: ${documentUri}, ${base}`, () => {
				const value = `<base href="${base}"><h1 id="caf\u00e9"></h1><p id="caf%C3%A9"></p><a href="#caf\u00e9">link</a>`;
				const document = TextDocument.create(documentUri, 'html', 0, value);
				const links = htmlLanguageService.getLanguageService().findDocumentLinks(document, {
					resolveReference: (ref, base) => new URL(ref, base).href
				});
				const resolved = new URL('#caf\u00e9', new URL(base, documentUri)).href;
				assert.equal(links[0].target, resolved.startsWith('file:') ? resolved.split('#')[0] : resolved);
			});
		}
	}

	for (const href of ['#caf\u00e9', '  #caf\u00e9']) {
		test(`Original fragment survives same-file query cleanup: ${href}`, () => {
			const documentUri = 'file:///test/data/abc/test.html';
			const value = `<base href="test.html?view=full"><h1 id="caf\u00e9"></h1><p id="caf%C3%A9"></p><a href="${href}">link</a>`;
			const document = TextDocument.create(documentUri, 'html', 0, value);
			const links = htmlLanguageService.getLanguageService().findDocumentLinks(document, {
				resolveReference: (ref, base) => new URL(ref, base).href
			});
			assert.equal(links[0].target, `${documentUri}#1,${value.indexOf('"caf\u00e9"') + 1}`);
		});
	}

	for (const base of ['https://example.com/docs/', 'https://example.com/docs/page.html?view=full#old']) {
		for (const withLocalId of [false, true]) {
			test(`Fragment uses external base ${base}, local ID: ${withLocalId}`, () => {
				const href = '#title';
				const value = `<base href="${base}">${withLocalId ? '<h1 id="title"></h1>' : ''}<a href="${href}">link</a>`;
				testLinkDetection(value, [{ offset: value.indexOf(href), length: href.length, target: new URL(href, base).href }]);
			});
		}
	}

	for (const base of ['docs/', 'other.html']) {
		test(`Fragment uses relative file base ${base}`, () => {
			const href = '#title';
			const value = `<base href="${base}"><h1 id="title"></h1><a href="${href}">link</a>`;
			testLinkDetection(value, [{ offset: value.indexOf(href), length: href.length, target: `file:///test/data/abc/${base}` }]);
		});
	}

	for (const base of ['test.html', 'test.html#old', 'file:///test/data/abc/test.html']) {
		for (const withLocalId of [false, true]) {
			test(`Fragment keeps local navigation with same-document base ${base}, local ID: ${withLocalId}`, () => {
				const href = '#title';
				const value = `<base href="${base}">${withLocalId ? '<h1 id="title"></h1>' : ''}<a href="${href}">link</a>`;
				const target = 'file:///test/data/abc/test.html' + (withLocalId ? `#1,${value.indexOf('"title"') + 1}` : '');
				testLinkDetection(value, [{ offset: value.indexOf(href), length: href.length, target }]);
			});
		}
	}

	for (const baseTag of ['', '<base href="">', '<base target="_blank">']) {
		test(`Fragment keeps local navigation without a base href: ${baseTag}`, () => {
			const href = '#title';
			const value = `${baseTag}<h1 id="title"></h1><a href="${href}">link</a>`;
			testLinkDetection(value, [{ offset: value.indexOf(href), length: href.length, target: `file:///test/data/abc/test.html#1,${value.indexOf('"title"') + 1}` }]);
		});
	}

});
