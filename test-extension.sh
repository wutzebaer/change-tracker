#!/bin/bash

# Simple extension testing script
echo "🚀 Starting Cursor Change Tracker Extension Test..."

# Compile the extension
echo "📦 Compiling extension..."
npm run compile

# Package the extension for local testing
echo "📦 Creating extension package..."
npm run package

echo "✅ Extension compiled and packaged!"
echo ""
echo "📋 To test the extension:"
echo "1. Press F5 in VS Code"
echo "2. Choose 'Run Extension (Same Container)'"
echo "3. Or install the .vsix file manually in VS Code"
echo ""
echo "📁 Extension package created: change-tracker-0.0.1.vsix"
