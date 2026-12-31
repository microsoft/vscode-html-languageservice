/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/
import { suite, test } from 'node:test';
import { getLanguageService, TextDocument, Range, HTMLFormatConfiguration } from '../htmlLanguageService.js';
import * as assert from 'node:assert';

suite('HTML Formatter', () => {

	function format(unformatted: string, expected: string, insertSpaces = true, options?: HTMLFormatConfiguration) {
		let range: Range | undefined = void 0;
		const uri = 'test://test.html';

		const rangeStart = unformatted.indexOf('|');
		const rangeEnd = unformatted.lastIndexOf('|');
		if (rangeStart !== -1 && rangeEnd !== -1) {
			// remove '|'
			unformatted = unformatted.substring(0, rangeStart) + unformatted.substring(rangeStart + 1, rangeEnd) + unformatted.substring(rangeEnd + 1);
			var unformattedDoc = TextDocument.create(uri, 'html', 0, unformatted);
			const startPos = unformattedDoc.positionAt(rangeStart);
			const endPos = unformattedDoc.positionAt(rangeEnd - 1);
			range = Range.create(startPos, endPos);
		}

		var document = TextDocument.create(uri, 'html', 0, unformatted);
		const edits = getLanguageService().format(document, range, { tabSize: 2, insertSpaces: insertSpaces, unformatted: '', ...options });
		const formatted = TextDocument.applyEdits(document, edits);
		assert.equal(formatted, expected);
		return edits;
	}

	test('full document', () => {
		var content = [
			'<div  class = "foo">',
			'<br>',
			' </div>'
		].join('\n');

		var expected = [
			'<div class="foo">',
			'  <br>',
			'</div>',
		].join('\n');

		format(content, expected);
	});

	test('range', () => {
		var content = [
			'<div  class = "foo">',
			'  |<img  src = "foo">|',
			' </div>'
		].join('\n');

		var expected = [
			'<div  class = "foo">',
			'  <img src="foo">',
			' </div>'
		].join('\n');

		format(content, expected);
	});

	test('range 2', () => {
		var content = [
			'<div  class = "foo">',
			'  |<img  src = "foo">|',
			'  ',
			' </div>'
		].join('\n');

		var expected = [
			'<div  class = "foo">',
			'  <img src="foo">',
			'  ',
			' </div>'
		].join('\n');

		format(content, expected);
	});

	test('range 3', () => {
		var content = [
			'<div  class = "foo">',
			'  |<img  src = "foo">|    ',
			'  ',
			' </div>'
		].join('\n');

		var expected = [
			'<div  class = "foo">',
			'  <img src="foo">',
			'  ',
			' </div>'
		].join('\n');

		format(content, expected);
	});

	test('range 4', () => {
		var content = [
			'<div  class = "foo">',
			'  |<img  src = "foo"|>    ',
			'  ',
			' </div>'
		].join('\n');

		var expected = [
			'<div  class = "foo">',
			'  <img src="foo">    ',
			'  ',
			' </div>'
		].join('\n');

		format(content, expected);
	});

	test('range 5', () => {
		var content = [
			'<div  class = "foo">',
			'  <|img  src = "foo">|    ',
			'  ',
			' </div>'
		].join('\n');

		var expected = [
			'<div  class = "foo">',
			'  <img  src = "foo">    ',
			'  ',
			' </div>'
		].join('\n');

		format(content, expected);
	});

	test('range 6', () => {
		var content = [
			'<div|  class = "foo">',
			'  <img  src = "foo">    ',
			'  ',
			' </div>|'
		].join('\n');

		var expected = [
			'<div  class = "foo">',
			'  <img  src = "foo">    ',
			'  ',
			' </div>'
		].join('\n');

		format(content, expected);
	});

	test('range 7', () => {
		var content = [
			'<div |class= "foo"|>'
		].join('\n');

		var expected = [
			'<div class= "foo">'
		].join('\n');

		format(content, expected);
	});

	test('range with indent', () => {
		var content = [
			'<div  class = "foo">',
			'  |<img src = "foo">',
			'  <img  src = "foo">|',
			' </div>'
		].join('\n');

		var expected = [
			'<div  class = "foo">',
			'  <img src="foo">',
			'  <img src="foo">',
			' </div>'
		].join('\n');

		format(content, expected);
	});

	test('range with indent 2', () => {
		var content = [
			'<div  class = "foo">',
			'|  <img  src = "foo">',
			'  <img  src = "foo">|',
			' </div>'
		].join('\n');

		var expected = [
			'<div  class = "foo">',
			'  <img src="foo">',
			'  <img src="foo">',
			' </div>'
		].join('\n');

		format(content, expected);
	});

	test('range with indent 3', () => {
		var content = [
			'<div  class = "foo">',
			'  <div></div>   |<img  src = "foo"|>',
			' </div>'
		].join('\n');

		var expected = [
			'<div  class = "foo">',
			'  <div></div> <img src="foo">',
			' </div>'
		].join('\n');

		format(content, expected);
	});

	test('range with indent 4', () => {
		var content = [
			'<div  class = "foo">',
			'  <div>|</div>   <img  src = "foo"|>',
			' </div>'
		].join('\n');

		var expected = [
			'<div  class = "foo">',
			'  <div></div> <img src="foo">',
			' </div>'
		].join('\n');

		format(content, expected);
	});

	test('range with indent 4', () => {
		var content = [
			'<div  class = "foo">',
			'  <div></div>|<img src = "foo">',
			'    <img  src = "foo">|',
			' </div>'
		].join('\n');

		var expected = [
			'<div  class = "foo">',
			'  <div></div><img src="foo">',
			'  <img src="foo">',
			' </div>'
		].join('\n');

		format(content, expected);
	});

	test('range with indent 5', () => {
		var content = [
			'<div  class = "foo">',
			'   |<img src = "foo">',
			'   <img  src = "foo">|',
			' </div>'
		].join('\n');

		var expected = [
			'<div  class = "foo">',
			'  <img src="foo">',
			'  <img src="foo">',
			' </div>'
		].join('\n');

		format(content, expected);
	});

	test('range with indent 6', () => {
		var content = [
			'<div  class = "foo">',
			'    |<img src = "foo">',
			'    <img  src = "foo">|',
			' </div>'
		].join('\n');

		var expected = [
			'<div  class = "foo">',
			'    <img src="foo">',
			'    <img src="foo">',
			' </div>'
		].join('\n');

		format(content, expected);
	});

	test('range with indent 7', () => {
		var content = [
			'<div  class = "foo">',
			'    <div></div>|<img src = "foo">',
			'      <img  src = "foo">|',
			' </div>'
		].join('\n');

		var expected = [
			'<div  class = "foo">',
			'    <div></div><img src="foo">',
			'    <img src="foo">',
			' </div>'
		].join('\n');

		format(content, expected);
	});


	test('bug 36574', () => {
		var content = [
			'<script src="/js/main.js"> </script>'
		].join('\n');

		var expected = [
			'<script src="/js/main.js"> </script>'
		].join('\n');

		format(content, expected);
	});

	test('beautify-web/js-beautify#1491', () => {
		var content = [
			'<head>',
			'    <script src="one.js"></script> <!-- one -->',
			'    <script src="two.js"></script> <!-- two-->',
			'</head>',
		].join('\n');

		var expected = [
			'<head>',
			'  <script src="one.js"></script> <!-- one -->',
			'  <script src="two.js"></script> <!-- two-->',
			'</head>',
		].join('\n');

		format(content, expected);
	});

	test('bug 58693', () => {
		var content = [
			'<a class="btn| btn-link|"></a>'
		].join('\n');

		var expected = [
			'<a class="btn btn-link"></a>'
		].join('\n');

		format(content, expected);
	});

	test('beautify ignore:start/end - full document', () => {
		var content = [
			'<html>',
			'<body>',
			'<!-- beautify ignore:start -->',
			'<div   class = "x">',
			'  <p>text</p>',
			'</div>',
			'<!-- beautify ignore:end -->',
			'<div   class = "y">',
			'</div>',
			'</body>',
			'</html>'
		].join('\n');

		var expected = [
			'<html>',
			'',
			'<body>',
			'  <!-- beautify ignore:start -->',
			'<div   class = "x">',
			'  <p>text</p>',
			'</div>',
			'<!-- beautify ignore:end -->',
			'  <div class="y">',
			'  </div>',
			'</body>',
			'',
			'</html>',
		].join('\n');

		format(content, expected);
	});

	test('beautify ignore:start/end - range format inside ignore block', () => {
		var content = [
			'<!-- beautify ignore:start -->',
			'|<div   class = "x">',
			'  <p>text</p>',
			'</div>|',
			'<!-- beautify ignore:end -->'
		].join('\n');

		var expected = [
			'<!-- beautify ignore:start -->',
			'<div   class = "x">',
			'  <p>text</p>',
			'</div>',
			'<!-- beautify ignore:end -->'
		].join('\n');

		format(content, expected);
	});

	test('beautify ignore - extra whitespace in comment', () => {
		var content = [
			'<!--  beautify  ignore:start  -->',
			'<div   class = "x">',
			'</div>',
			'<!--  beautify  ignore:end  -->',
			'<div   class = "y"></div>'
		].join('\n');

		var expected = [
			'<!--  beautify  ignore:start  -->',
			'<div   class = "x">',
			'</div>',
			'<!--  beautify  ignore:end  -->',
			'<div class="y"></div>'
		].join('\n');

		format(content, expected);
	});

	test('beautify ignore - tabs and range formatting', () => {
		var content = [
			'<!--beautify\tignore:start-->',
			'|<div   class = "x"></div>|',
			'<!--beautify\tignore:end-->',
			'<div   class = "y"></div>'
		].join('\n');

		var expected = [
			'<!--beautify\tignore:start-->',
			'<div   class = "x"></div>',
			'<!--beautify\tignore:end-->',
			'<div   class = "y"></div>'
		].join('\n');

		format(content, expected);
	});

	test('beautify ignore - go template syntax preserved', () => {
		var content = [
			'<!-- beautify ignore:start -->',
			'<div {{if .Active}}class="active"{{end}}>',
			'  {{template "scripts/file-size".}}',
			'</div>',
			'<!-- beautify ignore:end -->'
		].join('\n');

		var expected = [
			'<!-- beautify ignore:start -->',
			'<div {{if .Active}}class="active"{{end}}>',
			'  {{template "scripts/file-size".}}',
			'</div>',
			'<!-- beautify ignore:end -->'
		].join('\n');

		format(content, expected);
	});

	test('issue #29 - range format with contentUnformatted preserves indentation', () => {
		const issue29 = '\n|    <pre>\n        stuff\n    </pre>|';
		const issue29Expected = '\n    <pre>\n        stuff\n    </pre>';
		assert.strictEqual(format(issue29, issue29Expected, true, { tabSize: 4 }).length, 0);
		assert.strictEqual(format(issue29, issue29Expected, true, { tabSize: 2 }).length, 0);
		const tabbed = '<div>\n|\t<pre>\n\t\tstuff\n\t</pre>|\n</div>';
		assert.strictEqual(format(tabbed, tabbed.replace(/\|/g, ''), false, { tabSize: 4 }).length, 0);
		const midLine = '<div>\n  <div></div>|<pre>\n    stuff\n  </pre>|\n</div>';
		assert.strictEqual(format(midLine, midLine.replace(/\|/g, '')).length, 0);
	});

	test('range format with nested HTML and contentUnformatted tags', () => {
		const mixed = [
			'<section>',
			'  |<div   class = "box">',
			'    <p  id = "p1">hi</p>',
			'    <pre   class = "code">\n      line 1\n\n        line 2\n    </pre>',
			'    <textarea>\n      keep me\n    </textarea>',
			'  </div>|',
			'</section>'
		].join('\n');
		const mixedExpected = [
			'<section>',
			'  <div class="box">',
			'    <p id="p1">hi</p>',
			'    <pre class="code">\n      line 1\n\n        line 2\n    </pre>',
			'    <textarea>\n      keep me\n    </textarea>',
			'  </div>',
			'</section>'
		].join('\n');
		format(mixed, mixedExpected);
		const custom = '<div>\n  |<code   class = "js">\nconst x = 1;\n  const y = 2;\n  </code>|\n</div>';
		const customExpected = '<div>\n  <code class="js">\nconst x = 1;\n  const y = 2;\n  </code>\n</div>';
		format(custom, customExpected, true, { contentUnformatted: 'code' });
	});

	test('range format preserves indented ignore blocks and empty selections', () => {
		const ignore = [
			'<div>',
			'  <!-- beautify ignore:start -->',
			'  |<div   class = "x">\n    <p>text</p>\n  </div>|',
			'  <!-- beautify ignore:end -->',
			'</div>'
		].join('\n');
		assert.strictEqual(format(ignore, ignore.replace(/\|/g, '')).length, 0);
		assert.strictEqual(format('<div>\n  ||<p  class="a">hi</p>\n</div>', '<div>\n  <p  class="a">hi</p>\n</div>').length, 0);
		assert.strictEqual(format('<div>\n||  <p>hi</p>\n</div>', '<div>\n  <p>hi</p>\n</div>').length, 0);
	});

	test('range format with indented style respects indentScripts', () => {
		const input = '<div>\n  |<style>\n    h1, h2 { color: red; }\n  </style>|\n</div>';
		const cases: ['normal' | 'keep' | 'separate', string][] = [
			['normal', '    h1,\n    h2 {\n      color: red;\n    }'],
			['keep', '  h1,\n  h2 {\n    color: red;\n  }'],
			['separate', 'h1,\nh2 {\n  color: red;\n}'],
		];
		for (const [indentScripts, body] of cases) {
			format(input, `<div>\n  <style>\n${body}\n  </style>\n</div>`, true, { indentScripts });
		}
	});

});

