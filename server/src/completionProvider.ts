import {
    CompletionItem,
    CompletionItemKind,
    Position,
    InsertTextFormat
} from 'vscode-languageserver/node';
import { TextDocument } from 'vscode-languageserver-textdocument';

import { AnalysisResult, SymbolDefinition } from './nativeBinding';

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

export function getCompletions(
    document: TextDocument,
    position: Position,
    analysis?: AnalysisResult
): CompletionItem[] {
    const completions: CompletionItem[] = [];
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
                kind: CompletionItemKind.Property,
                detail: prop.doc
            });
        }
        return completions;
    }

    // Add keywords
    for (const kw of keywords) {
        completions.push({
            label: kw,
            kind: CompletionItemKind.Keyword
        });
    }

    // Add built-in functions
    for (const func of builtinFunctions) {
        completions.push({
            label: func.name,
            kind: CompletionItemKind.Function,
            detail: func.signature,
            documentation: func.doc,
            insertText: `${func.name}($1)`,
            insertTextFormat: InsertTextFormat.Snippet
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

function symbolKindToCompletionKind(kind: string): CompletionItemKind {
    switch (kind.toLowerCase()) {
        case 'function':
            return CompletionItemKind.Function;
        case 'variable':
            return CompletionItemKind.Variable;
        case 'parameter':
            return CompletionItemKind.Variable;
        case 'class':
        case 'region':
        case 'analysis':
            return CompletionItemKind.Class;
        case 'object':
            return CompletionItemKind.Struct;
        default:
            return CompletionItemKind.Text;
    }
}