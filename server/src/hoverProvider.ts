import { Hover, Position, MarkupContent, MarkupKind } from 'vscode-languageserver/node';
import { TextDocument } from 'vscode-languageserver-textdocument';

// Keyword documentation
const keywordDocs: { [key: string]: string } = {
    'analysis': 'Defines an analysis block containing regions, objects, cuts, and histograms.',
    'region': 'Defines a selection region with specific cuts and criteria.',
    'object': 'Defines a physics object type (e.g., electrons, muons, jets).',
    'cut': 'Defines a selection cut or filter.',
    'histo': 'Defines a histogram for data visualization.',
    'histogram': 'Defines a histogram for data visualization.',
    'parameter': 'Declares a configurable parameter.',
    'observable': 'Defines an observable quantity.',
    'weight': 'Specifies event weights.',
    'systematic': 'Defines systematic uncertainties.',
    'define': 'Creates a named definition or alias.',
    'int': 'Integer type.',
    'float': 'Floating-point type.',
    'bool': 'Boolean type.',
    'string': 'String type.',
    'void': 'Void type (no return value).',
    'if': 'Conditional statement.',
    'else': 'Alternative branch of conditional.',
    'for': 'Loop statement.',
    'while': 'While loop statement.',
    'return': 'Return statement.',
    'true': 'Boolean true value.',
    'false': 'Boolean false value.',
    'and': 'Logical AND operator.',
    'or': 'Logical OR operator.',
    'not': 'Logical NOT operator.'
};

// Built-in function documentation
const functionDocs: { [key: string]: { signature: string; doc: string } } = {
    'abs': { signature: 'abs(x: float): float', doc: 'Returns the absolute value of x.' },
    'sqrt': { signature: 'sqrt(x: float): float', doc: 'Returns the square root of x.' },
    'pow': { signature: 'pow(base: float, exp: float): float', doc: 'Returns base raised to the power exp.' },
    'sin': { signature: 'sin(x: float): float', doc: 'Returns the sine of x (in radians).' },
    'cos': { signature: 'cos(x: float): float', doc: 'Returns the cosine of x (in radians).' },
    'tan': { signature: 'tan(x: float): float', doc: 'Returns the tangent of x (in radians).' },
    'log': { signature: 'log(x: float): float', doc: 'Returns the natural logarithm of x.' },
    'exp': { signature: 'exp(x: float): float', doc: 'Returns e raised to the power x.' },
    'min': { signature: 'min(a: float, b: float): float', doc: 'Returns the smaller of a and b.' },
    'max': { signature: 'max(a: float, b: float): float', doc: 'Returns the larger of a and b.' },
    'size': { signature: 'size(collection): int', doc: 'Returns the number of elements in the collection.' },
    'sum': { signature: 'sum(collection): float', doc: 'Returns the sum of all elements in the collection.' },
    'count': { signature: 'count(collection): int', doc: 'Returns the count of elements satisfying a condition.' },
    'dR': { signature: 'dR(obj1, obj2): float', doc: 'Returns the delta R (√(Δη² + Δφ²)) between two objects.' },
    'dPhi': { signature: 'dPhi(obj1, obj2): float', doc: 'Returns the delta phi between two objects.' },
    'dEta': { signature: 'dEta(obj1, obj2): float', doc: 'Returns the delta eta between two objects.' }
};

export function getHover(document: TextDocument, position: Position): Hover | null {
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

    // Check keywords
    if (keywordDocs[word]) {
        const content: MarkupContent = {
            kind: MarkupKind.Markdown,
            value: `**${word}** (keyword)\n\n${keywordDocs[word]}`
        };
        return { contents: content };
    }

    // Check functions
    if (functionDocs[word]) {
        const func = functionDocs[word];
        const content: MarkupContent = {
            kind: MarkupKind.Markdown,
            value: `**${word}** (function)\n\n\`\`\`\n${func.signature}\n\`\`\`\n\n${func.doc}`
        };
        return { contents: content };
    }

    return null;
}