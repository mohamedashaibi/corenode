import 'package:flutter_secure_storage/flutter_secure_storage.dart';

class AuthService {
  AuthService() : _storage = const FlutterSecureStorage(aOptions: AndroidOptions(encryptedSharedPreferences: true));

  final FlutterSecureStorage _storage;
  static const _keyToken = 'auth_token';

  Future<String?> get token => _storage.read(key: _keyToken);

  Future<void> setToken(String token) async {
    await _storage.write(key: _keyToken, value: token);
  }

  Future<void> clearToken() async {
    await _storage.delete(key: _keyToken);
  }

  Future<bool> get isLoggedIn async {
    final t = await token;
    return t != null && t.isNotEmpty;
  }
}
