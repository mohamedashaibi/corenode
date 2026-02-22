/// Base URL of your Laravel API (no trailing slash).
/// Default: http://localhost:8000 (iOS simulator / Mac).
/// For Android emulator use: flutter run --dart-define=API_BASE_URL=http://10.0.2.2:8000
const String kApiBaseUrl = String.fromEnvironment(
  'API_BASE_URL',
  defaultValue: 'http://localhost:8001',
);

String get apiBaseUrl => kApiBaseUrl;
String get apiUrl => '$apiBaseUrl/api';
