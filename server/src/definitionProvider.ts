import { Location, Position } from 'vscode-languageserver/node';
import { TextDocument } from 'vscode-languageserver-textdocument';

import { AnalysisResult } from './nativeBinding';

export function getDefinition(
    document: TextDocument,
    position: Position,
    analysis?: AnalysisResult
): Location | null {
    if (!analysis) {
        return null;
    }

    const text = document.getText();
    const offset = document.offsetAt(position);

    // Find word at position
    let start = offset;
    let end = offset;
    while (start > 0 && /\w/.test(text[start - 1])) start--;
    while (end < text.length && /\w/.test(text[end])) end++;

    const word = text.substring(start, end);
    if (!word) {
        return null;
    }

    // Find definition
    for (const def of analysis.definitions) {
        if (def.name === word) {
            return {
                uri: document.uri,
                range: {
                    start: { line: def.line - 1, character: def.column - 1 },
                    end: { line: def.line - 1, character: def.column - 1 + def.name.length }
                }
            };
        }
    }

    return null;
}