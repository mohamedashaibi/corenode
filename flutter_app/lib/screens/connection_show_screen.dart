import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../services/api_service.dart';
import '../services/auth_service.dart';
import 'connection_data_tab.dart';
import 'connection_er_tab.dart';
import 'connection_query_tab.dart';
import 'connection_structure_tab.dart';

class ConnectionShowScreen extends StatefulWidget {
  const ConnectionShowScreen({super.key, required this.connectionId});

  final int connectionId;

  @override
  State<ConnectionShowScreen> createState() => _ConnectionShowScreenState();
}

class _ConnectionShowScreenState extends State<ConnectionShowScreen> with SingleTickerProviderStateMixin {
  late TabController _tabController;
  Map<String, dynamic>? _connection;
  bool _loading = true;
  String? _error;

  @override
  void initState() {
    super.initState();
    _tabController = TabController(length: 4, vsync: this);
    _load();
  }

  @override
  void dispose() {
    _tabController.dispose();
    super.dispose();
  }

  Future<void> _load() async {
    final api = context.read<ApiService>();
    final auth = context.read<AuthService>();
    final navigator = Navigator.of(context);
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final res = await api.getConnection(widget.connectionId);
      if (!mounted) return;
      setState(() {
        _connection = res['connection'] as Map<String, dynamic>?;
        _loading = false;
      });
    } on ApiException catch (e) {
      if (e.statusCode == 401 && mounted) {
        await auth.clearToken();
        navigator.pushNamedAndRemoveUntil('/login', (r) => false);
        return;
      }
      setState(() {
        _error = e.message;
        _loading = false;
      });
    } catch (e) {
      setState(() {
        _error = e.toString();
        _loading = false;
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    if (_loading) {
      return Scaffold(
        appBar: AppBar(
          leading: IconButton(icon: const Icon(Icons.arrow_back_rounded), onPressed: () => Navigator.pop(context)),
          title: const Text('Loading...'),
        ),
        body: const Center(child: CircularProgressIndicator()),
      );
    }
    if (_error != null || _connection == null) {
      return Scaffold(
        appBar: AppBar(
          leading: IconButton(icon: const Icon(Icons.arrow_back_rounded), onPressed: () => Navigator.pop(context)),
          title: const Text('Connection'),
        ),
        body: Center(
          child: Padding(
            padding: const EdgeInsets.all(24),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                Icon(Icons.error_outline_rounded, size: 48, color: Theme.of(context).colorScheme.error),
                const SizedBox(height: 16),
                Text(_error ?? 'Failed to load', textAlign: TextAlign.center),
                const SizedBox(height: 24),
                FilledButton.icon(
                  onPressed: _load,
                  icon: const Icon(Icons.refresh_rounded),
                  label: const Text('Retry'),
                ),
              ],
            ),
          ),
        ),
      );
    }

    final name = _connection!['name'] as String? ?? 'Connection';

    return Scaffold(
      appBar: AppBar(
        leading: IconButton(icon: const Icon(Icons.arrow_back_rounded), onPressed: () => Navigator.pop(context)),
        title: Text(name),
        bottom: TabBar(
          controller: _tabController,
          tabs: const [
            Tab(icon: Icon(Icons.code_rounded), text: 'Query'),
            Tab(icon: Icon(Icons.table_chart_rounded), text: 'Data'),
            Tab(icon: Icon(Icons.account_tree_rounded), text: 'Structure'),
            Tab(icon: Icon(Icons.schema_rounded), text: 'ER'),
          ],
        ),
      ),
      body: TabBarView(
        controller: _tabController,
        children: [
          ConnectionQueryTab(connectionId: widget.connectionId),
          ConnectionDataTab(connectionId: widget.connectionId),
          ConnectionStructureTab(connectionId: widget.connectionId),
          ConnectionErTab(connectionId: widget.connectionId),
        ],
      ),
    );
  }
}
