"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getSignatureHelp = getSignatureHelp;
// Function signatures
const functionSignatures = {
    'abs': { params: ['x: float'], doc: 'Absolute value' },
    'sqrt': { params: ['x: float'], doc: 'Square root' },
    'pow': { params: ['base: float', 'exp: float'], doc: 'Power function' },
    'sin': { params: ['x: float'], doc: 'Sine function' },
    'cos': { params: ['x: float'], doc: 'Cosine function' },
    'tan': { params: ['x: float'], doc: 'Tangent function' },
    'log': { params: ['x: float'], doc: 'Natural logarithm' },
    'exp': { params: ['x: float'], doc: 'Exponential function' },
    'min': { params: ['a: float', 'b: float'], doc: 'Minimum of two values' },
    'max': { params: ['a: float', 'b: float'], doc: 'Maximum of two values' },
    'size': { params: ['collection'], doc: 'Size of collection' },
    'sum': { params: ['collection'], doc: 'Sum of elements' },
    'count': { params: ['collection'], doc: 'Count of elements' },
    'dR': { params: ['obj1', 'obj2'], doc: 'Delta R between objects' },
    'dPhi': { params: ['obj1', 'obj2'], doc: 'Delta phi between objects' },
    'dEta': { params: ['obj1', 'obj2'], doc: 'Delta eta between objects' }
};
function getSignatureHelp(document, position) {
    const text = document.getText();
    const offset = document.offsetAt(position);
    // Find the function call context
    const textBefore = text.substring(0, offset);
    // Find opening parenthesis
    let parenDepth = 0;
    let funcStart = -1;
    for (let i = textBefore.length - 1; i >= 0; i--) {
        const char = textBefore[i];
        if (char === ')') {
            parenDepth++;
        }
        else if (char === '(') {
            if (parenDepth === 0) {
                funcStart = i;
                break;
            }
            parenDepth--;
        }
    }
    if (funcStart === -1) {
        return null;
    }
    // Find function name
    let nameEnd = funcStart;
    let nameStart = funcStart - 1;
    while (nameStart >= 0 && /\w/.test(textBefore[nameStart])) {
        nameStart--;
    }
    nameStart++;
    const funcName = textBefore.substring(nameStart, nameEnd);
    const sig = functionSignatures[funcName];
    if (!sig) {
        return null;
    }
    // Count commas to determine active parameter
    const argsText = textBefore.substring(funcStart + 1);
    let activeParam = 0;
    let depth = 0;
    for (const char of argsText) {
        if (char === '(' || char === '[')
            depth++;
        else if (char === ')' || char === ']')
            depth--;
        else if (char === ',' && depth === 0)
            activeParam++;
    }
    // Build signature
    const paramInfos = sig.params.map(p => ({
        label: p
    }));
    const signature = {
        label: `${funcName}(${sig.params.join(', ')})`,
        documentation: sig.doc,
        parameters: paramInfos
    };
    return {
        signatures: [signature],
        activeSignature: 0,
        activeParameter: Math.min(activeParam, sig.params.length - 1)
    };
}
//# sourceMappingURL=signatureProvider.js.map