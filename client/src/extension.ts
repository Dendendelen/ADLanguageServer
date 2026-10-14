import * as path from 'path';
import { workspace, ExtensionContext, window } from 'vscode';

import {
    LanguageClient,
    LanguageClientOptions,
    ServerOptions,
    TransportKind
} from 'vscode-languageclient/node';

let client: LanguageClient;

export function activate(context: ExtensionContext) {
    // Path to server module
    const serverModule = context.asAbsolutePath(
        path.join('server', 'out', 'server.js')
    );

    // Server options - run in Node with IPC transport
    const serverOptions: ServerOptions = {
        run: { 
            module: serverModule, 
            transport: TransportKind.ipc 
        },
        debug: {
            module: serverModule,
            transport: TransportKind.ipc,
            options: { execArgv: ['--nolazy', '--inspect=6009'] }
        }
    };

    // Client options
    const clientOptions: LanguageClientOptions = {
        // Register for ADL files
        documentSelector: [{ scheme: 'file', language: 'adl' }],
        synchronize: {
            // Notify server about file changes to .adl files
            fileEvents: workspace.createFileSystemWatcher('**/*.adl')
        }
    };

    // Create and start the client
    client = new LanguageClient(
        'adlLanguageServer',
        'ADL Language Server',
        serverOptions,
        clientOptions
    );

    // Start the client (also starts the server)
    client.start().catch((err: Error) => {
        window.showErrorMessage(`Failed to start ADL Language Server: ${err.message}`);
    });
}

export function deactivate(): Promise<void> | undefined {
    if (!client) {
        return undefined;
    }
    return client.stop();
}