#!/bin/bash
set -e

echo "Analysis Description Language Server for VSCode Extension"

# Initialize and update submodule
echo "Initializing submodules..."
git submodule update --init --recursive

# Install npm dependencies
echo "Installing npm dependencies..."
npm install

# Build native addon
echo "Building native addon..."
npm run build:native

# Compile TypeScript
echo "Compiling TypeScript..."
npm run compile

echo Setup complete."