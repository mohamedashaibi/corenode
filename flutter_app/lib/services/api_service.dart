import 'dart:convert';

import 'package:http/http.dart' as http;

import '../config/api_config.dart';
import 'auth_service.dart';

class ApiService {
  ApiService(this._auth);

  final AuthService _auth;
  final String _base = apiUrl;

  Future<Map<String, String>> _headers({bool withAuth = true}) async {
    final headers = <String, String>{
      'Accept': 'application/json',
      'Content-Type': 'application/json',
    };
    if (withAuth) {
      final token = await _auth.token;
      if (token != null && token.isNotEmpty) {
        headers['Authorization'] = 'Bearer $token';
      }
    }
    return headers;
  }

  Future<http.Response> get(String path) async {
    return http.get(
      Uri.parse('$_base$path'),
      headers: await _headers(),
    );
  }

  Future<http.Response> post(String path, {Map<String, dynamic>? body}) async {
    return http.post(
      Uri.parse('$_base$path'),
      headers: await _headers(),
      body: body != null ? jsonEncode(body) : null,
    );
  }

  Future<http.Response> patch(String path, {Map<String, dynamic>? body}) async {
    return http.patch(
      Uri.parse('$_base$path'),
      headers: await _headers(),
      body: body != null ? jsonEncode(body) : null,
    );
  }

  Future<http.Response> put(String path, {Map<String, dynamic>? body}) async {
    return http.put(
      Uri.parse('$_base$path'),
      headers: await _headers(),
      body: body != null ? jsonEncode(body) : null,
    );
  }

  Future<http.Response> delete(String path, {Map<String, dynamic>? body}) async {
    return http.delete(
      Uri.parse('$_base$path'),
      headers: await _headers(),
      body: body != null ? jsonEncode(body) : null,
    );
  }

  // --- Auth ---
  Future<Map<String, dynamic>> login(String email, String password) async {
    final r = await post('/login', body: {'email': email, 'password': password});
    return _decode(r);
  }

  Future<Map<String, dynamic>> register(String name, String email, String password, String passwordConfirmation) async {
    final r = await post('/register', body: {
      'name': name,
      'email': email,
      'password': password,
      'password_confirmation': passwordConfirmation,
    });
    return _decode(r);
  }

  Future<void> logout() async {
    await post('/logout');
  }

  // --- Connections ---
  Future<List<dynamic>> getConnections() async {
    final r = await get('/connections');
    return _decodeList(r);
  }

  Future<Map<String, dynamic>> getConnection(int id) async {
    final r = await get('/connections/$id');
    return _decode(r);
  }

  Future<Map<String, dynamic>> createConnection(Map<String, dynamic> data) async {
    final r = await post('/connections', body: data);
    return _decode(r);
  }

  Future<Map<String, dynamic>> updateConnection(int id, Map<String, dynamic> data) async {
    final r = await patch('/connections/$id', body: data);
    return _decode(r);
  }

  Future<void> deleteConnection(int id) async {
    await delete('/connections/$id');
  }

  // --- Query & schema ---
  Future<Map<String, dynamic>> runQuery(int connectionId, String query) async {
    final r = await post('/connections/$connectionId/query', body: {'query': query});
    return _decode(r);
  }

  Future<Map<String, dynamic>> getSchema(int connectionId) async {
    final r = await get('/connections/$connectionId/schema');
    return _decode(r);
  }

  Future<Map<String, dynamic>> getSchemaWithRelationships(int connectionId) async {
    final r = await get('/connections/$connectionId/schema-relationships');
    return _decode(r);
  }

  Future<Map<String, dynamic>> getTableData(int connectionId, String table, {int limit = 100, int offset = 0}) async {
    final r = await get('/connections/$connectionId/tables/${Uri.encodeComponent(table)}/data?limit=$limit&offset=$offset');
    return _decode(r);
  }

  Future<void> insertRow(int connectionId, String table, Map<String, dynamic> row) async {
    await post('/connections/$connectionId/tables/${Uri.encodeComponent(table)}/rows', body: {'row': row});
  }

  Future<void> updateRow(int connectionId, String table, Map<String, dynamic> where, Map<String, dynamic> row) async {
    await put('/connections/$connectionId/tables/${Uri.encodeComponent(table)}/rows', body: {'where': where, 'row': row});
  }

