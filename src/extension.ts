import * as fs from 'fs';
import * as path from 'path';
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

    const toggleCommand = vscode.commands.registerCommand('cursorChangeTracker.toggle', () => {
        if (changeTracker?.isEnabled()) {
            changeTracker.disable();
            vscode.window.showInformationMessage('Cursor Change Tracker disabled');
        } else {
            changeTracker?.enable();
            vscode.window.showInformationMessage('Cursor Change Tracker enabled');
        }
    });

    context.subscriptions.push(enableCommand, disableCommand, viewLogCommand, toggleCommand);
}

export function deactivate() {
    changeTracker?.stop();
}

class ChangeTracker {
    private timer: NodeJS.Timeout | undefined;
    private gitExtension: vscode.Extension<any> | undefined;
    private workspaceRoot: string | undefined;
    private enabled: boolean = true;
    private statusBarItem: vscode.StatusBarItem;

    constructor(private context: vscode.ExtensionContext) {
        this.workspaceRoot = vscode.workspace.workspaceFolders?.[0]?.uri.fsPath;
        this.gitExtension = vscode.extensions.getExtension('vscode.git');
        
        // Create status bar item
        this.statusBarItem = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Left, 100);
        this.statusBarItem.command = 'cursorChangeTracker.viewLog';
        this.updateStatusBar();
        this.statusBarItem.show();
        
