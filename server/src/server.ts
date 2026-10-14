import {
    createConnection,
    TextDocuments,
    ProposedFeatures,
    InitializeParams,
    InitializeResult,
    TextDocumentSyncKind,
    Diagnostic,
    DiagnosticSeverity,
    CompletionItem,
    TextDocumentPositionParams,
    DocumentSymbolParams,
    Hover,
    DocumentSymbol,
    Location,
    SignatureHelp,
    DidChangeConfigurationParams,
    TextDocumentChangeEvent,
    ReferenceParams
} from 'vscode-languageserver/node';

import { TextDocument } from 'vscode-languageserver-textdocument';

import { parseSource, analyzeSource, AnalysisResult } from './nativeBinding';
import { getCompletions } from './completionProvider';
import { getHover } from './hoverProvider';
import { getDocumentSymbols } from './symbolProvider';
import { getDefinition } from './definitionProvider';
import { getSignatureHelp } from './signatureProvider';

// Create connection using Node's IPC
const connection = createConnection(ProposedFeatures.all);

// Document manager
const documents: TextDocuments<TextDocument> = new TextDocuments(TextDocument);

// Cache for analysis results
const analysisCache: Map<string, AnalysisResult> = new Map();

// Server settings
interface Settings {
    maxNumberOfProblems: number;
    enableSemanticAnalysis: boolean;
}

const defaultSettings: Settings = {
    maxNumberOfProblems: 100,
    enableSemanticAnalysis: true
};

let globalSettings: Settings = defaultSettings;

// Initialize
connection.onInitialize((params: InitializeParams): InitializeResult => {
    return {
        capabilities: {
            textDocumentSync: TextDocumentSyncKind.Incremental,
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
connection.onDidChangeConfiguration((change: DidChangeConfigurationParams) => {
    globalSettings = (change.settings?.adl as Settings) || defaultSettings;
    documents.all().forEach(validateDocument);
});

// Validate document
async function validateDocument(document: TextDocument): Promise<void> {
    const diagnostics: Diagnostic[] = [];
    const text = document.getText();

    try {
        const result = analyzeSource(text);
        analysisCache.set(document.uri, result);

        // Convert errors to diagnostics
        for (const error of result.errors) {
            // Parse error message for line/column if available
            const match = error.match(/line (\d+)/i);
            const line = match ? parseInt(match[1], 10) - 1 : 0;

            diagnostics.push({
                severity: DiagnosticSeverity.Error,
                range: {
                    start: { line, character: 0 },
                    end: { line, character: Number.MAX_VALUE }
                },
                message: error,
                source: 'adl'
            });
        }
    } catch (e) {
        diagnostics.push({
            severity: DiagnosticSeverity.Error,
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
documents.onDidChangeContent((change: TextDocumentChangeEvent<TextDocument>) => {
    validateDocument(change.document);
});

documents.onDidClose((event: TextDocumentChangeEvent<TextDocument>) => {
    analysisCache.delete(event.document.uri);
    connection.sendDiagnostics({ uri: event.document.uri, diagnostics: [] });
});

// Completion
connection.onCompletion((params: TextDocumentPositionParams): CompletionItem[] => {
    const document = documents.get(params.textDocument.uri);
    if (!document) return [];
    
    const analysis = analysisCache.get(params.textDocument.uri);
    return getCompletions(document, params.position, analysis);
});

// Hover
connection.onHover((params: TextDocumentPositionParams): Hover | null => {
    const document = documents.get(params.textDocument.uri);
    if (!document) return null;
    
    return getHover(document, params.position);
});

// Document symbols
connection.onDocumentSymbol((params: DocumentSymbolParams): DocumentSymbol[] => {
    const document = documents.get(params.textDocument.uri);
    if (!document) return [];
    
    const analysis = analysisCache.get(params.textDocument.uri);
    return getDocumentSymbols(document, analysis);
});

// Go to definition
connection.onDefinition((params: TextDocumentPositionParams): Location | null => {
    const document = documents.get(params.textDocument.uri);
    if (!document) return null;
    
    const analysis = analysisCache.get(params.textDocument.uri);
    return getDefinition(document, params.position, analysis);
});

// Find references
connection.onReferences((params: ReferenceParams): Location[] => {
    const document = documents.get(params.textDocument.uri);
    if (!document) return [];
    
    const analysis = analysisCache.get(params.textDocument.uri);
    if (!analysis) return [];

    // Get word at position
    const text = document.getText();
    const offset = document.offsetAt(params.position);
    
    // Find word boundaries
    let start = offset;
    let end = offset;
    while (start > 0 && /\w/.test(text[start - 1])) start--;
    while (end < text.length && /\w/.test(text[end])) end++;
    
    const word = text.substring(start, end);
    if (!word) return [];

    // Find all references
    const locations: Location[] = [];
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
connection.onSignatureHelp((params: TextDocumentPositionParams): SignatureHelp | null => {
    const document = documents.get(params.textDocument.uri);
    if (!document) return null;
    
    return getSignatureHelp(document, params.position);
});

// Listen
documents.listen(connection);
connection.listen();