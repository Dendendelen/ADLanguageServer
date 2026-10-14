"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getDocumentSymbols = getDocumentSymbols;
const node_1 = require("vscode-languageserver/node");
function getDocumentSymbols(document, analysis) {
    const symbols = [];
    if (!analysis) {
        return symbols;
    }
    for (const def of analysis.definitions) {
        const range = {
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
function stringToSymbolKind(kind) {
    switch (kind.toLowerCase()) {
        case 'function':
            return node_1.SymbolKind.Function;
        case 'variable':
            return node_1.SymbolKind.Variable;
        case 'parameter':
            return node_1.SymbolKind.Variable;
        case 'class':
        case 'analysis':
            return node_1.SymbolKind.Class;
        case 'region':
            return node_1.SymbolKind.Namespace;
        case 'object':
            return node_1.SymbolKind.Struct;
        case 'cut':
            return node_1.SymbolKind.Event;
        case 'histogram':
        case 'histo':
            return node_1.SymbolKind.Field;
        default:
            return node_1.SymbolKind.Variable;
    }
}
//# sourceMappingURL=symbolProvider.js.map