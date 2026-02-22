import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import 'app.dart';
import 'services/api_service.dart';
import 'services/auth_service.dart';

void main() {
  runApp(
    Provider<AuthService>(
      create: (_) => AuthService(),
      child: Provider<ApiService>(
        create: (c) => ApiService(c.read<AuthService>()),
        child: const DbManagerApp(),
      ),
    ),
  );
}
