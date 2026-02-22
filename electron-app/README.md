# CoreNode Desktop

Electron desktop app with the same functionality as the CoreNode web app: manage database connections (MySQL, PostgreSQL, SQLite, SQL Server), run queries, browse schema, export CSV, backup/restore, and generate SQL from natural language.

## Setup

```bash
cd electron-app
npm install
```

## Run (development)

```bash
npm run dev
```

This starts the Vite dev server and Electron. The app loads the Vue frontend from `http://localhost:5173` and uses the preload script to talk to the main process for all database operations and connection storage.

## Build (production)

```bash
npm run build
npm run dist
```

- `npm run build` compiles main, preload, and renderer into `out/`.
- `npm run dist` produces installers (DMG/ZIP on macOS, NSIS/portable on Windows, AppImage on Linux) in `release/`.

## Features

- **Connections**: Add, edit, delete connections. Stored locally via `electron-store`.
- **Query**: Run SQL, view results, Ctrl/Cmd+Enter to execute.
- **Schema**: Sidebar lists tables; click a table to load `SELECT * FROM table LIMIT 100`.
- **Generate SQL**: Describe what you want (e.g. "show all users"); rule-based generator returns SQL.
- **Backup**: Download full DB (or single table) as SQL.
- **Test**: Test connection from the header.
- **Theme**: Toggle light/dark (stored in `localStorage`).

## Stack

- **Electron** (main + preload)
- **Vue 3** + **Vue Router** (renderer)
- **Tailwind CSS** (same theme variables as web app)
- **electron-store** (connections list)
- **Node DB drivers**: `mysql2`, `pg`, `better-sqlite3`, `mssql`

## Project layout

- `electron/main.js` – Electron main process, IPC handlers
- `electron/preload.js` – Exposes `window.corenode` (connections + db API)
- `electron/db/` – MySQL, PostgreSQL, SQLite, SQL Server adapters + simple query generator
- `src/` – Vue app (router, views: ConnectionsIndex, ConnectionCreate, ConnectionEdit, ConnectionShow)
