"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const node_1 = require("vscode-languageserver/node");
const vscode_languageserver_textdocument_1 = require("vscode-languageserver-textdocument");
const nativeBinding_1 = require("./nativeBinding");
const completionProvider_1 = require("./completionProvider");
const hoverProvider_1 = require("./hoverProvider");
const symbolProvider_1 = require("./symbolProvider");
const definitionProvider_1 = require("./definitionProvider");
const signatureProvider_1 = require("./signatureProvider");
// Create connection using Node's IPC
const connection = (0, node_1.createConnection)(node_1.ProposedFeatures.all);
// Document manager
const documents = new node_1.TextDocuments(vscode_languageserver_textdocument_1.TextDocument);
// Cache for analysis results
const analysisCache = new Map();
const defaultSettings = {
    maxNumberOfProblems: 100,
    enableSemanticAnalysis: true
};
let globalSettings = defaultSettings;
// Initialize
connection.onInitialize((params) => {
    return {
        capabilities: {
            textDocumentSync: node_1.TextDocumentSyncKind.Incremental,
            completionProvider: {
                resolveProvider: false,
                triggerCharacters: ['.', ':', '<']
            },
            hoverProvider: true,
            documentSymbolProvider: true,
            definitionProvider: true,
            referencesProvider: true,
            signatureHelpProvider: {
                triggerCharacters: ['(', ',']
            }
        }
    };
});
// Configuration change
connection.onDidChangeConfiguration((change) => {
    globalSettings = change.settings?.adl || defaultSettings;
    documents.all().forEach(validateDocument);
});
// Validate document
async function validateDocument(document) {
    const diagnostics = [];
    const text = document.getText();
    try {
        const result = (0, nativeBinding_1.analyzeSource)(text);
        analysisCache.set(document.uri, result);
        // Convert errors to diagnostics
        for (const error of result.errors) {
            // Parse error message for line/column if available
            const match = error.match(/line (\d+)/i);
            const line = match ? parseInt(match[1], 10) - 1 : 0;
            diagnostics.push({
                severity: node_1.DiagnosticSeverity.Error,
                range: {
                    start: { line, character: 0 },
                    end: { line, character: Number.MAX_VALUE }
                },
                message: error,
                source: 'adl'
            });
        }
    }
    catch (e) {
        diagnostics.push({
            severity: node_1.DiagnosticSeverity.Error,
            range: {
                start: { line: 0, character: 0 },
                end: { line: 0, character: Number.MAX_VALUE }
            },
            message: e instanceof Error ? e.message : String(e),
            source: 'adl'
        });
    }
    connection.sendDiagnostics({ uri: document.uri, diagnostics });
}
// Document events
documents.onDidChangeContent((change) => {
    validateDocument(change.document);
});
documents.onDidClose((event) => {
    analysisCache.delete(event.document.uri);
    connection.sendDiagnostics({ uri: event.document.uri, diagnostics: [] });
});
// Completion
connection.onCompletion((params) => {
    const document = documents.get(params.textDocument.uri);
    if (!document)
        return [];
    const analysis = analysisCache.get(params.textDocument.uri);
    return (0, completionProvider_1.getCompletions)(document, params.position, analysis);
});
// Hover
connection.onHover((params) => {
    const document = documents.get(params.textDocument.uri);
    if (!document)
        return null;
    return (0, hoverProvider_1.getHover)(document, params.position);
});
// Document symbols
connection.onDocumentSymbol((params) => {
    const document = documents.get(params.textDocument.uri);
    if (!document)
        return [];
    const analysis = analysisCache.get(params.textDocument.uri);
    return (0, symbolProvider_1.getDocumentSymbols)(document, analysis);
});
// Go to definition
connection.onDefinition((params) => {
    const document = documents.get(params.textDocument.uri);
    if (!document)
        return null;
    const analysis = analysisCache.get(params.textDocument.uri);
    return (0, definitionProvider_1.getDefinition)(document, params.position, analysis);
});
// Find references
connection.onReferences((params) => {
    const document = documents.get(params.textDocument.uri);
    if (!document)
        return [];
    const analysis = analysisCache.get(params.textDocument.uri);
    if (!analysis)
        return [];
    // Get word at position
    const text = document.getText();
    const offset = document.offsetAt(params.position);
    // Find word boundaries
    let start = offset;
    let end = offset;
    while (start > 0 && /\w/.test(text[start - 1]))
        start--;
    while (end < text.length && /\w/.test(text[end]))
        end++;
    const word = text.substring(start, end);
    if (!word)
        return [];
    // Find all references
    const locations = [];
    for (const ref of analysis.references) {
        if (ref.name === word) {
            locations.push({
                uri: params.textDocument.uri,
                range: {
                    start: { line: ref.line - 1, character: ref.column - 1 },
                    end: { line: ref.line - 1, character: ref.column - 1 + ref.name.length }
                }
            });
        }
    }
    return locations;
});
// Signature help
connection.onSignatureHelp((params) => {
    const document = documents.get(params.textDocument.uri);
    if (!document)
        return null;
    return (0, signatureProvider_1.getSignatureHelp)(document, params.position);
});
// Listen
documents.listen(connection);
connection.listen();
//# sourceMappingURL=server.js.map