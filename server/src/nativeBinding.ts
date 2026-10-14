/**
 * TypeScript bindings for the native ADL module
 */

import * as path from 'path';
import * as fs from 'fs';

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

let adlNative: any;
try {
    adlNative = loadNativeModule();
} catch (e) {
    console.error('Failed to load native module:', e);
    adlNative = null;
}

// Re-export enums from native module (or empty if not loaded)
export const TokenType = adlNative?.Lexer?.getTokenTypes?.() ?? {};
export const ASTType = adlNative?.Parser?.getAstTypes?.() ?? {};

// Token interface matching C++ wrapper output
export interface Token {
    type: number;
    typeName: string;
    lexeme: string;
    line: number;
    column: number;
}

// AST Node interface matching C++ wrapper output
export interface ASTNode {
    type: number;
    typeName: string;
    depth: number;
    line?: number;
    column?: number;
    lexeme?: string;
    tokenType?: number;
    tokenTypeName?: string;
    children: ASTNode[];
}

// Symbol from parser's getSymbols()
export interface ParserSymbol {
    name: string;
    kind: string;
    line: number;
    column: number;
    endLine: number;
    endColumn: number;
    lspKind: number;
    astType: number;
    astTypeName: string;
}

// Symbol definition for LSP (our format)
export interface SymbolDefinition {
    name: string;
    kind: string;
    line: number;
    column: number;
    endLine: number;
    endColumn: number;
}

// Reference information for LSP
export interface Reference {
    name: string;
    line: number;
    column: number;
    isDefinition: boolean;
}

// Analysis result
export interface AnalysisResult {
    definitions: SymbolDefinition[];
    references: Reference[];
    errors: string[];
}

/**
 * High-level API for parsing ADL source code from string
 */
export function parseSource(source: string): { 
    ast: ASTNode | null; 
    tokens: Token[]; 
    symbols: ParserSymbol[];
    errors: string[] 
} {
    const errors: string[] = [];
    const tokens: Token[] = [];
    const symbols: ParserSymbol[] = [];
    
    if (!adlNative) {
        return { ast: null, tokens, symbols, errors: ['Native module not loaded'] };
    }

    try {
        // Tokenize with Lexer
        const lexer = new adlNative.Lexer();
        const lexSuccess = lexer.tokenize(source);
        
        // Get lexer errors
        const lexerErrors = lexer.getErrors() as string[];
        if (lexerErrors && lexerErrors.length > 0) {
            errors.push(...lexerErrors);
        }
        
        // Get tokens
        if (lexSuccess) {
            const rawTokens = lexer.getNonWhitespaceTokens() as Token[];
            if (rawTokens) {
                tokens.push(...rawTokens);
            }
        }
        
        // Parse with Parser (standalone, doesn't need lexer)
        const parser = new adlNative.Parser();
        const parseSuccess = parser.parse(source);
        
        // Get parser errors
        const parserErrors = parser.getErrors() as string[];
        if (parserErrors && parserErrors.length > 0) {
            errors.push(...parserErrors);
        }
        
        let ast: ASTNode | null = null;
        if (parseSuccess) {
            ast = parser.getAST() as ASTNode | null;
            
            // Get symbols directly from parser
            const rawSymbols = parser.getSymbols() as ParserSymbol[];
            if (rawSymbols) {
                symbols.push(...rawSymbols);
            }
        }
        
        return { ast, tokens, symbols, errors };
    } catch (e) {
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
export function analyzeSource(source: string): AnalysisResult {
    const definitions: SymbolDefinition[] = [];
    const references: Reference[] = [];
    const errors: string[] = [];
    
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
        } catch (e) {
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
function extractDefinitionsWithRegex(
    source: string, 
    definitions: SymbolDefinition[], 
    references: Reference[]
): void {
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
export function getTokenTypeName(type: number): string {
    if (adlNative?.Lexer?.tokenTypeToString) {
        return adlNative.Lexer.tokenTypeToString(type);
    }
    for (const [name, value] of Object.entries(TokenType)) {
        if (value === type) {
            return name;
        }
    }
    return 'UNKNOWN';
}

/**
 * Get AST type name from enum value
 */
export function getASTTypeName(type: number): string {
    if (adlNative?.Parser?.astTypeToString) {
        return adlNative.Parser.astTypeToString(type);
    }
    for (const [name, value] of Object.entries(ASTType)) {
        if (value === type) {
            return name;
        }
    }
    return 'UNKNOWN';
}