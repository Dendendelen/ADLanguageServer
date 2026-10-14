"use strict";
/**
 * TypeScript bindings for the native ADL module
 */
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.ASTType = exports.TokenType = void 0;
exports.parseSource = parseSource;
exports.analyzeSource = analyzeSource;
exports.getTokenTypeName = getTokenTypeName;
exports.getASTTypeName = getASTTypeName;
const path = __importStar(require("path"));
const fs = __importStar(require("fs"));
// Find the native module - try multiple paths
function loadNativeModule() {
    const possiblePaths = [
        path.join(__dirname, '..', '..', '..', 'build', 'Release', 'adl_native.node'),
        path.join(__dirname, '..', '..', 'build', 'Release', 'adl_native.node'),
        path.join(process.cwd(), 'build', 'Release', 'adl_native.node')
    ];
    for (const p of possiblePaths) {
        if (fs.existsSync(p)) {
            console.error(`Loading native module from: ${p}`);
            return require(p);
        }
    }
    console.error('Native module not found');
    return null;
}
let adlNative;
try {
    adlNative = loadNativeModule();
}
catch (e) {
    console.error('Failed to load native module:', e);
    adlNative = null;
}
// Re-export enums from native module (or empty if not loaded)
exports.TokenType = adlNative?.Lexer?.getTokenTypes?.() ?? {};
exports.ASTType = adlNative?.Parser?.getAstTypes?.() ?? {};
/**
 * High-level API for parsing ADL source code from string
 */
function parseSource(source) {
    const errors = [];
    const tokens = [];
    const symbols = [];
    if (!adlNative) {
        return { ast: null, tokens, symbols, errors: ['Native module not loaded'] };
    }
    try {
        // Tokenize with Lexer
        const lexer = new adlNative.Lexer();
        const lexSuccess = lexer.tokenize(source);
        // Get lexer errors
        const lexerErrors = lexer.getErrors();
        if (lexerErrors && lexerErrors.length > 0) {
            errors.push(...lexerErrors);
        }
        // Get tokens
        if (lexSuccess) {
            const rawTokens = lexer.getNonWhitespaceTokens();
            if (rawTokens) {
                tokens.push(...rawTokens);
            }
        }
        // Parse with Parser (standalone, doesn't need lexer)
        const parser = new adlNative.Parser();
        const parseSuccess = parser.parse(source);
        // Get parser errors
        const parserErrors = parser.getErrors();
        if (parserErrors && parserErrors.length > 0) {
            errors.push(...parserErrors);
        }
        let ast = null;
        if (parseSuccess) {
            ast = parser.getAST();
            // Get symbols directly from parser
            const rawSymbols = parser.getSymbols();
            if (rawSymbols) {
                symbols.push(...rawSymbols);
            }
        }
        return { ast, tokens, symbols, errors };
    }
    catch (e) {
        return {
            ast: null,
            tokens,
            symbols,
            errors: [`Exception: ${e instanceof Error ? e.message : String(e)}`]
        };
    }
}
/**
 * Analyze ADL source code
 */
function analyzeSource(source) {
    const definitions = [];
    const references = [];
    const errors = [];
    // Try native parsing
    if (adlNative) {
        try {
            const { tokens, symbols, errors: parseErrors } = parseSource(source);
            errors.push(...parseErrors);
            // Convert parser symbols to definitions
            for (const sym of symbols) {
                if (sym.name) {
                    definitions.push({
                        name: sym.name,
                        kind: sym.kind,
                        line: sym.line,
                        column: sym.column,
                        endLine: sym.endLine,
                        endColumn: sym.endColumn
                    });
                }
            }
            // Extract references from tokens (identifiers)
            for (const token of tokens) {
                const tn = token.typeName?.toUpperCase() || '';
                if (tn === 'VARNAME' || tn === 'IDENTIFIER' || tn === 'ID') {
                    references.push({
                        name: token.lexeme,
                        line: token.line,
                        column: token.column,
                        isDefinition: false
                    });
                }
            }
        }
        catch (e) {
            errors.push(e instanceof Error ? e.message : String(e));
        }
    }
    // Fallback: simple regex-based analysis if no definitions found
    if (definitions.length === 0 && errors.length === 0) {
        extractDefinitionsWithRegex(source, definitions, references);
    }
    return { definitions, references, errors };
}
/**
 * Fallback regex-based definition extraction
 */
function extractDefinitionsWithRegex(source, definitions, references) {
    const lines = source.split('\n');
    const patterns = [
        { regex: /\b(region)\s+(\w+)/gi, kind: 'region' },
        { regex: /\b(object)\s+(\w+)/gi, kind: 'object' },
        { regex: /\b(define)\s+(\w+)/gi, kind: 'definition' },
        { regex: /\b(histo)\s+(\w+)/gi, kind: 'histogram' },
        { regex: /\b(table)\s+(\w+)/gi, kind: 'table' },
    ];
    lines.forEach((line, lineIndex) => {
        for (const { regex, kind } of patterns) {
            regex.lastIndex = 0;
            let match;
            while ((match = regex.exec(line)) !== null) {
                const name = match[2];
                const column = match.index + match[1].length + 1;
                definitions.push({
                    name,
                    kind,
                    line: lineIndex + 1,
                    column: column + 1,
                    endLine: lineIndex + 1,
                    endColumn: column + 1 + name.length
                });
            }
        }
        // Find identifiers as references
        const identifierRegex = /\b([a-zA-Z_]\w*)\b/g;
        const keywords = new Set([
            'region', 'object', 'define', 'histo', 'table', 'cut', 'select',
            'reject', 'weight', 'take', 'using', 'int', 'float', 'bool',
            'if', 'else', 'for', 'while', 'return', 'true', 'false',
            'and', 'or', 'not', 'abs', 'sqrt', 'sin', 'cos', 'tan',
            'log', 'exp', 'min', 'max', 'sum', 'size', 'count'
        ]);
        let match;
        while ((match = identifierRegex.exec(line)) !== null) {
            if (!keywords.has(match[1].toLowerCase())) {
                references.push({
                    name: match[1],
                    line: lineIndex + 1,
                    column: match.index + 1,
                    isDefinition: false
                });
            }
        }
    });
}
/**
 * Get token type name from enum value
 */
function getTokenTypeName(type) {
    if (adlNative?.Lexer?.tokenTypeToString) {
        return adlNative.Lexer.tokenTypeToString(type);
    }
    for (const [name, value] of Object.entries(exports.TokenType)) {
        if (value === type) {
            return name;
        }
    }
    return 'UNKNOWN';
}
/**
 * Get AST type name from enum value
 */
function getASTTypeName(type) {
    if (adlNative?.Parser?.astTypeToString) {
        return adlNative.Parser.astTypeToString(type);
    }
    for (const [name, value] of Object.entries(exports.ASTType)) {
        if (value === type) {
            return name;
        }
    }
    return 'UNKNOWN';
}
//# sourceMappingURL=nativeBinding.js.map