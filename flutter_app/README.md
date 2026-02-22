# DB Manager – Flutter app

Mobile app for [DB Manager](https://github.com/...) (Laravel). Connect to your saved databases, run SQL, browse data, and view structure using the same backend as the web app.

## Author

**Mohamed Ashaibi** — [ashaibi.com](https://ashaibi.com)

## Requirements

- Flutter SDK ^3.5.0
- Laravel DB Manager backend running and reachable (e.g. `http://your-server.com` or `http://10.0.2.2:8000` for Android emulator)

## Setup

1. Install Flutter and run from this directory:

   ```bash
   cd flutter_app
   flutter pub get
   ```

2. Configure the API base URL:
   - **Default:** `http://10.0.2.2:8000` (Android emulator pointing to host machine).
   - **iOS simulator:** use `http://localhost:8000` or your machine’s LAN IP.
   - **Real device:** use your computer’s IP, e.g. `http://192.168.1.100:8000`, and ensure the Laravel app allows that host.

   To override at build time:

   ```bash
   flutter run --dart-define=API_BASE_URL=http://192.168.1.100:8000
   ```

   Or change `kApiBaseUrl` in `lib/config/api_config.dart`.

3. Run the app:

   ```bash
   flutter run
   ```

## Features

- **Auth** — Login and register; token stored securely.
- **Connections** — List saved connections, add new (name, driver, host, port, database, user, password), delete.
- **Query** — SQL editor and Run; results shown in a table.
- **Data** — Pick a table from the schema list; view rows in a data grid.
- **Structure** — Pick a table; view columns (name, type, nullability).

All data goes through your Laravel API (`/api/*`). Use the same account as on the web to see the same saved connections.

## Project structure

```
lib/
  config/       API base URL
  services/     ApiService (HTTP + auth), AuthService (token storage)
  screens/      Login, Register, Connections list, Connection show (Query / Data / Structure tabs)
```

## Backend (Laravel)

The app expects the Laravel DB Manager to expose these API routes (see main project’s `routes/api.php`):

- `POST /api/login`, `POST /api/register`
- `GET /api/user`, `POST /api/logout` (with `Authorization: Bearer <token>`)
- `GET/POST/PATCH/DELETE /api/connections`
- `POST /api/connections/{id}/query`
- `GET /api/connections/{id}/schema`, `GET .../schema-relationships`
- `GET /api/connections/{id}/tables/{table}/data`, and other table/column endpoints

Authentication is handled with Laravel Sanctum (API tokens).
