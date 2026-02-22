import 'dart:math' as math;

import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../services/api_service.dart';

class ConnectionErTab extends StatefulWidget {
  const ConnectionErTab({super.key, required this.connectionId});

  final int connectionId;

  @override
  State<ConnectionErTab> createState() => _ConnectionErTabState();
}

class _ConnectionErTabState extends State<ConnectionErTab> {
  Map<String, dynamic>? _tables;
  List<Map<String, String>> _relationships = [];
  bool _loading = true;
  String? _error;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final api = context.read<ApiService>();
      final res = await api.getSchemaWithRelationships(widget.connectionId);
      if (!mounted) return;
      final tables = res['tables'] is Map ? res['tables'] as Map<String, dynamic> : null;
      final rels = res['relationships'] is List ? res['relationships'] as List<dynamic> : <dynamic>[];
      final relList = <Map<String, String>>[];
      for (final r in rels) {
        final m = r is Map ? r as Map<String, dynamic> : null;
        if (m == null) continue;
        final fromTable = m['from_table'] ?? m['fromTable'];
        final toTable = m['to_table'] ?? m['toTable'];
        if (fromTable == null || toTable == null) continue;
        relList.add({
          'from_table': fromTable.toString(),
          'to_table': toTable.toString(),
          'from_column': (m['from_column'] ?? m['fromColumn'] ?? '').toString(),
          'to_column': (m['to_column'] ?? m['toColumn'] ?? '').toString(),
        });
      }
      setState(() {
        _tables = tables;
        _relationships = relList;
        _loading = false;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _error = e.toString();
        _loading = false;
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    if (_loading) {
      return const Center(child: CircularProgressIndicator());
    }
    if (_error != null) {
      return Center(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Text(_error!, textAlign: TextAlign.center),
              const SizedBox(height: 16),
              FilledButton.icon(
                onPressed: _load,
                icon: const Icon(Icons.refresh),
                label: const Text('Retry'),
              ),
            ],
          ),
        ),
      );
    }
    final tableNames = _tables != null ? (_tables!.keys.toList()..sort()) : <String>[];
    if (tableNames.isEmpty) {
      return const Center(child: Text('No tables in this database'));
    }
    return ErDiagramCanvas(
      tables: _tables!,
      tableNames: tableNames,
      relationships: _relationships,
    );
  }
}

class ErDiagramCanvas extends StatefulWidget {
  const ErDiagramCanvas({
    super.key,
    required this.tables,
    required this.tableNames,
    required this.relationships,
  });

  final Map<String, dynamic> tables;
  final List<String> tableNames;
  final List<Map<String, String>> relationships;

  @override
  State<ErDiagramCanvas> createState() => _ErDiagramCanvasState();
}

class _ErDiagramCanvasState extends State<ErDiagramCanvas> {
  static const double _padding = 24;
  double _boxWidth = 160;
  double _boxHeight = 140;
  List<Offset> _positions = [];