  Future<void> deleteRow(int connectionId, String table, Map<String, dynamic> where) async {
    await delete('/connections/$connectionId/tables/${Uri.encodeComponent(table)}/rows', body: {'where': where});
  }

  Future<Map<String, dynamic>> getTableOptions(int connectionId, String table) async {
    final r = await get('/connections/$connectionId/tables/${Uri.encodeComponent(table)}/options');
    return _decode(r);
  }

  Future<void> alterTableOptions(int connectionId, String table, Map<String, dynamic> options) async {
    await patch('/connections/$connectionId/tables/${Uri.encodeComponent(table)}', body: options);
  }

  Future<List<dynamic>> getColumns(int connectionId, String table) async {
    final r = await get('/connections/$connectionId/tables/${Uri.encodeComponent(table)}/columns');
    return _decodeList(r);
  }

  Future<void> addColumn(int connectionId, String table, Map<String, dynamic> column) async {
    await post('/connections/$connectionId/tables/${Uri.encodeComponent(table)}/columns', body: column);
  }

  Future<void> alterColumn(int connectionId, String table, String columnName, Map<String, dynamic> options) async {
    await patch('/connections/$connectionId/tables/${Uri.encodeComponent(table)}/columns/${Uri.encodeComponent(columnName)}', body: options);
  }

  Future<void> dropColumn(int connectionId, String table, String columnName) async {
    await delete('/connections/$connectionId/tables/${Uri.encodeComponent(table)}/columns/${Uri.encodeComponent(columnName)}');
  }

  Future<void> dropTable(int connectionId, String table) async {
    await delete('/connections/$connectionId/tables/${Uri.encodeComponent(table)}');
  }

  Future<List<dynamic>> getCollations(int connectionId) async {
    final r = await get('/connections/$connectionId/collations');
    return _decodeList(r);
  }

  Future<List<dynamic>> getCharsets(int connectionId) async {
    final r = await get('/connections/$connectionId/charsets');
    return _decodeList(r);
  }

  Future<List<dynamic>> getColumnDataTypes(int connectionId) async {
    final r = await get('/connections/$connectionId/column-data-types');
    return _decodeList(r);
  }

  Future<Map<String, dynamic>> getDatabaseOptions(int connectionId) async {
    final r = await get('/connections/$connectionId/database-options');
    return _decode(r);
  }

  Future<void> updateDatabaseOptions(int connectionId, Map<String, dynamic> options) async {
    await patch('/connections/$connectionId/database-options', body: options);
  }

  Future<List<dynamic>> getDatabaseUsers(int connectionId) async {
    final r = await get('/connections/$connectionId/database-users');
    return _decodeList(r);
  }

  Future<List<dynamic>> getGrantablePrivileges(int connectionId) async {
    final r = await get('/connections/$connectionId/grantable-privileges');
    return _decodeList(r);
  }

  Future<void> createDatabaseUser(int connectionId, String username, String host, String password, List<String> privileges) async {
    await post('/connections/$connectionId/database-users', body: {
      'username': username,
      'host': host,
      'password': password,
      'privileges': privileges,
    });
  }

  Future<void> dropDatabaseUser(int connectionId, String username, String host) async {
    await delete('/connections/$connectionId/database-users', body: {'username': username, 'host': host});
  }

  static Map<String, dynamic> _decode(http.Response r) {
    final raw = r.body;
    final body = jsonDecode(raw is String ? raw : utf8.decode(r.bodyBytes));
    if (r.statusCode >= 400) {
      final err = (body is Map ? (body['error'] ?? body['message'] ?? body['errors']) : null)?.toString();
      throw ApiException(r.statusCode, err ?? 'Request failed');
    }
    return body is Map<String, dynamic> ? body : {'data': body};
  }

  static List<dynamic> _decodeList(http.Response r) {
    final raw = r.body;
    final body = jsonDecode(raw is String ? raw : utf8.decode(r.bodyBytes));
    if (r.statusCode >= 400) {
      final err = (body is Map ? (body['error'] ?? body['message']) : null)?.toString();
      throw ApiException(r.statusCode, err ?? 'Request failed');
    }
    return body is List ? body : [];
  }
}

class ApiException implements Exception {
  ApiException(this.statusCode, this.message);
  final int statusCode;
  final String? message;
  @override
  String toString() => message ?? 'API error $statusCode';
}
