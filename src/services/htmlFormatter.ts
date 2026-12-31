/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { HTMLFormatConfiguration, Range, TextEdit, Position, TextDocument } from '../htmlLanguageTypes.js';
import { IBeautifyHTMLOptions, html_beautify } from '../beautify/beautify-html.js';
import { repeat } from '../utils/strings.js';

export function format(document: TextDocument, range: Range | undefined, options: HTMLFormatConfiguration): TextEdit[] {
	let value = document.getText();
	let includesEnd = true;
	let endsAtLineEnd = true;
	let initialIndentLevel = 0;
	const tabSize = options.tabSize || 4;
	if (range) {
		let startOffset = document.offsetAt(range.start);
		let endOffset = document.offsetAt(range.end);

		// If the range falls within a <!-- beautify ignore:start/end --> block,
		// expand the range to include the ignore boundaries so js-beautify can
		// recognise them and skip formatting the ignored content.
		const ignoreExpanded = expandRangeToIgnoreBlock(value, startOffset, endOffset);
		if (ignoreExpanded) {
			startOffset = ignoreExpanded.start;
			endOffset = ignoreExpanded.end;
		}

		// include all leading whitespace iff at the beginning of the line
		let extendedStart = startOffset;
		while (extendedStart > 0 && isWhitespace(value, extendedStart - 1)) {
			extendedStart--;
		}
		if (extendedStart === 0 || isEOL(value, extendedStart - 1)) {
			startOffset = extendedStart;
		} else {
			// else keep at least one whitespace
			if (extendedStart < startOffset) {
				startOffset = extendedStart + 1;
			}
		}

		// include all following whitespace until the end of the line
		let extendedEnd = endOffset;
		while (extendedEnd < value.length && isWhitespace(value, extendedEnd)) {
			extendedEnd++;
		}
		if (extendedEnd === value.length || isEOL(value, extendedEnd)) {
			endOffset = extendedEnd;
		}
		range = Range.create(document.positionAt(startOffset), document.positionAt(endOffset));

		// Do not modify if substring starts in inside an element
		// Ending inside an element is fine as it doesn't cause formatting errors
		const firstHalf = value.substring(0, startOffset);
		if (new RegExp(/.*[<][^>]*$/).test(firstHalf)) {
			//return without modification
			value = value.substring(startOffset, endOffset);
			return [{
				range: range,
				newText: value
			}];
		}

		includesEnd = endOffset === value.length;
		endsAtLineEnd = includesEnd || isEOL(value, endOffset);
		value = value.substring(startOffset, endOffset);

		if (startOffset !== 0) {
			const startOfLineOffset = document.offsetAt(Position.create(range.start.line, 0));
			initialIndentLevel = computeIndentLevel(document.getText(), startOfLineOffset, options);
		}
	} else {
		range = Range.create(Position.create(0, 0), document.positionAt(value.length));
	}
	const htmlOptions: IBeautifyHTMLOptions = {
		indent_size: tabSize,
		indent_char: options.insertSpaces ? ' ' : '\t',
		indent_empty_lines: getFormatOption(options, 'indentEmptyLines', false),
		wrap_line_length: getFormatOption(options, 'wrapLineLength', 120),
		unformatted: getTagsFormatOption(options, 'unformatted', void 0),
		content_unformatted: getTagsFormatOption(options, 'contentUnformatted', void 0),
		indent_inner_html: getFormatOption(options, 'indentInnerHtml', false),
		preserve_newlines: getFormatOption(options, 'preserveNewLines', true),
		max_preserve_newlines: getFormatOption(options, 'maxPreserveNewLines', 32786),
		indent_handlebars: getFormatOption(options, 'indentHandlebars', false),
		end_with_newline: includesEnd && getFormatOption(options, 'endWithNewline', false),
		extra_liners: getTagsFormatOption(options, 'extraLiners', void 0),
		wrap_attributes: getFormatOption(options, 'wrapAttributes', 'auto'),
		wrap_attributes_indent_size: getFormatOption(options, 'wrapAttributesIndentSize', void 0),
		eol: '\n',
		indent_scripts: getFormatOption(options, 'indentScripts', 'normal'),
		templating: getTemplatingFormatOption(options, 'all'),
		unformatted_content_delimiter: getFormatOption(options, 'unformattedContentDelimiter', ''),
		css: getCSSFormatOption(options),
	};

	const indent = initialIndentLevel > 0
		? (options.insertSpaces ? repeat(' ', tabSize * initialIndentLevel) : repeat('\t', initialIndentLevel))
		: '';
	const trimmedValue = trimLeft(value);
	let result: string;
	if (trimmedValue.length > 0) {
		// Let the formatter indent markup without prefixing every line inside a raw block.
		result = html_beautify(indent + trimmedValue, htmlOptions);
		if (initialIndentLevel > 0 && range.start.character > 0 && result.startsWith(indent)) {
			result = result.slice(indent.length);
		}
	} else {
		result = html_beautify('', htmlOptions);
		if (initialIndentLevel > 0 && value.length > 0 && range.start.character === 0 && (htmlOptions.indent_empty_lines || !endsAtLineEnd)) {
			result = indent + result;
		}
	}
	if (result === value) {
		return [];
	}
	// Clamp the range end to the document end to avoid returning a range that exceeds the document length
	const documentEnd = document.positionAt(document.getText().length);
	if (range.end.line > documentEnd.line || (range.end.line === documentEnd.line && range.end.character > documentEnd.character)) {
		range = Range.create(range.start, documentEnd);
	}
	return [{
		range: range,
		newText: result
	}];
}