  @override
  void didUpdateWidget(covariant ErDiagramCanvas oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.tableNames.length != widget.tableNames.length) {
      _layoutPositions();
    }
  }

  void _layoutPositions() {
    final screen = MediaQuery.sizeOf(context);
    final isNarrow = screen.width < 400;
    _boxWidth = isNarrow ? 140.0 : 180.0;
    _boxHeight = isNarrow ? 120.0 : 150.0;
    final cols = isNarrow ? 2 : 3;
    _positions = List.generate(
      widget.tableNames.length,
      (i) {
        final col = i % cols;
        final row = i ~/ cols;
        return Offset(
          _padding + col * (_boxWidth + _padding),
          _padding + row * (_boxHeight + _padding),
        );
      },
    );
  }

  double get _canvasWidth {
    double maxX = 0;
    for (var i = 0; i < _positions.length; i++) {
      if (i < widget.tableNames.length) {
        final x = _positions[i].dx + _boxWidth;
        if (x > maxX) maxX = x;
      }
    }
    return maxX + _padding * 2;
  }

  double get _canvasHeight {
    double maxY = 0;
    for (var i = 0; i < _positions.length; i++) {
      if (i < widget.tableNames.length) {
        final y = _positions[i].dy + _boxHeight;
        if (y > maxY) maxY = y;
      }
    }
    return maxY + _padding * 2;
  }

  @override
  Widget build(BuildContext context) {
    if (_positions.length != widget.tableNames.length) {
      _layoutPositions();
    }
    final theme = Theme.of(context);
    final colorScheme = theme.colorScheme;

    return Column(
      children: [
        Padding(
          padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
          child: Row(
            children: [
              Icon(Icons.touch_app_rounded, size: 18, color: colorScheme.onSurfaceVariant),
              const SizedBox(width: 8),
              Text(
                'Pinch to zoom, drag to pan',
                style: theme.textTheme.bodySmall?.copyWith(color: colorScheme.onSurfaceVariant),
              ),
            ],
          ),
        ),
        Expanded(
          child: InteractiveViewer(
            constrained: false,
            minScale: 0.25,
            maxScale: 4.0,
            boundaryMargin: const EdgeInsets.all(80),
            child: SizedBox(
              width: _canvasWidth,
              height: _canvasHeight,
              child: Stack(
                clipBehavior: Clip.none,
                children: [
                  CustomPaint(
                    size: Size(_canvasWidth, _canvasHeight),
                    painter: _ErLinesPainter(
                      tableNames: widget.tableNames,
                      positions: _positions,
                      boxWidth: _boxWidth,
                      boxHeight: _boxHeight,
                      relationships: widget.relationships,
                      lineColor: colorScheme.primary,
                    ),
                  ),
                  ...List.generate(widget.tableNames.length, (i) {
                    final name = widget.tableNames[i];
                    final pos = i < _positions.length ? _positions[i] : Offset.zero;
                    final cols = (widget.tables[name] is Map
                            ? (widget.tables[name] as Map)['columns']
                            : null) is List
                        ? (widget.tables[name] as Map)['columns'] as List<dynamic>
                        : <dynamic>[];
                    return Positioned(
                      left: pos.dx,
                      top: pos.dy,
                      width: _boxWidth,
                      child: _TableBox(
                        tableName: name,
                        columns: cols,
                        boxHeight: _boxHeight,
                        colorScheme: colorScheme,
                      ),
                    );
                  }),
                ],
              ),
            ),
          ),
        ),
        if (widget.relationships.isEmpty && widget.tableNames.isNotEmpty)
          Padding(
            padding: const EdgeInsets.all(12),
            child: Text(
              'No foreign key relationships found.',
              style: theme.textTheme.bodySmall?.copyWith(color: colorScheme.outline),
            ),
          ),
      ],
    );
  }
}

class _ErLinesPainter extends CustomPainter {
  _ErLinesPainter({
    required this.tableNames,
    required this.positions,
    required this.boxWidth,
    required this.boxHeight,
    required this.relationships,
    required this.lineColor,
  });

  final List<String> tableNames;
  final List<Offset> positions;
  final double boxWidth;
  final double boxHeight;
  final List<Map<String, String>> relationships;
  final Color lineColor;

  int _indexOfTable(String name) {
    final i = tableNames.indexOf(name);
    return i >= 0 && i < positions.length ? i : -1;
  }

  @override
  void paint(Canvas canvas, Size size) {
    final centerX = boxWidth / 2;
    final centerY = boxHeight / 2;
    final paint = Paint()
      ..color = lineColor
      ..strokeWidth = 2.5
      ..style = PaintingStyle.stroke
      ..strokeCap = StrokeCap.round;

    for (final rel in relationships) {
      final fromIdx = _indexOfTable(rel['from_table'] ?? '');
      final toIdx = _indexOfTable(rel['to_table'] ?? '');
      if (fromIdx < 0 || toIdx < 0) continue;
      final from = positions[fromIdx];
      final to = positions[toIdx];
      final x1 = from.dx + centerX;
      final y1 = from.dy + centerY;
      final x2 = to.dx + centerX;
      final y2 = to.dy + centerY;
      canvas.drawLine(Offset(x1, y1), Offset(x2, y2), paint);
      _drawArrow(canvas, Offset(x1, y1), Offset(x2, y2), lineColor);
    }
  }

