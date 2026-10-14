"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getCompletions = getCompletions;
const node_1 = require("vscode-languageserver/node");
// ADL keywords
const keywords = [
    'analysis', 'region', 'object', 'cut', 'histo', 'histogram',
    'parameter', 'observable', 'weight', 'systematic', 'define',
    'int', 'float', 'bool', 'string', 'void',
    'if', 'else', 'for', 'while', 'return',
    'true', 'false', 'and', 'or', 'not'
];
// Built-in functions
const builtinFunctions = [
    { name: 'abs', signature: 'abs(x: float): float', doc: 'Absolute value' },
    { name: 'sqrt', signature: 'sqrt(x: float): float', doc: 'Square root' },
    { name: 'pow', signature: 'pow(base: float, exp: float): float', doc: 'Power' },
    { name: 'sin', signature: 'sin(x: float): float', doc: 'Sine' },
    { name: 'cos', signature: 'cos(x: float): float', doc: 'Cosine' },
    { name: 'tan', signature: 'tan(x: float): float', doc: 'Tangent' },
    { name: 'log', signature: 'log(x: float): float', doc: 'Natural logarithm' },
    { name: 'exp', signature: 'exp(x: float): float', doc: 'Exponential' },
    { name: 'min', signature: 'min(a: float, b: float): float', doc: 'Minimum' },
    { name: 'max', signature: 'max(a: float, b: float): float', doc: 'Maximum' },
    { name: 'size', signature: 'size(collection): int', doc: 'Collection size' },
    { name: 'sum', signature: 'sum(collection): float', doc: 'Sum of elements' },
    { name: 'count', signature: 'count(collection): int', doc: 'Count elements' },
    { name: 'dR', signature: 'dR(obj1, obj2): float', doc: 'Delta R between objects' },
    { name: 'dPhi', signature: 'dPhi(obj1, obj2): float', doc: 'Delta Phi between objects' },
    { name: 'dEta', signature: 'dEta(obj1, obj2): float', doc: 'Delta Eta between objects' }
];
// Common object properties
const objectProperties = [
    { name: 'pt', doc: 'Transverse momentum' },
    { name: 'eta', doc: 'Pseudorapidity' },
    { name: 'phi', doc: 'Azimuthal angle' },
    { name: 'mass', doc: 'Invariant mass' },
    { name: 'energy', doc: 'Energy' },
    { name: 'charge', doc: 'Electric charge' }
];
function getCompletions(document, position, analysis) {
    const completions = [];
    const text = document.getText();
    const offset = document.offsetAt(position);
    // Get current line up to cursor
    const lineStart = text.lastIndexOf('\n', offset - 1) + 1;
    const lineText = text.substring(lineStart, offset);
    // Check if we're after a dot (property access)
    if (lineText.trimEnd().endsWith('.')) {
        // Suggest object properties
        for (const prop of objectProperties) {
            completions.push({
                label: prop.name,
                kind: node_1.CompletionItemKind.Property,
                detail: prop.doc
            });
        }
        return completions;
    }
    // Add keywords
    for (const kw of keywords) {
        completions.push({
            label: kw,
            kind: node_1.CompletionItemKind.Keyword
        });
    }
    // Add built-in functions
    for (const func of builtinFunctions) {
        completions.push({
            label: func.name,
            kind: node_1.CompletionItemKind.Function,
            detail: func.signature,
            documentation: func.doc,
            insertText: `${func.name}($1)`,
            insertTextFormat: node_1.InsertTextFormat.Snippet
        });
    }
    // Add user-defined symbols from analysis
    if (analysis) {
        for (const def of analysis.definitions) {
            completions.push({
                label: def.name,
                kind: symbolKindToCompletionKind(def.kind),
                detail: def.kind
            });
        }
    }
    return completions;
}
function symbolKindToCompletionKind(kind) {
    switch (kind.toLowerCase()) {
        case 'function':
            return node_1.CompletionItemKind.Function;
        case 'variable':
            return node_1.CompletionItemKind.Variable;
        case 'parameter':
            return node_1.CompletionItemKind.Variable;
        case 'class':
        case 'region':
        case 'analysis':
            return node_1.CompletionItemKind.Class;
        case 'object':
            return node_1.CompletionItemKind.Struct;
        default:
            return node_1.CompletionItemKind.Text;
    }
}
//# sourceMappingURL=completionProvider.js.map