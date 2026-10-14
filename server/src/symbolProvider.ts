import { DocumentSymbol, SymbolKind, Range } from 'vscode-languageserver/node';
import { TextDocument } from 'vscode-languageserver-textdocument';

import { AnalysisResult, SymbolDefinition } from './nativeBinding';

export function getDocumentSymbols(
    document: TextDocument,
    analysis?: AnalysisResult
): DocumentSymbol[] {
    const symbols: DocumentSymbol[] = [];

    if (!analysis) {
        return symbols;
    }

    for (const def of analysis.definitions) {
        const range: Range = {
            start: { line: def.line - 1, character: def.column - 1 },
            end: { line: def.endLine - 1, character: def.endColumn - 1 }
        };

        symbols.push({
            name: def.name,
            kind: stringToSymbolKind(def.kind),
            range: range,
            selectionRange: range
        });
    }

    return symbols;
}

function stringToSymbolKind(kind: string): SymbolKind {
    switch (kind.toLowerCase()) {
        case 'function':
            return SymbolKind.Function;
        case 'variable':
            return SymbolKind.Variable;
        case 'parameter':
            return SymbolKind.Variable;
        case 'class':
        case 'analysis':
            return SymbolKind.Class;
        case 'region':
            return SymbolKind.Namespace;
        case 'object':
            return SymbolKind.Struct;
        case 'cut':
            return SymbolKind.Event;
        case 'histogram':
        case 'histo':
            return SymbolKind.Field;
        default:
            return SymbolKind.Variable;
    }
}