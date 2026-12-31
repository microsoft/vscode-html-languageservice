/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function getVersion(moduleName) {
    const packageJSONPath = path.join(__dirname, '..', 'node_modules', moduleName, 'package.json');
    return readFile(packageJSONPath).then(function (content) {
        try {
            return JSON.parse(content).version;
        } catch (e) {
            return null;
        }
    });
}

function readFile(filePath) {
    return new Promise((s, e) => {
        fs.readFile(filePath, (err, res) => {
            if (err) {
                e(err);
            } else {
                s(res.toString());
            }
        })
    });

}

function update(moduleName, repoPath, dest, addHeader, patch) {
    const contentPath = path.join(__dirname, '..', 'node_modules', moduleName, repoPath);
    console.log('Reading from ' + contentPath);
    return readFile(contentPath).then(function (content) {
        return getVersion(moduleName).then(function (version) {
            let header = '';
            if (addHeader) {
                header = '// copied from js-beautify/' + repoPath + '\n';
                if (version) {
                    header += '// version: ' + version + '\n';
                }
            }
            try {
                if (patch) {
                    content = patch(content);
                }
                fs.writeFileSync(dest, header + content);
                if (version) {
                    console.log('Updated ' + path.basename(dest) + ' (' + version + ')');
                } else {
                    console.log('Updated ' + path.basename(dest));
                }
            } catch (e) {
                console.error(e);
                process.exitCode = 1;
            }
        });

    }, console.error);
}

function patchBeautify(contents, extraReplacements = []) {
    const replacements = [
        [String.raw`/ beautify( \w+[:]\w+)+ /`, String.raw`/\s*beautify(\s+\w+[:]\w+)+\s*/`],
        [String.raw`/ (\w+)[:](\w+)/g`, String.raw`/\s+(\w+)[:](\w+)/g`],
        [String.raw`/\sbeautify\signore:end\s/`, String.raw`/\s*beautify\s+ignore:end\s*/`],
        ...extraReplacements,
    ];
    for (const [original, replacement] of replacements) {
        const index = contents.indexOf(original);
        if (index === -1 || contents.indexOf(original, index + original.length) !== -1) {
            throw new Error(`Expected exactly one pattern: ${original}`);
        }
        contents = contents.replace(original, replacement);
    }
    return contents;
}

update('js-beautify', 'LICENSE', './src/beautify/beautify-license');

// ESM version
update('js-beautify', 'js/lib/beautify-html.js', './src/beautify/beautify-html.js', true, function (contents) {
    contents = patchBeautify(contents, [
        // Level zero keeps the range's base indentation. Only 'separate' resets to column zero.
        ['if (level < 1) {', 'if (level < 0) {'],
        ['script_indent_level = -printer.indent_level;', 'script_indent_level = -printer.indent_level - 1;'],
    ]);
    let topLevelFunction = '(function() {';
    let outputVar = 'var legacy_beautify_html';
    let footer = 'var style_html = legacy_beautify_html;';
    let index1 = contents.indexOf(topLevelFunction);
    let index2 = contents.indexOf(outputVar, index1);
    let index3 = contents.indexOf(footer, index2);
    if (index1 === -1) {
        throw new Error(`Problem patching beautify.html for ESM: '${topLevelFunction}' not found.`);
    }
    if (index2 === -1) {
        throw new Error(`Problem patching beautify.html for ESM: '${outputVar}' not found after '${topLevelFunction}'.`);
    }
    if (index3 === -1) {
        throw new Error(`Problem patching beautify.html for ESM: '${footer}' not found after '${outputVar}'.`);
    }
    return contents.substring(0, index1) +
`import { js_beautify } from "./beautify.js";\nimport { css_beautify } from "./beautify-css.js";\n\n`
        + contents.substring(index2, index3) +
`
export function html_beautify(html_source, options) {
    return legacy_beautify_html(html_source, options, js_beautify, css_beautify);
}`;
});
update('js-beautify', 'js/lib/beautify-css.js', './src/beautify/beautify-css.js', true, function (contents) {
    contents = patchBeautify(contents);
    let topLevelFunction = '(function() {';
    let outputVar = 'var legacy_beautify_css';
    let footer = 'var css_beautify = legacy_beautify_css;';
    let index1 = contents.indexOf(topLevelFunction);
    let index2 = contents.indexOf(outputVar, index1);
    let index3 = contents.indexOf(footer, index2);
    if (index1 === -1) {
        throw new Error(`Problem patching beautify.html for ESM: '${topLevelFunction}' not found.`);
    }
    if (index2 === -1) {
        throw new Error(`Problem patching beautify.html for ESM: '${outputVar}' not found after '${topLevelFunction}'.`);
    }
    if (index3 === -1) {
        throw new Error(`Problem patching beautify.html for ESM: '${footer}' not found after '${outputVar}'.`);
    }
    return contents.substring(0, index1) +
        contents.substring(index2, index3) +
        `\nexport var css_beautify = legacy_beautify_css;`;
});
