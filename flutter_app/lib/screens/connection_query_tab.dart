import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../services/api_service.dart';

class ConnectionQueryTab extends StatefulWidget {
  const ConnectionQueryTab({super.key, required this.connectionId});

  final int connectionId;

  @override
  State<ConnectionQueryTab> createState() => _ConnectionQueryTabState();
}

class _ConnectionQueryTabState extends State<ConnectionQueryTab> {
  final _queryController = TextEditingController(text: 'SELECT * FROM ');
  bool _loading = false;
  String? _error;
  List<dynamic> _data = [];
  List<String> _columns = [];
  int _affected = 0;

  @override
  void dispose() {
    _queryController.dispose();
    super.dispose();
  }

  Future<void> _run() async {
    final sql = _queryController.text.trim();
    if (sql.isEmpty) return;
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final api = context.read<ApiService>();
      final res = await api.runQuery(widget.connectionId, sql);
      if (!mounted) return;
      setState(() {
        _data = res['data'] is List ? res['data'] as List : [];
        _columns = (res['columns'] is List ? res['columns'] as List : []).cast<String>();
        _affected = res['affected'] is int ? res['affected'] as int : 0;
        _loading = false;
      });
    } on ApiException catch (e) {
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
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Padding(
          padding: const EdgeInsets.all(8),
          child: Row(
            children: [
              Expanded(
                child: TextField(
                  controller: _queryController,
                  maxLines: 4,
                  decoration: const InputDecoration(
                    hintText: 'SELECT * FROM ...',
                    border: OutlineInputBorder(),
                    alignLabelWithHint: true,
                  ),
                  style: const TextStyle(fontFamily: 'monospace'),
                ),
              ),
              const SizedBox(width: 8),
              FilledButton(
                onPressed: _loading ? null : _run,
                child: _loading ? const SizedBox(width: 24, height: 24, child: CircularProgressIndicator(strokeWidth: 2)) : const Text('Run'),
              ),
            ],
          ),
        ),
        if (_error != null)
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 8),
            child: Card(
              color: Theme.of(context).colorScheme.errorContainer,
              child: Padding(
                padding: const EdgeInsets.all(12),
                child: Text(_error!, style: TextStyle(color: Theme.of(context).colorScheme.onErrorContainer)),
              ),
            ),
          ),
        if (_affected > 0 && _data.isEmpty)
          Padding(
            padding: const EdgeInsets.all(8),
            child: Text('$_affected row(s) affected', style: Theme.of(context).textTheme.bodyMedium),
          ),
        Expanded(
          child: _data.isEmpty && _columns.isEmpty
              ? const Center(child: Text('Run a query to see results'))
              : SingleChildScrollView(
                  scrollDirection: Axis.horizontal,
                  child: SingleChildScrollView(
                    child: DataTable(
                      columns: _columns.map((c) => DataColumn(label: Text(c))).toList(),
                      rows: _data.take(500).map((row) {
                        final r = row as Map<String, dynamic>;
                        return DataRow(
                          cells: _columns.map((col) => DataCell(Text('${r[col]}'))).toList(),
                        );
                      }).toList(),
                    ),
                  ),
                ),
        ),
      ],
    );
  }
}