suite('HTML Formatter - Embedded CSS', () => {

	function formatWithOptions(unformatted: string, expected: string, options: HTMLFormatConfiguration) {
		const uri = 'test://test.html';
		const document = TextDocument.create(uri, 'html', 0, unformatted);
		const edits = getLanguageService().format(document, undefined, options);
		const formatted = TextDocument.applyEdits(document, edits);
		assert.equal(formatted, expected);
	}

	test('beautify ignore - extra whitespace in CSS comments', () => {
		const content = [
			'<style>',
			'/*\tbeautify\tignore:start\t*/',
			'a{  color : red;}',
			'/*\tbeautify\tignore:end\t*/',
			'b{color:blue;}',
			'</style>'
		].join('\n');

		const expected = [
			'<style>',
			'  /*\tbeautify\tignore:start\t*/',
			'a{  color : red;}',
			'/*\tbeautify\tignore:end\t*/',
			'  b {',
			'    color: blue;',
			'  }',
			'</style>'
		].join('\n');

		formatWithOptions(content, expected, { tabSize: 2, insertSpaces: true });
	});

	test('css.newlineBetweenSelectors: false', () => {
		var content = [
			'<html>',
			'',
			'<head>',
			'  <style>',
			'    h1, h2 { color: red; }',
			'  </style>',
			'</head>',
			'',
			'</html>',
		].join('\n');

		var expected = [
			'<html>',
			'',
			'<head>',
			'  <style>',
			'    h1, h2 {',
			'      color: red;',
			'    }',
			'  </style>',
			'</head>',
			'',
			'</html>',
		].join('\n');

		formatWithOptions(content, expected, {
			tabSize: 2,
			insertSpaces: true,
			css: { newlineBetweenSelectors: false }
		});
	});

	test('css.newlineBetweenSelectors: true (default)', () => {
		var content = [
			'<html>',
			'',
			'<head>',
			'  <style>',
			'    h1, h2 { color: red; }',
			'  </style>',
			'</head>',
			'',
			'</html>',
		].join('\n');

		var expected = [
			'<html>',
			'',
			'<head>',
			'  <style>',
			'    h1,',
			'    h2 {',
			'      color: red;',
			'    }',
			'  </style>',
			'</head>',
			'',
			'</html>',
		].join('\n');

		formatWithOptions(content, expected, {
			tabSize: 2,
			insertSpaces: true,
			css: { newlineBetweenSelectors: true }
		});
	});

	test('css.newlineBetweenRules: false', () => {
		var content = [
			'<html>',
			'',
			'<head>',
			'  <style>',
			'    h1 { color: red; }',
			'    h2 { color: blue; }',
			'  </style>',
			'</head>',
			'',
			'</html>',
		].join('\n');

		var expected = [
			'<html>',
			'',
			'<head>',
			'  <style>',
			'    h1 {',
			'      color: red;',
			'    }',
			'    h2 {',
			'      color: blue;',
			'    }',
			'  </style>',
			'</head>',
			'',
			'</html>',
		].join('\n');

		formatWithOptions(content, expected, {
			tabSize: 2,
			insertSpaces: true,
			css: { newlineBetweenRules: false }
		});
	});

	test('css.newlineBetweenRules: true (default)', () => {
		var content = [
			'<html>',
			'',
			'<head>',
			'  <style>',
			'    h1 { color: red; }',
			'    h2 { color: blue; }',
			'  </style>',
			'</head>',
			'',
			'</html>',
		].join('\n');

		var expected = [
			'<html>',
			'',
			'<head>',
			'  <style>',
			'    h1 {',
			'      color: red;',
			'    }',
			'',
			'    h2 {',
			'      color: blue;',
			'    }',
			'  </style>',
			'</head>',
			'',
			'</html>',
		].join('\n');

		formatWithOptions(content, expected, {
			tabSize: 2,
			insertSpaces: true,
			css: { newlineBetweenRules: true }
		});
	});

	test('css.spaceAroundSelectorSeparator: true', () => {
		var content = [
			'<html>',
			'',
			'<head>',
			'  <style>',
			'    div>span { color: red; }',
			'  </style>',
			'</head>',
			'',
			'</html>',
		].join('\n');

		var expected = [
			'<html>',
			'',
			'<head>',
			'  <style>',
			'    div > span {',
			'      color: red;',
			'    }',
			'  </style>',
			'</head>',
			'',
			'</html>',
		].join('\n');

		formatWithOptions(content, expected, {
			tabSize: 2,
			insertSpaces: true,
			css: { spaceAroundSelectorSeparator: true }
		});
	});

	test('no css options passed - uses defaults', () => {
		var content = [
			'<html>',
			'',
			'<head>',
			'  <style>',
			'    h1, h2 { color: red; }',
			'  </style>',
			'</head>',
			'',
			'</html>',
		].join('\n');

		// Default: newlineBetweenSelectors is true
		var expected = [
			'<html>',
			'',
			'<head>',
			'  <style>',
			'    h1,',
			'    h2 {',
			'      color: red;',
			'    }',
			'  </style>',
			'</head>',
			'',
			'</html>',
		].join('\n');

		formatWithOptions(content, expected, {
			tabSize: 2,
			insertSpaces: true,
		});
	});

});

