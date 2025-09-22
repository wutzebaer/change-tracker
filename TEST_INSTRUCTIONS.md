# Testing the Cursor Change Tracker Extension

## Quick Test Steps:

1. **Launch Extension**:

   - Press `F5` in VS Code to open Extension Development Host
   - Choose "Run Extension (Auto-open Local Project)" for automatic folder opening
   - Look for the status bar button: 👁️ `Tracking (5m)`

2. **Test in a Git Repository**:

   - Open a folder with a git repository (or create one with `git init`)
   - Make some file changes (edit, create, or delete files)
   - Watch the status bar for activity feedback

3. **Test the Status Bar**:

   - Click the status bar button to open the activity log
   - Should create `.cursor/activity.log` in your project

4. **Test Commands** (Ctrl+Shift+P):

   - `Cursor Change Tracker: Toggle Change Tracking`
   - `Cursor Change Tracker: View Activity Log`
   - `Cursor Change Tracker: Enable/Disable Change Tracking`

5. **Verify Activity Logging**:
   - Make changes to files
   - Wait up to 5 minutes (or change interval in settings)
   - Check if activity appears in the log
   - Status bar should briefly show: 🎯 `Change Tracked`

## Expected Behavior:

- **Active**: 👁️ `Tracking (5m)`
- **Activity Detected**: 🎯 `Change Tracked` (3 seconds)
- **Disabled**: 👁️‍🗨️ `Tracking Off`

## Configuration:

Go to VS Code Settings (`Ctrl+,`) and search for "cursor change tracker":

- `cursorChangeTracker.interval`: Change tracking interval (default: 5 minutes)
- `cursorChangeTracker.enabled`: Enable/disable tracking
- `cursorChangeTracker.logPath`: Custom log file path

## Troubleshooting:

- Ensure you're in a git repository
- Check the Console (`Ctrl+Shift+J`) for any error messages
- Verify the extension is loaded in the Extension Development Host