  void _drawArrow(Canvas canvas, Offset from, Offset to, Color color) {
    const arrowSize = 10.0;
    final dx = to.dx - from.dx;
    final dy = to.dy - from.dy;
    final len = math.sqrt(dx * dx + dy * dy);
    if (len < 1) return;
    final ux = dx / len;
    final uy = dy / len;
    final tip = Offset(to.dx - ux * arrowSize, to.dy - uy * arrowSize);
    final perpX = -uy;
    final perpY = ux;
    final path = Path()
      ..moveTo(to.dx, to.dy)
      ..lineTo(tip.dx + perpX * arrowSize * 0.6, tip.dy + perpY * arrowSize * 0.6)
      ..lineTo(tip.dx - perpX * arrowSize * 0.6, tip.dy - perpY * arrowSize * 0.6)
      ..close();
    canvas.drawPath(path, Paint()..color = color..style = PaintingStyle.fill);
  }

  @override
  bool shouldRepaint(covariant _ErLinesPainter old) {
    return old.positions.length != positions.length ||
        old.relationships.length != relationships.length ||
        old.tableNames.length != tableNames.length;
  }
}

class _TableBox extends StatelessWidget {
  const _TableBox({
    required this.tableName,
    required this.columns,
    required this.boxHeight,
    required this.colorScheme,
  });

  final String tableName;
  final List<dynamic> columns;
  final double boxHeight;
  final ColorScheme colorScheme;

  @override
  Widget build(BuildContext context) {
    return Material(
      elevation: 2,
      borderRadius: BorderRadius.circular(12),
      color: colorScheme.surfaceContainerHighest,
      child: Container(
        decoration: BoxDecoration(
          borderRadius: BorderRadius.circular(12),
          border: Border.all(color: colorScheme.primary.withValues(alpha: 0.6), width: 1.5),
        ),
        child: ClipRRect(
          borderRadius: BorderRadius.circular(12),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 8),
                color: colorScheme.primaryContainer.withValues(alpha: 0.5),
                child: Text(
                  tableName,
                  style: Theme.of(context).textTheme.titleSmall?.copyWith(
                        fontWeight: FontWeight.bold,
                        color: colorScheme.onSurface,
                      ),
                  overflow: TextOverflow.ellipsis,
                ),
              ),
              ConstrainedBox(
                constraints: BoxConstraints(maxHeight: boxHeight - 40),
                child: ListView.builder(
                  shrinkWrap: true,
                  padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                  itemCount: columns.length,
                  itemBuilder: (context, i) {
                    final c = columns[i] is Map ? columns[i] as Map<String, dynamic> : <String, dynamic>{};
                    final name = c['name']?.toString() ?? '';
                    final type = c['type']?.toString() ?? '';
                    final key = (c['key']?.toString() ?? '').toUpperCase();
                    final isPk = key == 'PRI';
                    return Padding(
                      padding: const EdgeInsets.symmetric(vertical: 2),
                      child: Row(
                        children: [
                          Expanded(
                            child: Text(
                              name,
                              style: TextStyle(
                                fontSize: 11,
                                fontWeight: isPk ? FontWeight.w600 : FontWeight.normal,
                                color: colorScheme.onSurface,
                              ),
                              overflow: TextOverflow.ellipsis,
                            ),
                          ),
                          const SizedBox(width: 4),
                          Text(
                            type,
                            style: TextStyle(
                              fontSize: 10,
                              color: colorScheme.onSurfaceVariant,
                            ),
                            overflow: TextOverflow.ellipsis,
                          ),
                        ],
                      ),
                    );
                  },
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