        // Register for disposal
        this.context.subscriptions.push(this.statusBarItem);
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
                this.updateStatusBar();
            }
        });
    }

    stop() {
        if (this.timer) {
            clearInterval(this.timer);
            this.timer = undefined;
        }
        this.statusBarItem?.dispose();
    }

    enable() {
        this.enabled = true;
        this.updateTimer();
        this.updateStatusBar();
    }

    disable() {
        this.enabled = false;
        this.stop();
        this.updateStatusBar();
    }

    isEnabled(): boolean {
        return this.enabled;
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
        if (!this.gitExtension || !this.workspaceRoot || !this.enabled) {
            return;
        }

        try {
            // Activate the git extension if not already active
            if (!this.gitExtension.isActive) {
                await this.gitExtension.activate();
            }

            const git = this.gitExtension.exports.getAPI(1);
            if (!git) {
                console.log('Cursor Change Tracker: Could not access git API');
                return;
            }

            // Find the repository for our workspace
            const workspaceUri = vscode.Uri.file(this.workspaceRoot);
            const repository = git.repositories.find((repo: any) =>
                repo.rootUri.fsPath === workspaceUri.fsPath
            );

            if (!repository) {
                console.log('Cursor Change Tracker: No git repository found');
                return;
            }

            // Get the current state
            const state = repository.state;
            const hasChanges =
                state.workingTreeChanges.length > 0 ||
                state.indexChanges.length > 0 ||
                state.mergeChanges.length > 0;

            if (!hasChanges) {
                return; // No changes to track
            }

            // Generate summary using VS Code's change information
            const summary = await this.generateSummaryFromVSCodeGit(repository, state);

            // Log the activity
            await this.logActivity(summary);
            
            // Update status bar to show recent activity
            this.updateStatusBar(true);

        } catch (error) {
            console.error('Cursor Change Tracker: Error tracking changes:', error);
        }
    }

    private async generateSummaryFromVSCodeGit(repository: any, state: any): Promise<string> {
        const timestamp = new Date().toISOString();
        let summary = `[${timestamp}] Development Activity:\n`;

        // Analyze changes and generate commit-like messages
        const changeTypes = new Map<string, string[]>();

        // Process working tree changes
        for (const change of state.workingTreeChanges) {
            const fileName = path.basename(change.uri.fsPath);
            const changeType = this.getChangeTypeDescription(change.status);

            if (!changeTypes.has(changeType)) {
                changeTypes.set(changeType, []);
            }
            changeTypes.get(changeType)!.push(fileName);
        }

        // Process staged changes
        for (const change of state.indexChanges) {
            const fileName = path.basename(change.uri.fsPath);
            const changeType = `Staged: ${this.getChangeTypeDescription(change.status)}`;

            if (!changeTypes.has(changeType)) {
                changeTypes.set(changeType, []);
            }
            changeTypes.get(changeType)!.push(fileName);
        }

        // Generate smart summary based on change patterns
        if (changeTypes.size === 0) {
            summary += "  No significant changes detected\n";
        } else {
            // Generate commit-like message
            const commitMessage = this.generateCommitLikeMessage(changeTypes);
            summary += `  ${commitMessage}\n\n`;

            // Add detailed breakdown
            summary += "  Changes:\n";
            for (const [changeType, files] of changeTypes) {
                if (files.length <= 3) {
                    summary += `    ${changeType}: ${files.join(', ')}\n`;
                } else {
                    summary += `    ${changeType}: ${files.slice(0, 3).join(', ')} (+${files.length - 3} more)\n`;
                }
            }
        }

        summary += '\n';
        return summary;
    }

    private getChangeTypeDescription(status: number): string {
        // VS Code git status constants
        switch (status) {
            case 0: return 'Untracked';
            case 1: return 'Added';
            case 2: return 'Modified';
            case 3: return 'Deleted';
            case 4: return 'Renamed';
            case 5: return 'Copied';
            case 6: return 'Updated';
            case 7: return 'Unmerged';
            default: return 'Changed';
        }
    }

    private generateCommitLikeMessage(changeTypes: Map<string, string[]>): string {
        const totalFiles = Array.from(changeTypes.values()).reduce((sum, files) => sum + files.length, 0);

        if (totalFiles === 1) {
            const [changeType, files] = Array.from(changeTypes.entries())[0];
            return `${changeType.toLowerCase()} ${files[0]}`;
        }

        // Determine the primary action
        const actions: string[] = [];
        for (const [changeType, files] of changeTypes) {
            if (changeType.includes('Modified') && files.length > 0) {
                actions.push(`updated ${files.length} file${files.length > 1 ? 's' : ''}`);
            } else if (changeType.includes('Added') && files.length > 0) {
                actions.push(`added ${files.length} file${files.length > 1 ? 's' : ''}`);
            } else if (changeType.includes('Deleted') && files.length > 0) {
                actions.push(`deleted ${files.length} file${files.length > 1 ? 's' : ''}`);
            }
        }

        if (actions.length === 0) {
            return `Working on ${totalFiles} file${totalFiles > 1 ? 's' : ''}`;
        }

        return actions.join(', ');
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

    private updateStatusBar(hasRecentActivity: boolean = false) {
        if (!this.statusBarItem) {
            return;
        }

        const config = vscode.workspace.getConfiguration('cursorChangeTracker');
        const interval = config.get<number>('interval', 5);

        if (this.enabled) {
            if (hasRecentActivity) {
                this.statusBarItem.text = `$(git-commit) Change Tracked`;
                this.statusBarItem.backgroundColor = new vscode.ThemeColor('statusBarItem.prominentBackground');
                this.statusBarItem.tooltip = `Cursor Change Tracker: Activity logged! Click to view log. Next check in ${interval} min.`;
                
                // Reset the status after a few seconds
                setTimeout(() => {
                    if (this.enabled) {
                        this.statusBarItem.text = `$(eye) Tracking (${interval}m)`;
                        this.statusBarItem.backgroundColor = undefined;
                        this.statusBarItem.tooltip = 'Cursor Change Tracker: Active - Click to view activity log';
                    }
                }, 3000);
            } else {
                this.statusBarItem.text = `$(eye) Tracking (${interval}m)`;
                this.statusBarItem.backgroundColor = undefined;
                this.statusBarItem.tooltip = 'Cursor Change Tracker: Active - Click to view activity log';
            }
        } else {
            this.statusBarItem.text = `$(eye-closed) Tracking Off`;
            this.statusBarItem.backgroundColor = undefined;
            this.statusBarItem.tooltip = 'Cursor Change Tracker: Disabled - Click to view activity log';
        }
    }
}