suite('HTML Formatter - Range validation', () => {

	function assertRangeWithinDocument(content: string, options?: HTMLFormatConfiguration) {
		const uri = 'test://test.html';
		const document = TextDocument.create(uri, 'html', 0, content);
		const formatOptions = options ?? { tabSize: 2, insertSpaces: true };
		const edits = getLanguageService().format(document, undefined, formatOptions);
		const documentEnd = document.positionAt(content.length);
		for (const edit of edits) {
			assert.ok(
				edit.range.end.line < documentEnd.line ||
				(edit.range.end.line === documentEnd.line && edit.range.end.character <= documentEnd.character),
				`Edit range end (${edit.range.end.line}, ${edit.range.end.character}) exceeds document end (${documentEnd.line}, ${documentEnd.character}) for content ${JSON.stringify(content)}`
			);
		}
		return edits;
	}

	test('empty document returns no edits', () => {
		const edits = assertRangeWithinDocument('');
		assert.strictEqual(edits.length, 0, 'Expected no edits for an empty document');
	});

	test('whitespace-only document returns valid range', () => {
		assertRangeWithinDocument('   ');
	});

	test('newline-only document returns valid range', () => {
		assertRangeWithinDocument('\n');
	});

	test('CRLF-only document returns valid range', () => {
		assertRangeWithinDocument('\r\n');
	});

	test('empty document with endWithNewline returns valid range', () => {
		const edits = assertRangeWithinDocument('', { tabSize: 2, insertSpaces: true, endWithNewline: true });
		// endWithNewline on empty document should produce a valid edit
		if (edits.length > 0) {
			assert.strictEqual(edits[0].newText, '\n');
		}
	});

	test('already formatted document returns no edits', () => {
		const edits = assertRangeWithinDocument('<div>\n  <br>\n</div>');
		assert.strictEqual(edits.length, 0, 'Expected no edits for already formatted content');
	});

});
