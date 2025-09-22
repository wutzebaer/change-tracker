import * as fs from 'fs';
import * as path from 'path';
import { simpleGit, SimpleGit } from 'simple-git';
import * as vscode from 'vscode';

let changeTracker: ChangeTracker | undefined;

export function activate(context: vscode.ExtensionContext) {
    console.log('Cursor Change Tracker is now active!');

    changeTracker = new ChangeTracker(context);
    changeTracker.start();

    // Register commands
    const enableCommand = vscode.commands.registerCommand('cursorChangeTracker.enable', () => {
        changeTracker?.enable();
        vscode.window.showInformationMessage('Cursor Change Tracker enabled');
    });

    const disableCommand = vscode.commands.registerCommand('cursorChangeTracker.disable', () => {
        changeTracker?.disable();
        vscode.window.showInformationMessage('Cursor Change Tracker disabled');
    });

    const viewLogCommand = vscode.commands.registerCommand('cursorChangeTracker.viewLog', () => {
        changeTracker?.viewLog();
    });

    context.subscriptions.push(enableCommand, disableCommand, viewLogCommand);
}

export function deactivate() {
    changeTracker?.stop();
}

class ChangeTracker {
    private timer: NodeJS.Timeout | undefined;
    private git: SimpleGit | undefined;
    private workspaceRoot: string | undefined;
    private enabled: boolean = true;

    constructor(private context: vscode.ExtensionContext) {
        this.workspaceRoot = vscode.workspace.workspaceFolders?.[0]?.uri.fsPath;
        if (this.workspaceRoot) {
            this.git = simpleGit(this.workspaceRoot);
        }
    }

    start() {
        if (!this.workspaceRoot) {
            vscode.window.showWarningMessage('Cursor Change Tracker: No workspace folder found');
            return;
        }

        this.updateTimer();

        // Listen for configuration changes
        vscode.workspace.onDidChangeConfiguration((e) => {
            if (e.affectsConfiguration('cursorChangeTracker')) {
                this.updateTimer();
            }
        });
    }

    stop() {
        if (this.timer) {
            clearInterval(this.timer);
            this.timer = undefined;
        }
    }

    enable() {
        this.enabled = true;
        this.updateTimer();
    }

    disable() {
        this.enabled = false;
        this.stop();
    }

    private updateTimer() {
        this.stop();

        const config = vscode.workspace.getConfiguration('cursorChangeTracker');
        const enabled = config.get<boolean>('enabled', true);
        const interval = config.get<number>('interval', 5);

        this.enabled = enabled;

        if (this.enabled && this.workspaceRoot) {
            this.timer = setInterval(() => {
                this.trackChanges();
            }, interval * 60 * 1000); // Convert minutes to milliseconds

            console.log(`Cursor Change Tracker: Tracking enabled, interval: ${interval} minutes`);
        }
    }

    private async trackChanges() {
        if (!this.git || !this.workspaceRoot || !this.enabled) {
            return;
        }

        try {
            // Check if we're in a git repository
            const isRepo = await this.git.checkIsRepo();
            if (!isRepo) {
                console.log('Cursor Change Tracker: Not a git repository');
                return;
            }

            // Get git status and diff
            const status = await this.git.status();
            const diff = await this.git.diff(['--cached', '--name-status']);
            const workingDiff = await this.git.diff(['--name-status']);

            // If there are no changes, skip
            if (!status.modified.length && !status.created.length && !status.deleted.length &&
                !diff && !workingDiff) {
                return;
            }

            // Generate summary
            const summary = this.generateSummary(status, diff, workingDiff);

            // Log the activity
            await this.logActivity(summary);

        } catch (error) {
            console.error('Cursor Change Tracker: Error tracking changes:', error);
        }
    }

    private generateSummary(status: any, stagedDiff: string, workingDiff: string): string {
        const timestamp = new Date().toISOString();
        let summary = `[${timestamp}] Activity Summary:\n`;

        // Modified files
        if (status.modified.length > 0) {
            summary += `  Modified: ${status.modified.join(', ')}\n`;
        }

        // Created files
        if (status.created.length > 0) {
            summary += `  Created: ${status.created.join(', ')}\n`;
        }

        // Deleted files
        if (status.deleted.length > 0) {
            summary += `  Deleted: ${status.deleted.join(', ')}\n`;
        }

        // Staged changes
        if (stagedDiff) {
            summary += `  Staged changes detected\n`;
        }

        // Working directory changes
        if (workingDiff) {
            summary += `  Working directory changes detected\n`;
        }

        summary += '\n';
        return summary;
    }

    private async logActivity(summary: string) {
        if (!this.workspaceRoot) {
            return;
        }

        const config = vscode.workspace.getConfiguration('cursorChangeTracker');
        const logPath = config.get<string>('logPath', '.cursor/activity.log');
        const fullLogPath = path.join(this.workspaceRoot, logPath);
        const logDir = path.dirname(fullLogPath);

        try {
            // Ensure log directory exists
            if (!fs.existsSync(logDir)) {
                fs.mkdirSync(logDir, { recursive: true });
            }

            // Append to log file
            fs.appendFileSync(fullLogPath, summary);
            console.log('Cursor Change Tracker: Activity logged');

        } catch (error) {
            console.error('Cursor Change Tracker: Error writing log:', error);
            vscode.window.showErrorMessage(`Cursor Change Tracker: Error writing to log file: ${error}`);
        }
    }

    async viewLog() {
        if (!this.workspaceRoot) {
            vscode.window.showWarningMessage('No workspace folder found');
            return;
        }

        const config = vscode.workspace.getConfiguration('cursorChangeTracker');
        const logPath = config.get<string>('logPath', '.cursor/activity.log');
        const fullLogPath = path.join(this.workspaceRoot, logPath);

        try {
            if (fs.existsSync(fullLogPath)) {
                const uri = vscode.Uri.file(fullLogPath);
                await vscode.window.showTextDocument(uri);
            } else {
                vscode.window.showInformationMessage('No activity log found yet');
            }
        } catch (error) {
            vscode.window.showErrorMessage(`Error opening log file: ${error}`);
        }
    }
}