function trimLeft(str: string) {
	return str.replace(/^\s+/, '');
}

function getFormatOption(options: HTMLFormatConfiguration, key: keyof HTMLFormatConfiguration, dflt: any): any {
	if (options && options.hasOwnProperty(key)) {
		const value = options[key];
		if (value !== null) {
			return value;
		}
	}
	return dflt;
}

function getTagsFormatOption(options: HTMLFormatConfiguration, key: keyof HTMLFormatConfiguration, dflt: string[] | undefined): string[] | undefined {
	const list = <string>getFormatOption(options, key, null);
	if (typeof list === 'string') {
		if (list.length > 0) {
			return list.split(',').map(t => t.trim().toLowerCase());
		}
		return [];
	}
	return dflt;
}

function getTemplatingFormatOption(options: HTMLFormatConfiguration, dflt: string): ('auto' | 'none' | 'angular' | 'django' | 'erb' | 'handlebars' | 'php' | 'smarty')[] | undefined {
	const value = getFormatOption(options, 'templating', dflt);
	if (value === true) {
		return ['auto'];
	}
	if (value === false || value === dflt || Array.isArray(value) === false) {
		return ['none'];
	}
	return value;
}

function getCSSFormatOption(options: HTMLFormatConfiguration): IBeautifyHTMLOptions['css'] {
	const css = options.css;
	if (!css) {
		return undefined;
	}
	return {
		selector_separator_newline: css.newlineBetweenSelectors,
		newline_between_rules: css.newlineBetweenRules,
		space_around_selector_separator: css.spaceAroundSelectorSeparator,
		brace_style: css.braceStyle,
		preserve_newlines: css.preserveNewLines,
		max_preserve_newlines: css.maxPreserveNewLines,
	};
}

function computeIndentLevel(content: string, offset: number, options: HTMLFormatConfiguration): number {
	let i = offset;
	let nChars = 0;
	const tabSize = options.tabSize || 4;
	while (i < content.length) {
		const ch = content.charAt(i);
		if (ch === ' ') {
			nChars++;
		} else if (ch === '\t') {
			nChars += tabSize;
		} else {
			break;
		}
		i++;
	}
	return Math.floor(nChars / tabSize);
}

function isEOL(text: string, offset: number) {
	return '\r\n'.indexOf(text.charAt(offset)) !== -1;
}

function isWhitespace(text: string, offset: number) {
	return ' \t'.indexOf(text.charAt(offset)) !== -1;
}

const ignoreStartPattern = /<!--\s*beautify\s+ignore:start\s*-->/g;
const ignoreEndPattern = /<!--\s*beautify\s+ignore:end\s*-->/g;

function expandRangeToIgnoreBlock(text: string, startOffset: number, endOffset: number): { start: number; end: number } | null {
	// Find all ignore:start markers before (or at) the range start
	ignoreStartPattern.lastIndex = 0;
	let lastIgnoreStart: RegExpExecArray | null = null;
	let match: RegExpExecArray | null;
	while ((match = ignoreStartPattern.exec(text)) !== null) {
		if (match.index > startOffset) {
			break;
		}
		lastIgnoreStart = match;
	}

	if (!lastIgnoreStart) {
		return null;
	}

	// Find the matching ignore:end after the ignore:start
	ignoreEndPattern.lastIndex = lastIgnoreStart.index + lastIgnoreStart[0].length;
	const ignoreEnd = ignoreEndPattern.exec(text);
	if (!ignoreEnd) {
		return null;
	}

	const blockEnd = ignoreEnd.index + ignoreEnd[0].length;

	// Check that the range falls within this ignore block
	if (startOffset >= lastIgnoreStart.index && endOffset <= blockEnd) {
		return { start: lastIgnoreStart.index, end: blockEnd };
	}

	return null;
}
