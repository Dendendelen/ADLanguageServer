#!/usr/bin/env node
/**
 * Generates TypeScript type definitions from the native module.
 * Run after building native module: node scripts/generate-types.js
 */

const fs = require('fs');
const path = require('path');

// Load native module
const addonPath = path.join(__dirname, '..', 'build', 'Release', 'adl_native.node');
let adlNative;

try {
    adlNative = require(addonPath);
} catch (e) {
    console.error('Native module not found. Build it first with: npm run build:native');
    process.exit(1);
}

// Get enum values from native module
const tokenTypes = adlNative.TokenType;
const astTypes = adlNative.AstType;

// Generate TypeScript interface for TokenType
function generateTokenTypeInterface() {
    let code = '// Auto-generated from native module - do not edit manually\n';
    code += '// Generated: ' + new Date().toISOString() + '\n\n';
    code += 'export interface TokenTypeEnum {\n';
    
    for (const [name, value] of Object.entries(tokenTypes)) {
        code += `    ${name}: ${value};\n`;
    }
    
    code += '}\n\n';
    
    // Also generate a const object for runtime use
    code += 'export const TokenType: TokenTypeEnum = {\n';
    for (const [name, value] of Object.entries(tokenTypes)) {
        code += `    ${name}: ${value},\n`;
    }
    code += '} as const;\n';
    
    return code;
}

// Generate TypeScript interface for AstType
function generateAstTypeInterface() {
    let code = 'export interface AstTypeEnum {\n';
    
    for (const [name, value] of Object.entries(astTypes)) {
        code += `    ${name}: ${value};\n`;
    }
    
    code += '}\n\n';
    
    code += 'export const AstType: AstTypeEnum = {\n';
    for (const [name, value] of Object.entries(astTypes)) {
        code += `    ${name}: ${value},\n`;
    }
    code += '} as const;\n';
    
    return code;
}

// Generate helper functions
function generateHelperFunctions() {
    let code = '\n// Helper functions\n\n';
    
    // Token type to string map
    code += 'export const tokenTypeNames: { [key: number]: string } = {\n';
    for (const [name, value] of Object.entries(tokenTypes)) {
        code += `    ${value}: '${name}',\n`;
    }
    code += '};\n\n';
    
    // AST type to string map
    code += 'export const astTypeNames: { [key: number]: string } = {\n';
    for (const [name, value] of Object.entries(astTypes)) {
        code += `    ${value}: '${name}',\n`;
    }
    code += '};\n\n';
    
    // Helper functions
    code += `
export function tokenTypeToString(type: number): string {
    return tokenTypeNames[type] || 'UNKNOWN';
}

export function astTypeToString(type: number): string {
    return astTypeNames[type] || 'UNKNOWN';
}

export function isBlockKeyword(tokenType: number): boolean {
    return tokenType === TokenType.DEF ||
           tokenType === TokenType.OBJ ||
           tokenType === TokenType.REG ||
           tokenType === TokenType.COMP ||
           tokenType === TokenType.HISTOLIST ||
           tokenType === TokenType.ADLINFO ||
           tokenType === TokenType.TABLE;
}

export function isDefinitionNode(astType: number): boolean {
    return astType === AstType.DEFINITION ||
           astType === AstType.OBJECT ||
           astType === AstType.REGION ||
           astType === AstType.COMPOSITE ||
           astType === AstType.TABLE_DEF ||
           astType === AstType.HISTO_LIST;
}

export function isExternalNode(astType: number): boolean {
    return astType === AstType.EXTERN_ATTR ||
           astType === AstType.EXTERN_FUN ||
           astType === AstType.EXTERN_PARTICLE;
}
`;
    
    return code;
}

// Main
const outputPath = path.join(__dirname, '..', 'server', 'src', 'generated', 'types.ts');

// Ensure directory exists
const outputDir = path.dirname(outputPath);
if (!fs.existsSync(outputDir)) {
    fs.mkdirSync(outputDir, { recursive: true });
}

// Generate and write
const content = generateTokenTypeInterface() + '\n' + generateAstTypeInterface() + generateHelperFunctions();
fs.writeFileSync(outputPath, content);

console.log(`Generated: ${outputPath}`);
console.log(`  Token types: ${Object.keys(tokenTypes).length}`);
console.log(`  AST types: ${Object.keys(astTypes).length}`);