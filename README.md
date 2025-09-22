# Cursor Change Tracker

An automatic change tracking extension for Cursor IDE that logs your development activity every 5 minutes (configurable).

## Features

- Automatically tracks file changes every 5 minutes
- Uses VS Code's native git integration for accurate change detection
- Generates intelligent commit-like messages based on file changes
- Stores activity log in `.cursor` folder of your project
- Configurable tracking interval
- Non-intrusive background operation
- Zero external dependencies (uses built-in VS Code APIs)

## Development Setup

This project uses a dev container for consistent development environment.

### Prerequisites

- Docker Desktop
- VS Code with Remote-Containers extension
- Git

### Getting Started

1. Clone this repository
2. Open in VS Code
3. When prompted, reopen in container (or use Command Palette: "Remote-Containers: Reopen in Container")
4. The dev container will automatically install dependencies

### Building the Extension

```bash
npm run compile
npm run package
```

### Testing

```bash
npm test
```

## Configuration

The extension can be configured via VS Code settings:

- `cursorChangeTracker.interval`: Tracking interval in minutes (default: 5)
- `cursorChangeTracker.enabled`: Enable/disable tracking (default: true)
- `cursorChangeTracker.logPath`: Custom log path (default: `.cursor/activity.log`)

## How it Works

1. The extension activates when Cursor/VS Code starts
2. Sets up a timer based on the configured interval
3. Every interval, it:
   - Uses VS Code's git extension API to detect changes
   - Analyzes working tree and staged changes
   - Generates intelligent commit-like messages
   - Appends timestamped entry to the activity log
   - Provides detailed breakdown of file changes

## License

MIT
