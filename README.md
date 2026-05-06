# PowerLoss Agent

A Node.js agent for Windows 10/11 that monitors laptop power status and exposes a REST API.

## Features

- Checks if laptop is charging
- Reports State of Charge (SOC)
- Reports computer name, location, and IP addresses
- Simple REST API for monitoring software
- Auto-renames computer when settings file is updated

## API Endpoints

- `GET /api/status` - Get power status and system info
- `GET /api/settings` - Get current settings
- `POST /api/settings` - Update settings

## Settings File (settings.json)

```json
{
  "computer_name": "MyLaptop",
  "location": "Office",
  "port": 3000
}
```

When `computer_name` is changed (via API or editing file), the agent will rename the computer in Windows.

## Install & Run

```bash
npm install
npm start
```

## Build for Windows (optional)

```bash
npm install -g pkg
npm run build
```

This creates `powerloss-agent.exe` for Windows deployment.

## Requirements

- Node.js 18+ (or pkg for standalone exe)
- Windows 10/11 with PowerShell
