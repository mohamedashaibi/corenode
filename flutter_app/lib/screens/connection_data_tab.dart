import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../services/api_service.dart';

class ConnectionDataTab extends StatefulWidget {
  const ConnectionDataTab({super.key, required this.connectionId});

  final int connectionId;

  @override
  State<ConnectionDataTab> createState() => _ConnectionDataTabState();
}

class _ConnectionDataTabState extends State<ConnectionDataTab> {
  Map<String, dynamic>? _schema;
  String? _selectedTable;
  List<dynamic> _data = [];
  List<String> _columns = [];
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

  Future<void> _loadTable(String table) async {
    setState(() {
      _selectedTable = table;
      _loading = true;
      _error = null;
    });
    try {
      final api = context.read<ApiService>();
      final res = await api.getTableData(widget.connectionId, table);
      if (!mounted) return;
      setState(() {
        _data = res['data'] is List ? res['data'] as List : [];
        _columns = (res['columns'] is List ? res['columns'] as List : []).cast<String>();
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
                  onTap: () => _loadTable(t),
                );
              },
            ),
          ),
        Expanded(
          child: _loading
              ? const Center(child: CircularProgressIndicator())
              : _selectedTable == null
                  ? const Center(child: Text('Select a table'))
                  : _error != null
                      ? Center(child: Text(_error!))
                      : _data.isEmpty && _columns.isEmpty
                          ? const Center(child: Text('No rows'))
                          : SingleChildScrollView(
                              scrollDirection: Axis.horizontal,
                              child: SingleChildScrollView(
                                child: DataTable(
                                  columns: _columns.map((c) => DataColumn(label: Text(c))).toList(),
                                  rows: _data.take(200).map((row) {
                                    final r = Map<String, dynamic>.from(row as Map);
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
