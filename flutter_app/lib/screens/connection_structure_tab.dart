import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../services/api_service.dart';

class ConnectionStructureTab extends StatefulWidget {
  const ConnectionStructureTab({super.key, required this.connectionId});

  final int connectionId;

  @override
  State<ConnectionStructureTab> createState() => _ConnectionStructureTabState();
}

class _ConnectionStructureTabState extends State<ConnectionStructureTab> {
  Map<String, dynamic>? _schema;
  String? _selectedTable;
  bool _loading = false;
  String? _error;

  @override
  void initState() {
    super.initState();
    _loadSchema();
  }

  Future<void> _loadSchema() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final api = context.read<ApiService>();
      final schema = await api.getSchema(widget.connectionId);
      if (!mounted) return;
      setState(() {
        _schema = schema;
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
    if (_schema == null && !_loading) {
      return Center(
        child: _error != null
            ? Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Text(_error!),
                  const SizedBox(height: 16),
                  FilledButton(onPressed: _loadSchema, child: const Text('Retry')),
                ],
              )
            : const Text('No schema'),
      );
    }

    final tables = _schema != null ? (_schema!.keys.toList()..sort()) : <String>[];

    return Row(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        if (tables.isNotEmpty)
          Container(
            width: 180,
            decoration: BoxDecoration(
              border: Border(right: BorderSide(color: Theme.of(context).dividerColor)),
            ),
            child: ListView.builder(
              itemCount: tables.length,
              itemBuilder: (context, i) {
                final t = tables[i];
                return ListTile(
                  title: Text(t),
                  selected: _selectedTable == t,
                  onTap: () => setState(() => _selectedTable = t),
                );
              },
            ),
          ),
        Expanded(
          child: _selectedTable == null
              ? const Center(child: Text('Select a table to view columns'))
              : Builder(
                  builder: (context) {
                    final cols = _schema![_selectedTable] as List<dynamic>? ?? <dynamic>[];
                    return ListView(
                      padding: const EdgeInsets.all(16),
                      children: [
                        Text('Columns', style: Theme.of(context).textTheme.titleMedium),
                        const SizedBox(height: 8),
                        ...cols.map<Widget>((c) {
                          final m = c is Map<String, dynamic> ? c : <String, dynamic>{};
                          final name = m['name'] ?? '';
                          final type = m['type'] ?? '';
                          final nullStr = m['null'] == true ? 'NULL' : 'NOT NULL';
                          return Card(
                            margin: const EdgeInsets.only(bottom: 4),
                            child: ListTile(
                              title: Text('$name'),
                              subtitle: Text('$type • $nullStr'),
                            ),
                          );
                        }),
                      ],
                    );
                  },
                ),
        ),
      ],
    );
  }
}
