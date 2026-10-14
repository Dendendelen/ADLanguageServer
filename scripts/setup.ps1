Write-Host "Analysis Description Language Server for VSCode Extension" -ForegroundColor Green

Write-Host "Initializing submodules..."
git submodule update --init --recursive

Write-Host "Installing npm dependencies..."
npm install

Write-Host "Building native addon..."
npm run build:native

Write-Host "Compiling TypeScript..."
npm run compile

Write-Host "Setup complete." -ForegroundColor Green