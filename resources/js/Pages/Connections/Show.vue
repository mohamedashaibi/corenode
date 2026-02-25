<script setup>
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout.vue';
import ErDiagram from '@/Components/ErDiagram.vue';
import PrimaryButton from '@/Components/PrimaryButton.vue';
import { Head, Link, router } from '@inertiajs/vue3';
import { ref, computed, watch, onMounted } from 'vue';
import axios from 'axios';
import { useTranslations } from '@/composables/useTranslations';
import { useConnectionApi } from '@/composables/useConnectionApi';

const t = useTranslations();
const props = defineProps({
    connection: Object,
    savedQueries: Array,
    isLocal: { type: Boolean, default: false },
});

const connectionRef = computed(() => props.connection);
const isLocalRef = computed(() => props.isLocal);
const api = useConnectionApi(connectionRef, isLocalRef);

const connectionId = computed(() => props.connection?.id ?? props.connection?.name);
const backupLoading = ref(false);
const activeTab = ref('query');
const queryPlaceholder = computed(() =>
    props.connection.driver === 'mongodb'
        ? '{"collection":"users","filter":{},"limit":100} or just: users'
        : 'SELECT * FROM ...'
);

const schema = ref({});
const schemaWithRels = ref({ tables: {}, relationships: [] });
const schemaLoading = ref(false);
const schemaError = ref(null);

function loadSchema() {
    schemaLoading.value = true;
    schemaError.value = null;
    Promise.all([api.getSchema(), api.getSchemaRelationships()])
        .then(([r1, r2]) => {
            schema.value = r1.data;
            schemaWithRels.value = { tables: r2.data.tables || {}, relationships: r2.data.relationships || [] };
        })
        .catch((e) => {
            schemaError.value = e.response?.data?.error || e.message;
        })
        .finally(() => { schemaLoading.value = false; });
}

const querySql = ref('SELECT * FROM ');
const queryLoading = ref(false);
const queryError = ref(null);
const queryResult = ref({ data: [], columns: [], affected: 0 });
const queryHistory = ref([]);

function onQueryKeydown(e) {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault();
        runQuery();
    }
}

function runQuery(optionalSql = null) {
    const sql = optionalSql ?? querySql.value?.trim();
    if (!sql) return;
    queryLoading.value = true;
    queryError.value = null;
    if (!queryHistory.value.includes(sql)) {
        queryHistory.value = [sql, ...queryHistory.value].slice(0, 20);
    }
    api.runQuery(sql)
        .then(({ data }) => {
            queryResult.value = {
                data: data.data ?? [],
                columns: data.columns ?? (data.data?.[0] ? Object.keys(data.data[0]) : []),
                affected: data.affected ?? 0,
            };
        })
        .catch((e) => {
            queryError.value = e.response?.data?.error || e.message;
            queryResult.value = { data: [], columns: [], affected: 0 };
        })
        .finally(() => { queryLoading.value = false; });
}

function runHistoryQuery(sql) {
    querySql.value = sql;
    runQuery(sql);
}

const selectedTable = ref(null);
const tableData = ref({ data: [], columns: [] });
const tableLoading = ref(false);
const tableError = ref(null);

function loadTable(tableName) {
    selectedTable.value = tableName;
    querySql.value = `SELECT * FROM ${tableName} LIMIT 100`;
    tableLoading.value = true;
    tableError.value = null;
    api.getTableData(tableName, { limit: 100 })
        .then(({ data }) => {
            tableData.value = { data: data.data ?? [], columns: data.columns ?? [] };
        })
        .catch((e) => {
            tableError.value = e.response?.data?.error || e.message;
            tableData.value = { data: [], columns: [] };
        })
        .finally(() => { tableLoading.value = false; });
}

const primaryKey = computed(() => {
    if (!selectedTable.value || !schemaWithRels.value.tables[selectedTable.value]) return [];
    return schemaWithRels.value.tables[selectedTable.value].primary_key || [];
});

/** In Query tab: results are editable when showing table data (not custom query result) and a table is selected. */
const resultsAreEditable = computed(() =>
    !!selectedTable.value &&
    queryResult.value.data.length === 0 &&
    tableData.value.data.length > 0
);

function getRowWhere(row) {
    const where = {};
    primaryKey.value.forEach((pk) => { where[pk] = row[pk]; });
    return Object.keys(where).length ? where : null;
}

const editingCell = ref(null);
const editValue = ref('');

function startEdit(rowIndex, col) {
    const row = tableData.value.data[rowIndex];
    editingCell.value = { rowIndex, col };
    editValue.value = row[col] != null ? String(row[col]) : '';
}

function saveEdit() {
    if (editingCell.value == null) return;
    const { rowIndex, col } = editingCell.value;
    const row = tableData.value.data[rowIndex];
    const where = getRowWhere(row);
    if (!where) {
        tableError.value = t('show.no_primary_key');
        editingCell.value = null;
        return;
    }
    const newVal = editValue.value === '' ? null : editValue.value;
    api.updateRow(selectedTable.value, where, { [col]: newVal })
        .then(() => {
            tableData.value.data[rowIndex] = { ...row, [col]: newVal };
            editingCell.value = null;
            tableError.value = null;
            showToast(t('show.toast_row_updated'));
        })
        .catch((e) => { tableError.value = e.response?.data?.error || e.message; });
}

function cancelEdit() {
    editingCell.value = null;
}

function deleteRow(row) {
    const where = getRowWhere(row);
    if (!where || !confirm(t('show.delete_row_confirm'))) return;
    api.deleteRow(selectedTable.value, where)
        .then(() => {
            tableData.value.data = tableData.value.data.filter((r) => r !== row);
            tableError.value = null;
            showToast(t('show.toast_row_deleted'));
        })
        .catch((e) => { tableError.value = e.response?.data?.error || e.message; });
}

const addRowOpen = ref(false);
const newRow = ref({});

function openAddRow() {
    newRow.value = {};
    tableData.value.columns.forEach((c) => { newRow.value[c] = ''; });
    addRowOpen.value = true;
}

function submitAddRow() {
    const row = {};
    tableData.value.columns.forEach((c) => {
        const v = newRow.value[c];
        row[c] = v === '' || v == null ? null : v;
    });
    api.insertRow(selectedTable.value, row)
        .then(() => {
            addRowOpen.value = false;
            loadTable(selectedTable.value);
            tableError.value = null;
            showToast(t('show.toast_row_added'));
        })
        .catch((e) => { tableError.value = e.response?.data?.error || e.message; });
}

async function exportTable(tableName) {
    if (props.isLocal) {
        const blob = await api.exportTable(tableName);
        if (blob) {
            const a = document.createElement('a');
            a.href = URL.createObjectURL(blob);
            a.download = `${tableName}.csv`;
            a.click();
            URL.revokeObjectURL(a.href);
        }
    } else {
        window.location.href = route('connections.table.export', { connection: connectionId.value, table: tableName });
    }
}

const saveQueryName = ref('');
const saveQueryOpen = ref(false);

// AI query generator
const aiPrompt = ref('');
const aiLoading = ref(false);
const aiError = ref(null);
const aiPanelOpen = ref(false);

function generateAiQuery() {
    const prompt = aiPrompt.value?.trim();
    if (!prompt) return;
    aiLoading.value = true;
    aiError.value = null;
    api.generateQuery(prompt)
        .then(({ data }) => {
            querySql.value = data.query ?? '';
            aiPrompt.value = '';
            aiError.value = null;
            aiPanelOpen.value = false;
            showToast(t('show.ai_query_generated'));
        })
        .catch((e) => {
            aiError.value = e.response?.data?.error || e.message;
        })
        .finally(() => { aiLoading.value = false; });
}

// Query builder (SQL only)
const qbPanelOpen = ref(false);
const qbTable = ref('');
const qbJoins = ref([]);
const qbColumns = ref([]);
const qbConditions = ref([]);
const qbOrderBy = ref('');
const qbOrderDir = ref('ASC');
const qbLimit = ref(100);

const qbTableList = computed(() => Object.keys(schema.value || {}).sort());
const qbTablesInQuery = computed(() => {
    const main = qbTable.value?.trim();
    if (!main) return [];
    return [main, ...qbJoins.value.map((j) => j.table).filter(Boolean)];
});
const qbColumnList = computed(() => {
    const tables = qbTablesInQuery.value;
    if (!tables.length) return [];
    if (tables.length === 1) {
        const cols = schema.value?.[tables[0]] || [];
        return cols.map((c) => c.name);
    }
    const out = [];
    for (const t of tables) {
        const cols = schema.value?.[t] || [];
        for (const c of cols) out.push(t + '.' + c.name);
    }
    return out;
});
function qbLeftColumnsForJoin(joinIndex) {
    const tables = [qbTable.value, ...qbJoins.value.slice(0, joinIndex).map((j) => j.table)].filter(Boolean);
    const out = [];
    for (const t of tables) {
        const cols = schema.value?.[t] || [];
        for (const c of cols) out.push(t + '.' + c.name);
    }
    return out;
}
function qbRightColumnsForJoin(joinIndex) {
    const t = qbJoins.value[joinIndex]?.table;
    if (!t || !schema.value?.[t]) return [];
    return (schema.value[t] || []).map((c) => t + '.' + c.name);
}
const qbJoinTableOptions = computed(() => {
    const used = new Set(qbTablesInQuery.value);
    return qbTableList.value.filter((t) => !used.has(t));
});

function qbQuoteId(name) {
    const d = props.connection?.driver;
    if (d === 'mysql' || d === 'mariadb') return '`' + String(name).replace(/`/g, '``') + '`';
    if (d === 'pgsql' || d === 'sqlite') return '"' + String(name).replace(/"/g, '""') + '"';
    if (d === 'sqlsrv') return '[' + String(name).replace(/]/g, ']]') + ']';
    return '`' + String(name).replace(/`/g, '``') + '`';
}
function qbQuoteColumn(ref) {
    if (!ref) return '';
    const s = String(ref).trim();
    if (s.includes('.')) {
        const [t, c] = s.split('.');
        if (t && c) return qbQuoteId(t.trim()) + '.' + qbQuoteId(c.trim());
    }
    return qbQuoteId(s);
}

/** When there are joins, bare column names must be table-qualified to avoid "ambiguous column" errors. */
function qbQuoteColumnQualified(ref, mainTable) {
    if (!ref) return '';
    const s = String(ref).trim();
    const hasJoins = qbJoins.value.length > 0;
    if (s.includes('.')) {
        const [t, c] = s.split('.');
        if (t && c) return qbQuoteId(t.trim()) + '.' + qbQuoteId(c.trim());
    }
    if (hasJoins && mainTable) return qbQuoteId(mainTable) + '.' + qbQuoteId(s);
    return qbQuoteId(s);
}

function qbEscapeValue(val) {
    if (val == null || val === '') return 'NULL';
    const s = String(val);
    if (s.toUpperCase() === 'NULL') return 'NULL';
    return "'" + s.replace(/'/g, "''") + "'";
}

function addQbJoin() {
    qbJoins.value = [...qbJoins.value, { table: '', type: 'INNER', onLeft: '', onRight: '' }];
}

function removeQbJoin(i) {
    qbJoins.value = qbJoins.value.filter((_, idx) => idx !== i);
}

function addQbCondition() {
    const first = qbColumnList.value[0] || '';
    qbConditions.value = [...qbConditions.value, { column: first, operator: '=', value: '' }];
}

function removeQbCondition(i) {
    qbConditions.value = qbConditions.value.filter((_, idx) => idx !== i);
}

function buildQueryFromBuilder() {
    const table = qbTable.value?.trim();
    if (!table) return null;
    const cols = qbColumns.value.length ? qbColumns.value : qbColumnList.value;
    const colList = cols.map((c) => qbQuoteColumnQualified(c, table)).join(', ');
    const limit = Math.min(parseInt(qbLimit.value, 10) || 100, 10000);
    const isSqlSrv = props.connection?.driver === 'sqlsrv';
    const selectPart = isSqlSrv && !isNaN(limit) && limit > 0
        ? 'SELECT TOP (' + limit + ') ' + (colList || '*')
        : 'SELECT ' + (colList || '*');
    let sql = selectPart + ' FROM ' + qbQuoteId(table);
    for (let i = 0; i < qbJoins.value.length; i++) {
        const j = qbJoins.value[i];
        if (!j.table || !j.onLeft || !j.onRight) continue;
        const joinType = (j.type || 'INNER').toUpperCase().replace(' ', ' ');
        sql += ' ' + joinType + ' JOIN ' + qbQuoteId(j.table) + ' ON ' + qbQuoteColumn(j.onLeft) + ' = ' + qbQuoteColumn(j.onRight);
    }
    const conditions = qbConditions.value.filter((c) => c.column && c.operator);
    if (conditions.length) {
        const parts = conditions.map((c) => {
            const col = qbQuoteColumnQualified(c.column, table);
            const op = c.operator.toUpperCase();
            const val = c.value?.trim();
            if (op === 'IS NULL') return col + ' IS NULL';
            if (op === 'IS NOT NULL') return col + ' IS NOT NULL';
            if (op === 'IN' && val) return col + ' IN (' + val.split(',').map((v) => qbEscapeValue(v.trim())).join(', ') + ')';
            return col + ' ' + op + ' ' + (val === '' || val === undefined ? 'NULL' : qbEscapeValue(val));
        });
        sql += ' WHERE ' + parts.join(' AND ');
    }
    if (qbOrderBy.value) {
        sql += ' ORDER BY ' + qbQuoteColumnQualified(qbOrderBy.value, table) + ' ' + (qbOrderDir.value === 'DESC' ? 'DESC' : 'ASC');
    }
    if (!isSqlSrv && !isNaN(limit) && limit > 0) sql += ' LIMIT ' + limit;
    return sql;
}

function qbInsertSql() {
    const sql = buildQueryFromBuilder();
    if (sql) querySql.value = sql;
}

function qbRun() {
    const sql = buildQueryFromBuilder();
    if (sql) {
        querySql.value = sql;
        runQuery(sql);
    }
}

function openSaveQuery() {
    saveQueryOpen.value = true;
    saveQueryName.value = '';
}

function doSaveQuery() {
    if (!saveQueryName.value.trim()) return;
    axios.post(route('saved-queries.store'), {
        database_connection_id: connectionId.value,
        name: saveQueryName.value.trim(),
        query: querySql.value,
    }).then(() => {
        saveQueryOpen.value = false;
        router.reload({ only: ['savedQueries'] });
    });
}

function loadSavedQuery(q) {
    querySql.value = q.query;
}

function deleteSavedQuery(q) {
    if (!confirm(t('show.delete_query_confirm'))) return;
    axios.delete(route('saved-queries.destroy', q.id)).then(() => {
        router.reload({ only: ['savedQueries'] });
    });
}

const testLoading = ref(false);
const testResult = ref(null);

function testConnection() {
    testLoading.value = true;
    testResult.value = null;
    api.test()
        .then(({ data }) => { testResult.value = data.ok; })
        .finally(() => { testLoading.value = false; });
}

const currentStructure = computed(() => {
    if (!selectedTable.value || !schemaWithRels.value.tables[selectedTable.value]) return null;
    return schemaWithRels.value.tables[selectedTable.value];
});

// Table editor (Schema tab): options, collations, drop
const tableOptions = ref(null);
const tableOptionsLoading = ref(false);
const collations = ref([]);
const dropTableModalOpen = ref(false);
const dropTableLoading = ref(false);
const dropTableError = ref(null);
const alterTableForm = ref({ name: '', collation: '', engine: '', comment: '' });
const alterTableLoading = ref(false);
const alterTableError = ref(null);

function loadTableOptions() {
    if (!selectedTable.value) return;
    tableOptionsLoading.value = true;
    tableOptions.value = null;
    Promise.all([
        api.getTableOptions(selectedTable.value),
        props.connection?.driver === 'mysql' || props.connection?.driver === 'mariadb' ? api.getCollations() : Promise.resolve({ data: [] }),
    ])
        .then(([optsRes, collRes]) => {
            const opts = optsRes.data;
            tableOptions.value = opts;
            alterTableForm.value = {
                name: opts.name ?? selectedTable.value,
                collation: opts.collation ?? '',
                engine: opts.engine ?? 'InnoDB',
                comment: opts.comment ?? '',
            };
            collations.value = Array.isArray(collRes.data) ? collRes.data : [];
        })
        .catch(() => { tableOptions.value = null; })
        .finally(() => { tableOptionsLoading.value = false; });
}

function saveTableOptions() {
    if (!selectedTable.value) return;
    alterTableLoading.value = true;
    alterTableError.value = null;
    const payload = {
        name: alterTableForm.value.name && alterTableForm.value.name !== selectedTable.value ? alterTableForm.value.name : undefined,
        collation: alterTableForm.value.collation || undefined,
        engine: alterTableForm.value.engine || undefined,
        comment: alterTableForm.value.comment !== undefined ? alterTableForm.value.comment : undefined,
    };
    api.alterTableOptions(selectedTable.value, payload)
        .then(() => {
            const newName = payload.name || selectedTable.value;
            if (payload.name) selectedTable.value = newName;
            loadSchema();
            loadTableOptions();
            alterTableError.value = null;
            showToast(t('show.toast_table_updated'));
        })
        .catch((e) => { alterTableError.value = e.response?.data?.error || e.message; })
        .finally(() => { alterTableLoading.value = false; });
}

function openDropTableModal() {
    dropTableModalOpen.value = true;
    dropTableError.value = null;
}

function closeDropTableModal() {
    dropTableModalOpen.value = false;
    dropTableLoading.value = false;
    dropTableError.value = null;
}

function confirmDropTable() {
    if (!selectedTable.value) return;
    dropTableLoading.value = true;
    dropTableError.value = null;
    api.dropTable(selectedTable.value)
        .then(() => {
            closeDropTableModal();
            selectedTable.value = null;
            tableOptions.value = null;
            loadSchema();
            showToast(t('show.toast_table_dropped'));
        })
        .catch((e) => { dropTableError.value = e.response?.data?.error || e.message; })
        .finally(() => { dropTableLoading.value = false; });
}

// Columns editor (detailed list with add/edit/drop)
const columnsDetailed = ref([]);
const columnsLoading = ref(false);
const columnDataTypes = ref([]);

function loadColumnDataTypes() {
    if (props.connection?.driver === 'mongodb') {
        columnDataTypes.value = [];
        return;
    }
    api.getColumnDataTypes()
        .then(({ data }) => { columnDataTypes.value = Array.isArray(data) ? data : []; })
        .catch(() => { columnDataTypes.value = []; });
}

function loadColumnsDetailed() {
    if (!selectedTable.value || props.connection?.driver === 'mongodb') {
        columnsDetailed.value = [];
        return;
    }
    columnsLoading.value = true;
    api.getColumns(selectedTable.value)
        .then(({ data }) => { columnsDetailed.value = Array.isArray(data) ? data : []; })
        .catch(() => { columnsDetailed.value = []; })
        .finally(() => { columnsLoading.value = false; });
}

watch([() => activeTab.value, () => selectedTable.value], ([tab, table]) => {
    if (tab === 'structure' && table) {
        loadTableOptions();
        loadColumnsDetailed();
        loadColumnDataTypes();
    }
});

function isEnumSetType(type) {
    if (!type || typeof type !== 'string') return false;
    const t = type.toUpperCase().trim();
    return t === 'ENUM' || t === 'SET' || /^(ENUM|SET)\s*\(/i.test(type);
}

function isBooleanType(type) {
    if (!type || typeof type !== 'string') return false;
    const t = type.toUpperCase().trim();
    return t === 'BOOLEAN' || t === 'BIT' || /^BIT\s*\(/i.test(type);
}

function normalizeBooleanDefault(val) {
    if (val == null || val === '') return '';
    const v = String(val).toLowerCase();
    if (v === '1' || v === 'true' || v === 'yes') return '1';
    if (v === '0' || v === 'false' || v === 'no') return '0';
    return val;
}

function parseEnumSetType(typeStr) {
    if (!typeStr || typeof typeStr !== 'string') return null;
    const m = typeStr.trim().match(/^(ENUM|SET)\s*\((.*)\)\s*$/is);
    if (!m) return null;
    const base = m[1].toUpperCase();
    const rest = m[2].trim();
    const values = [];
    const re = /'((?:[^']|'')*)'|"((?:[^"]|"")*)"/g;
    let match;
    while ((match = re.exec(rest)) !== null) {
        const v = (match[1] !== undefined ? match[1] : match[2]).replace(/''/g, "'");
        values.push(v);
    }
    return { base, values };
}

function buildEnumSetType(base, values) {
    const list = values.filter((v) => String(v).trim() !== '').map((v) => "'" + String(v).replace(/'/g, "''") + "'");
    if (!list.length) return base + "('')";
    return base + '(' + list.join(',') + ')';
}

function addEnumValue(formRef) {
    const form = formRef === 'add' ? addColumnForm.value : editColumnForm.value;
    if (!form.enumValues) form.enumValues = [];
    form.enumValues = [...form.enumValues, ''];
}

function removeEnumValue(formRef, index) {
    const form = formRef === 'add' ? addColumnForm.value : editColumnForm.value;
    if (!form.enumValues || form.enumValues.length <= 1) return;
    form.enumValues = form.enumValues.filter((_, i) => i !== index);
}

const addColumnOpen = ref(false);
const addColumnForm = ref({ name: '', type: 'VARCHAR(255)', null: true, default: '', collation: '', comment: '', enumValues: [] });
const addColumnLoading = ref(false);
const addColumnError = ref(null);

function openAddColumnModal() {
    addColumnOpen.value = true;
    const defaultType = columnDataTypes.value.length ? columnDataTypes.value[0] : 'VARCHAR(255)';
    const isEnumSet = defaultType === 'ENUM' || defaultType === 'SET';
    addColumnForm.value = {
        name: '',
        type: defaultType,
        null: true,
        default: '',
        collation: '',
        comment: '',
        enumValues: isEnumSet ? [''] : [],
    };
    addColumnError.value = null;
}

function closeAddColumnModal() {
    addColumnOpen.value = false;
    addColumnError.value = null;
}

watch(() => addColumnForm.value.type, (newType) => {
    if (newType === 'ENUM' || newType === 'SET') {
        if (!addColumnForm.value.enumValues || addColumnForm.value.enumValues.length === 0) {
            addColumnForm.value.enumValues = [''];
        }
    }
});

function submitAddColumn() {
    if (!selectedTable.value || !addColumnForm.value.name?.trim()) return;
    addColumnLoading.value = true;
    addColumnError.value = null;
    let type = addColumnForm.value.type || 'VARCHAR(255)';
    if (addColumnForm.value.type === 'ENUM' || addColumnForm.value.type === 'SET') {
        type = buildEnumSetType(addColumnForm.value.type, addColumnForm.value.enumValues || []);
    }
    const payload = {
        name: addColumnForm.value.name.trim(),
        type,
        null: !!addColumnForm.value.null,
        default: addColumnForm.value.default === '' ? undefined : addColumnForm.value.default,
        collation: addColumnForm.value.collation || undefined,
        comment: addColumnForm.value.comment || undefined,
    };
    api.addColumn(selectedTable.value, payload)
        .then(() => {
            closeAddColumnModal();
            loadSchema();
            loadTableOptions();
            loadColumnsDetailed();
            showToast(t('show.toast_column_added'));
        })
        .catch((e) => { addColumnError.value = e.response?.data?.error || e.message; })
        .finally(() => { addColumnLoading.value = false; });
}

const editColumnOpen = ref(false);
const editColumnName = ref('');
const editColumnForm = ref({ name: '', type: '', null: true, default: '', collation: '', comment: '', enumValues: [] });
const editColumnLoading = ref(false);
const editColumnError = ref(null);

function openEditColumnModal(col) {
    editColumnName.value = col.name;
    const parsed = parseEnumSetType(col.type || '');
    let defaultVal = col.default ?? '';
    if (isBooleanType(col.type)) defaultVal = normalizeBooleanDefault(defaultVal);
    if (parsed) {
        editColumnForm.value = {
            name: col.name,
            type: parsed.base,
            null: !!col.null,
            default: col.default ?? '',
            collation: col.collation ?? '',
            comment: col.comment ?? '',
            enumValues: parsed.values.length ? parsed.values : [''],
        };
    } else {
        editColumnForm.value = {
            name: col.name,
            type: col.type || '',
            null: !!col.null,
            default: defaultVal,
            collation: col.collation ?? '',
            comment: col.comment ?? '',
            enumValues: [],
        };
    }
    editColumnOpen.value = true;
    editColumnError.value = null;
}

function closeEditColumnModal() {
    editColumnOpen.value = false;
    editColumnError.value = null;
}

watch(() => editColumnForm.value.type, (newType) => {
    if (newType === 'ENUM' || newType === 'SET') {
        if (!editColumnForm.value.enumValues || editColumnForm.value.enumValues.length === 0) {
            editColumnForm.value.enumValues = [''];
        }
    }
});

function submitEditColumn() {
    if (!selectedTable.value || !editColumnName.value) return;
    editColumnLoading.value = true;
    editColumnError.value = null;
    let type = editColumnForm.value.type || undefined;
    if (editColumnForm.value.type === 'ENUM' || editColumnForm.value.type === 'SET') {
        type = buildEnumSetType(editColumnForm.value.type, editColumnForm.value.enumValues || []);
    }
    const payload = {
        name: editColumnForm.value.name.trim() !== editColumnName.value ? editColumnForm.value.name.trim() : undefined,
        type,
        null: editColumnForm.value.null,
        default: editColumnForm.value.default === '' ? undefined : editColumnForm.value.default,
        collation: editColumnForm.value.collation || undefined,
        comment: editColumnForm.value.comment !== undefined ? editColumnForm.value.comment : undefined,
    };
    api.alterColumn(selectedTable.value, editColumnName.value, payload)
        .then(() => {
            closeEditColumnModal();
            loadSchema();
            loadTableOptions();
            loadColumnsDetailed();
            showToast(t('show.toast_column_updated'));
        })
        .catch((e) => { editColumnError.value = e.response?.data?.error || e.message; })
        .finally(() => { editColumnLoading.value = false; });
}

const dropColumnOpen = ref(false);
const dropColumnTarget = ref('');
const dropColumnLoading = ref(false);
const dropColumnError = ref(null);

const editColumnTypeOptions = computed(() => {
    const list = [...columnDataTypes.value];
    const current = editColumnForm.value.type;
    if (current && !list.includes(current)) {
        list.unshift(current);
    }
    return list;
});

function openDropColumnModal(colName) {
    dropColumnTarget.value = colName;
    dropColumnOpen.value = true;
    dropColumnError.value = null;
}

function closeDropColumnModal() {
    dropColumnOpen.value = false;
    dropColumnTarget.value = '';
    dropColumnError.value = null;
}

function confirmDropColumn() {
    if (!selectedTable.value || !dropColumnTarget.value) return;
    dropColumnLoading.value = true;
    dropColumnError.value = null;
    api.dropColumn(selectedTable.value, dropColumnTarget.value)
        .then(() => {
            closeDropColumnModal();
            loadSchema();
            loadTableOptions();
            loadColumnsDetailed();
            showToast(t('show.toast_column_dropped'));
        })
        .catch((e) => { dropColumnError.value = e.response?.data?.error || e.message; })
        .finally(() => { dropColumnLoading.value = false; });
}

/** Get FK info for a column if it's a foreign key (Data tab - uses current table structure). */
function getFkForColumn(col) {
    const fks = currentStructure.value?.foreign_keys || [];
    return fks.find((fk) => fk.column === col) || null;
}

/** Map: column name -> FK info. Built from all tables (for Query tab where we don't know source table). */
const fkMapByColumnName = computed(() => {
    const map = {};
    const tables = schemaWithRels.value.tables || {};
    for (const tableName of Object.keys(tables)) {
        const fks = tables[tableName].foreign_keys || [];
        for (const fk of fks) {
            const col = fk.column;
            if (!map[col]) {
                map[col] = { referenced_table: fk.referenced_table, referenced_column: fk.referenced_column };
            }
        }
    }
    return map;
});

/** Get FK info for a column by name (Query tab - uses global schema). */
function getFkForColumnInQuery(col) {
    return fkMapByColumnName.value[col] || null;
}

const refRowModal = ref({ open: false, table: null, row: null, columns: [], loading: false, error: null });

function viewRefRowFromFk(fk, value) {
    if (!fk || value == null || value === '') return;
    refRowModal.value = {
        open: true,
        table: fk.referenced_table,
        row: null,
        columns: [],
        loading: true,
        error: null,
    };
    const where = { [fk.referenced_column]: value };
    api.getTableData(fk.referenced_table, { limit: 1, offset: 0, where: JSON.stringify(where) })
        .then(({ data }) => {
            const rows = data.data ?? [];
            refRowModal.value.row = rows[0] ?? null;
            refRowModal.value.columns = data.columns ?? [];
            refRowModal.value.error = rows.length ? null : t('show.ref_row_not_found');
        })
        .catch((e) => {
            refRowModal.value.error = e.response?.data?.error || e.message;
        })
        .finally(() => {
            refRowModal.value.loading = false;
        });
}

function closeRefRowModal() {
    refRowModal.value.open = false;
    refRowModal.value.table = null;
    refRowModal.value.row = null;
    refRowModal.value.columns = [];
}

async function downloadBackup(tableName = null) {
    backupLoading.value = true;
    try {
        const res = await api.backup(tableName);
        const contentType = res.headers.get('Content-Type') || '';
        if (!res.ok) {
            const err = await res.json().catch(() => ({ error: res.statusText }));
            alert(err.error || t('connections.connection_failed'));
            return;
        }
        const blob = await res.blob();
        const cd = res.headers.get('Content-Disposition') || '';
        const match = cd.match(/filename="?([^";\n]+)"?/);
        const filename = match ? match[1].trim() : `backup_${new Date().toISOString().slice(0, 10)}.${contentType.includes('json') ? 'json' : 'sql'}`;
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = filename;
        a.click();
        URL.revokeObjectURL(a.href);
    } catch (e) {
        alert(e.message || t('connections.connection_failed'));
    } finally {
        backupLoading.value = false;
    }
}

const restoreOpen = ref(false);
const truncateModalOpen = ref(false);
const truncateIgnoreFk = ref(false);
const truncateLoading = ref(false);
const truncateError = ref(null);
const restoreFile = ref(null);
const restoreSql = ref('');
const restoreLoading = ref(false);
const restoreResult = ref(null);

function openRestore() {
    restoreOpen.value = true;
    restoreFile.value = null;
    restoreSql.value = '';
    restoreResult.value = null;
}

function submitRestore() {
    const hasFile = restoreFile.value?.length;
    const hasSql = restoreSql.value.trim();
    if (!hasFile && !hasSql) return;

    restoreLoading.value = true;
    restoreResult.value = null;

    const doPost = (payload) => {
        api.restore(payload)
            .then(({ data }) => {
                restoreResult.value = data;
                if (data.ok) {
                    loadSchema();
                    if (selectedTable.value) loadTable(selectedTable.value);
                }
            })
            .catch((e) => {
                restoreResult.value = { error: e.response?.data?.error || e.message };
            })
            .finally(() => { restoreLoading.value = false; });
    };

    if (hasFile) {
        const formData = new FormData();
        formData.append('file', restoreFile.value[0]);
        doPost(formData);
    } else {
        doPost({ sql: restoreSql.value.trim() });
    }
}

function onRestoreFileChange(e) {
    restoreFile.value = e.target.files;
}

function openTruncateModal() {
    truncateModalOpen.value = true;
    truncateIgnoreFk.value = false;
    truncateError.value = null;
}

function closeTruncateModal() {
    truncateModalOpen.value = false;
    truncateLoading.value = false;
    truncateError.value = null;
}

function submitTruncate() {
    if (!selectedTable.value) return;
    truncateLoading.value = true;
    truncateError.value = null;
    api.truncateTable(selectedTable.value, { ignore_foreign_keys: truncateIgnoreFk.value })
        .then(() => {
            closeTruncateModal();
            loadTable(selectedTable.value);
            tableError.value = null;
            showToast(t('show.toast_table_truncated'));
        })
        .catch((e) => {
            truncateError.value = e.response?.data?.error || e.message;
        })
        .finally(() => { truncateLoading.value = false; });
}

const toast = ref(null);
function showToast(message) {
    toast.value = message;
    setTimeout(() => { toast.value = null; }, 3000);
}

function inferCellType(val) {
    if (val == null) return 'null';
    if (typeof val === 'boolean') return 'bool';
    if (typeof val === 'number') return 'int';
    const s = String(val);
    if (/^\d{4}-\d{2}-\d{2}/.test(s) || /^\d{2}:\d{2}/.test(s)) return 'date';
    return 'str';
}

const dbSettingsSupported = computed(() =>
    props.connection?.driver === 'mysql' || props.connection?.driver === 'mariadb' || props.connection?.driver === 'pgsql' || props.connection?.driver === 'sqlsrv'
);
const dbOptionsForm = ref({ charset: '', collation: '', encoding: '' });
const dbOptionsLoading = ref(false);
const dbOptionsError = ref(null);
const dbOptionsSaving = ref(false);
const dbOptionsSaveError = ref(null);
const collationsForDb = ref([]);
const charsetsForDb = ref([]);

function loadDatabaseOptions() {
    if (!dbSettingsSupported.value) return;
    dbOptionsLoading.value = true;
    dbOptionsError.value = null;
    api.getDatabaseOptions()
        .then(({ data }) => {
            dbOptionsForm.value = {
                charset: data.charset ?? '',
                collation: data.collation ?? '',
                encoding: data.encoding ?? '',
            };
        })
        .catch((e) => { dbOptionsError.value = e.response?.data?.error || e.message; })
        .finally(() => { dbOptionsLoading.value = false; });
}

function saveDatabaseOptions() {
    if (!dbSettingsSupported.value) return;
    dbOptionsSaving.value = true;
    dbOptionsSaveError.value = null;
    const payload = { collation: dbOptionsForm.value.collation || undefined };
    if (props.connection?.driver === 'mysql' || props.connection?.driver === 'mariadb') payload.charset = dbOptionsForm.value.charset || undefined;
    api.updateDatabaseOptions(payload)
        .then(() => { showToast(t('show.toast_database_options_saved')); })
        .catch((e) => { dbOptionsSaveError.value = e.response?.data?.error || e.message; })
        .finally(() => { dbOptionsSaving.value = false; });
}

const dbUsers = ref([]);
const dbUsersLoading = ref(false);
const dbUsersError = ref(null);
const grantablePrivileges = ref([]);

function loadDatabaseUsers() {
    if (props.connection?.driver !== 'mysql' && props.connection?.driver !== 'mariadb') return;
    dbUsersLoading.value = true;
    dbUsersError.value = null;
    api.getDatabaseUsers()
        .then(({ data }) => { dbUsers.value = Array.isArray(data) ? data : []; })
        .catch((e) => { dbUsersError.value = e.response?.data?.error || e.message; })
        .finally(() => { dbUsersLoading.value = false; });
}

function loadGrantablePrivileges() {
    if (props.connection?.driver !== 'mysql' && props.connection?.driver !== 'mariadb') return;
    api.getGrantablePrivileges().then(({ data }) => { grantablePrivileges.value = Array.isArray(data) ? data : []; });
}

const addUserModalOpen = ref(false);
const addUserForm = ref({ username: '', host: '%', password: '', privileges: [] });
const addUserLoading = ref(false);
const addUserError = ref(null);

function openAddUserModal() {
    addUserModalOpen.value = true;
    addUserForm.value = { username: '', host: '%', password: '', privileges: [] };
    addUserError.value = null;
    if (grantablePrivileges.value.length === 0) loadGrantablePrivileges();
}

function closeAddUserModal() {
    addUserModalOpen.value = false;
    addUserError.value = null;
}

function togglePrivilege(priv) {
    const p = addUserForm.value.privileges || [];
    const i = p.indexOf(priv);
    if (i === -1) addUserForm.value.privileges = [...p, priv];
    else addUserForm.value.privileges = p.filter((x) => x !== priv);
}

function submitAddUser() {
    if (!addUserForm.value.username?.trim() || !addUserForm.value.password) return;
    addUserLoading.value = true;
    addUserError.value = null;
    api.createDatabaseUser({
        username: addUserForm.value.username.trim(),
        host: addUserForm.value.host || '%',
        password: addUserForm.value.password,
        privileges: addUserForm.value.privileges || [],
    })
        .then(() => {
            closeAddUserModal();
            loadDatabaseUsers();
            showToast(t('show.toast_user_created'));
        })
        .catch((e) => { addUserError.value = e.response?.data?.error || e.message; })
        .finally(() => { addUserLoading.value = false; });
}

const dropUserModalOpen = ref(false);
const dropUserTarget = ref(null);
const dropUserLoading = ref(false);
const dropUserError = ref(null);

function confirmDropUser(u) {
    dropUserTarget.value = u;
    dropUserModalOpen.value = true;
    dropUserError.value = null;
}

function closeDropUserModal() {
    dropUserModalOpen.value = false;
    dropUserTarget.value = null;
    dropUserError.value = null;
}

function confirmDropUserSubmit() {
    if (!dropUserTarget.value) return;
    dropUserLoading.value = true;
    dropUserError.value = null;
    api.dropDatabaseUser({ username: dropUserTarget.value.user, host: dropUserTarget.value.host })
        .then(() => {
            closeDropUserModal();
            loadDatabaseUsers();
            showToast(t('show.toast_user_dropped'));
        })
        .catch((e) => { dropUserError.value = e.response?.data?.error || e.message; })
        .finally(() => { dropUserLoading.value = false; });
}

watch(activeTab, (tab) => {
    if (tab === 'settings') {
        loadDatabaseOptions();
        if (props.connection?.driver === 'mysql' || props.connection?.driver === 'mariadb') {
            if (collations.value.length === 0) {
                api.getCollations()
                    .then(({ data }) => { collationsForDb.value = Array.isArray(data) ? data : []; })
                    .catch((e) => {
                        collationsForDb.value = [];
                        const msg = e.response?.data?.error ?? e.response?.data?.message ?? e.message;
                        if (msg) showToast(msg);
                    });
            } else {
                collationsForDb.value = [...collations.value];
            }
            api.getCharsets()
                .then(({ data }) => { charsetsForDb.value = Array.isArray(data) ? data : []; })
                .catch((e) => {
                    charsetsForDb.value = [];
                });
            loadDatabaseUsers();
        }
    }
});

onMounted(() => {
    loadSchema();
});
</script>

<template>
    <Head :title="connection.name" />

    <!-- Toast -->
    <Transition
        enter-active-class="transition duration-300 ease-out"
        enter-from-class="opacity-0 translate-y-4 scale-95"
        enter-to-class="opacity-100 translate-y-0 scale-100"
        leave-active-class="transition duration-200 ease-in"
        leave-from-class="opacity-100 translate-y-0 scale-100"
        leave-to-class="opacity-0 translate-y-2 scale-95"
    >
        <div v-if="toast" class="fixed bottom-8 end-8 z-[100] flex items-center gap-3 rounded-2xl border border-cyan-500/40 bg-app-card/95 backdrop-blur-xl px-5 py-4 text-sm font-medium text-cyan-400 shadow-glow-cyan">
            <span class="flex h-8 w-8 items-center justify-center rounded-xl bg-cyan-500/20">✓</span>
            {{ toast }}
        </div>
    </Transition>

    <AuthenticatedLayout>
        <template #header>
            <div class="flex flex-wrap items-center justify-between gap-4">
                <div class="flex items-center gap-4">
                    <Link :href="route('connections.index')" class="flex items-center gap-1.5 rounded-xl px-3 py-2 text-sm font-medium text-app-muted transition-all duration-150 hover:bg-app-panel hover:text-cyan-400">← {{ t('connections.back') }}</Link>
                    <h2 class="text-xl font-bold tracking-tight text-app-text">{{ connection.name }}</h2>
                    <span class="rounded-xl border border-cyan-500/40 bg-cyan-500/15 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-cyan-400">{{ connection.driver }}</span>
                </div>
                <div class="flex flex-wrap items-center gap-2">
                    <button
                        type="button"
                        class="db-btn-ghost disabled:opacity-50"
                        :disabled="backupLoading"
                        @click="downloadBackup()"
                    >
                        {{ backupLoading ? t('connections.backing_up') : t('connections.backup_db') }}
                    </button>
                    <button type="button" class="db-btn-ghost" @click="openRestore">{{ t('connections.restore') }}</button>
                    <button
                        type="button"
                        class="db-btn-ghost disabled:opacity-50"
                        :disabled="testLoading"
                        @click="testConnection"
                    >
                        {{ testLoading ? t('connections.testing') : t('connections.test') }}
                    </button>
                    <span v-if="testResult === true" class="flex items-center gap-1.5 rounded-xl bg-cyan-500/15 px-3 py-1.5 text-sm font-medium text-cyan-400">✓ {{ t('connections.connected') }}</span>
                    <span v-if="testResult === false" class="flex items-center gap-1.5 rounded-xl bg-red-500/15 px-3 py-1.5 text-sm font-medium text-red-400">{{ t('connections.connection_failed') }}</span>
                </div>
            </div>
        </template>

        <div class="flex h-[calc(100vh-10rem)] gap-4 overflow-hidden px-4 pb-8 sm:px-6 lg:px-8">
            <!-- Left: Schema + Saved queries -->
            <div class="fui-card flex w-72 shrink-0 flex-col overflow-hidden rounded-2xl">
                <div class="border-b border-app-border/50 bg-app-panel/50 px-4 py-3">
                    <div class="flex items-center justify-between">
                        <h3 class="font-bold text-app-text">{{ t('show.schema') }}</h3>
                        <button type="button" class="rounded-lg px-2 py-1 text-xs font-medium text-cyan-400 transition-all duration-150 hover:bg-cyan-500/15" @click="loadSchema">{{ t('show.refresh') }}</button>
                    </div>
                </div>
                <div class="flex-1 overflow-y-auto p-2">
                    <p v-if="schemaLoading" class="px-2 py-4 text-sm text-app-muted">{{ t('common.loading') }}</p>
                    <p v-else-if="schemaError" class="px-2 py-4 text-sm text-red-400">{{ schemaError }}</p>
                    <div v-else class="space-y-0.5">
                        <button
                            v-for="table in Object.keys(schema)"
                            :key="table"
                            type="button"
                            class="block w-full rounded-xl px-3 py-2.5 text-left text-sm font-medium transition-all duration-150"
                            :class="selectedTable === table ? 'bg-cyan-500/20 text-cyan-400 border border-cyan-500/40' : 'text-app-muted hover:bg-app-panel/50 hover:text-app-text border border-transparent'"
                            @click="loadTable(table)"
                        >
                            {{ table }}
                        </button>
                        <p v-if="Object.keys(schema).length === 0" class="px-2 py-4 text-sm text-app-muted">{{ t('show.no_tables') }}</p>
                    </div>
                </div>
                <div v-if="!isLocal" class="border-t border-app-border/50 bg-app-panel/30 px-4 py-3">
                    <h3 class="font-bold text-app-text">{{ t('show.saved_queries') }}</h3>
                    <div class="mt-2 max-h-32 space-y-0.5 overflow-y-auto">
                        <div v-for="q in savedQueries" :key="q.id" class="group flex items-center justify-between gap-1 rounded-lg px-2 py-1.5 text-sm transition-all duration-150 hover:bg-app-panel/50">
                            <button type="button" class="min-w-0 flex-1 truncate text-left text-app-muted hover:text-cyan-400 transition-all duration-150" @click="loadSavedQuery(q)">{{ q.name }}</button>
                            <button type="button" class="shrink-0 rounded p-0.5 text-app-muted transition-all duration-150 hover:bg-red-500/20 hover:text-red-400" @click="deleteSavedQuery(q)">×</button>
                        </div>
                        <p v-if="!savedQueries?.length" class="text-xs text-app-muted">{{ t('show.none_saved') }}</p>
                    </div>
                </div>
                <div class="border-t border-app-border/50 px-4 py-3">
                    <h3 class="font-bold text-app-text">{{ t('show.query_history') }}</h3>
                    <div class="mt-2 max-h-32 space-y-0.5 overflow-y-auto">
                        <button
                            v-for="(sql, i) in queryHistory"
                            :key="i"
                            type="button"
                            class="block w-full truncate rounded-lg px-2 py-1.5 text-left text-xs text-app-muted transition-all duration-150 hover:bg-app-panel/50 hover:text-cyan-400"
                            :title="sql"
                            @click="runHistoryQuery(sql)"
                        >
                            {{ sql.replace(/\s+/g, ' ').slice(0, 40) }}…
                        </button>
                        <p v-if="!queryHistory.length" class="text-xs text-app-muted">{{ t('show.query_history_empty') }}</p>
                    </div>
                </div>
            </div>

            <!-- Center: Tabs + Content -->
            <div class="flex min-w-0 flex-1 flex-col gap-4 overflow-hidden">
                <div class="flex shrink-0 gap-1 rounded-2xl border border-app-border/50 bg-app-card p-1.5">
                    <button
                        v-for="tab in [{ k: 'query', l: t('show.query') }, { k: 'data', l: t('show.data') }, { k: 'structure', l: t('show.structure') }, { k: 'er', l: t('show.er_diagram') }, { k: 'settings', l: t('show.settings') }]"
                        :key="tab.k"
                        type="button"
                        class="rounded-xl px-4 py-2.5 text-sm font-semibold transition-all duration-150"
                        :class="activeTab === tab.k ? 'bg-cyan-500/20 text-cyan-400 shadow-glow-cyan-sm' : 'text-app-muted hover:bg-app-panel/50 hover:text-app-text'"
                        @click="activeTab = tab.k"
                    >
                        {{ tab.l }}
                    </button>
                </div>

            <!-- Query tab -->
            <template v-if="activeTab === 'query'">
                <!-- AI Query Generator -->
                <div class="shrink-0 rounded-2xl border border-app-border/50 bg-app-card overflow-hidden">
                    <button
                        type="button"
                        class="flex w-full items-center justify-between px-5 py-3 text-left transition-all duration-200 hover:bg-app-panel/50"
                        @click="aiPanelOpen = !aiPanelOpen"
                    >
                        <span class="flex items-center gap-2 text-sm font-semibold text-app-text">
                            <span class="flex h-8 w-8 items-center justify-center rounded-lg bg-cyan-500/20 text-cyan-400">✨</span>
                            {{ t('show.ai_query_generator') }}
                        </span>
                        <span class="inline-block text-app-muted transition-transform duration-200" :class="{ 'rotate-180': aiPanelOpen }">▼</span>
                    </button>
                    <Transition
                        enter-active-class="transition duration-200 ease-out"
                        enter-from-class="opacity-0 -translate-y-2"
                        enter-to-class="opacity-100 translate-y-0"
                        leave-active-class="transition duration-150 ease-in"
                        leave-from-class="opacity-100 translate-y-0"
                        leave-to-class="opacity-0 -translate-y-2"
                    >
                        <div v-if="aiPanelOpen" class="border-t border-app-border/50 bg-app-panel/30 px-5 py-4">
                            <p class="mb-3 text-sm text-app-muted">{{ t('show.ai_query_hint') }}</p>
                            <div class="flex gap-2">
                                <input
                                    v-model="aiPrompt"
                                    type="text"
                                    class="db-input flex-1"
                                    :placeholder="t('show.ai_query_placeholder')"
                                    :disabled="aiLoading"
                                    @keydown.enter="generateAiQuery"
                                />
                                <PrimaryButton :disabled="aiLoading || !aiPrompt?.trim()" @click="generateAiQuery">
                                    {{ aiLoading ? t('show.ai_generating') : t('show.ai_generate') }}
                                </PrimaryButton>
                            </div>
                            <p v-if="aiError" class="mt-2 text-sm text-red-400">{{ aiError }}</p>
                        </div>
                    </Transition>
                </div>

                <!-- Query builder (SQL only) -->
                <div v-if="connection?.driver !== 'mongodb'" class="shrink-0 rounded-2xl border border-app-border/50 bg-app-card overflow-hidden">
                    <button
                        type="button"
                        class="flex w-full items-center justify-between px-5 py-3 text-left transition-all duration-200 hover:bg-app-panel/50"
                        @click="qbPanelOpen = !qbPanelOpen"
                    >
                        <span class="flex items-center gap-2 text-sm font-semibold text-app-text">
                            <span class="flex h-8 w-8 items-center justify-center rounded-lg bg-cyan-500/20 text-cyan-400">◷</span>
                            {{ t('show.query_builder') }}
                        </span>
                        <span class="inline-block text-app-muted transition-transform duration-200" :class="{ 'rotate-180': qbPanelOpen }">▼</span>
                    </button>
                    <Transition
                        enter-active-class="transition duration-200 ease-out"
                        enter-from-class="opacity-0 -translate-y-2"
                        enter-to-class="opacity-100 translate-y-0"
                        leave-active-class="transition duration-150 ease-in"
                        leave-from-class="opacity-100 translate-y-0"
                        leave-to-class="opacity-0 -translate-y-2"
                    >
                        <div v-if="qbPanelOpen" class="border-t border-app-border/50 bg-app-panel/30 px-5 py-4 space-y-4">
                            <div class="grid gap-4 sm:grid-cols-2">
                                <div>
                                    <label class="mb-1 block text-xs font-medium text-app-muted">{{ t('show.qb_table') }}</label>
                                    <select v-model="qbTable" class="db-input w-full">
                                        <option value="">{{ t('show.qb_select_table') }}</option>
                                        <option v-for="t in qbTableList" :key="t" :value="t">{{ t }}</option>
                                    </select>
                                </div>
                                <div>
                                    <label class="mb-1 block text-xs font-medium text-app-muted">{{ t('show.qb_limit') }}</label>
                                    <input v-model.number="qbLimit" type="number" min="1" max="10000" class="db-input w-full" />
                                </div>
                            </div>
                            <div v-if="qbTable">
                                <div class="mb-1 flex items-center justify-between">
                                    <label class="text-xs font-medium text-app-muted">{{ t('show.qb_joins') }}</label>
                                    <button type="button" class="db-btn-ghost text-xs text-cyan-400" @click="addQbJoin">+ {{ t('show.qb_add_join') }}</button>
                                </div>
                                <div v-for="(join, ji) in qbJoins" :key="ji" class="mb-2 flex flex-wrap items-center gap-2 rounded-lg border border-app-border/50 bg-app-panel/30 p-2">
                                    <select v-model="join.type" class="db-input w-24 text-sm">
                                        <option value="INNER">INNER</option>
                                        <option value="LEFT">LEFT</option>
                                        <option value="RIGHT">RIGHT</option>
                                    </select>
                                    <span class="text-app-muted">JOIN</span>
                                    <select v-model="join.table" class="db-input flex-1 min-w-24 text-sm">
                                        <option value="">{{ t('show.qb_select_table') }}</option>
                                        <option v-for="t in qbJoinTableOptions" :key="t" :value="t">{{ t }}</option>
                                    </select>
                                    <span class="text-app-muted">ON</span>
                                    <select v-model="join.onLeft" class="db-input w-40 text-sm">
                                        <option value=""></option>
                                        <option v-for="c in qbLeftColumnsForJoin(ji)" :key="c" :value="c">{{ c }}</option>
                                    </select>
                                    <span class="text-app-muted">=</span>
                                    <select v-model="join.onRight" class="db-input w-40 text-sm">
                                        <option value=""></option>
                                        <option v-for="c in qbRightColumnsForJoin(ji)" :key="c" :value="c">{{ c }}</option>
                                    </select>
                                    <button type="button" class="db-btn-ghost shrink-0 px-2 text-red-400 hover:bg-red-400/10" @click="removeQbJoin(ji)">×</button>
                                </div>
                            </div>
                            <div v-if="qbTable">
                                <label class="mb-1 block text-xs font-medium text-app-muted">{{ t('show.qb_columns') }}</label>
                                <div class="max-h-32 overflow-y-auto rounded-lg border border-app-border bg-app-panel/50 p-2 flex flex-wrap gap-2">
                                    <label v-for="col in qbColumnList" :key="col" class="inline-flex cursor-pointer items-center gap-1.5 rounded px-2 py-1 text-xs text-app-text hover:bg-app-card">
                                        <input type="checkbox" :value="col" v-model="qbColumns" />
                                        {{ col }}
                                    </label>
                                </div>
                            </div>
                            <div>
                                <div class="mb-1 flex items-center justify-between">
                                    <label class="text-xs font-medium text-app-muted">{{ t('show.qb_where') }}</label>
                                    <button type="button" class="db-btn-ghost text-xs text-cyan-400" @click="addQbCondition">+ {{ t('show.qb_add_condition') }}</button>
                                </div>
                                <div v-for="(cond, i) in qbConditions" :key="i" class="mb-2 flex flex-wrap items-center gap-2">
                                    <select v-model="cond.column" class="db-input w-32 text-sm">
                                        <option value=""></option>
                                        <option v-for="c in qbColumnList" :key="c" :value="c">{{ c }}</option>
                                    </select>
                                    <select v-model="cond.operator" class="db-input w-28 text-sm">
                                        <option value="=">=</option>
                                        <option value="!=">!=</option>
                                        <option value="<">&lt;</option>
                                        <option value=">">&gt;</option>
                                        <option value="<=">&lt;=</option>
                                        <option value=">=">&gt;=</option>
                                        <option value="LIKE">LIKE</option>
                                        <option value="IN">IN</option>
                                        <option value="IS NULL">IS NULL</option>
                                        <option value="IS NOT NULL">IS NOT NULL</option>
                                    </select>
                                    <input
                                        v-if="cond.operator !== 'IS NULL' && cond.operator !== 'IS NOT NULL'"
                                        v-model="cond.value"
                                        type="text"
                                        class="db-input flex-1 min-w-24 text-sm"
                                        :placeholder="cond.operator === 'IN' ? 'a, b, c' : t('show.qb_value')"
                                    />
                                    <button type="button" class="db-btn-ghost shrink-0 px-2 text-red-400 hover:bg-red-400/10" @click="removeQbCondition(i)">×</button>
                                </div>
                            </div>
                            <div class="grid gap-4 sm:grid-cols-2">
                                <div>
                                    <label class="mb-1 block text-xs font-medium text-app-muted">{{ t('show.qb_order_by') }}</label>
                                    <select v-model="qbOrderBy" class="db-input w-full">
                                        <option value=""></option>
                                        <option v-for="c in qbColumnList" :key="c" :value="c">{{ c }}</option>
                                    </select>
                                </div>
                                <div>
                                    <label class="mb-1 block text-xs font-medium text-app-muted">{{ t('show.qb_order_dir') }}</label>
                                    <select v-model="qbOrderDir" class="db-input w-full">
                                        <option value="ASC">ASC</option>
                                        <option value="DESC">DESC</option>
                                    </select>
                                </div>
                            </div>
                            <div class="flex gap-2">
                                <PrimaryButton :disabled="!qbTable" @click="qbInsertSql">{{ t('show.qb_insert_sql') }}</PrimaryButton>
                                <PrimaryButton :disabled="!qbTable || queryLoading" @click="qbRun">{{ queryLoading ? t('show.running') : t('show.qb_run') }}</PrimaryButton>
                            </div>
                        </div>
                    </Transition>
                </div>

                <div class="fui-card flex shrink-0 flex-col overflow-hidden rounded-2xl">
                    <div class="flex items-center justify-between border-b border-app-border/50 bg-app-panel/50 px-5 py-3">
                        <span class="text-sm font-semibold text-app-text">{{ connection.driver === 'mongodb' ? t('show.query_mongo') : 'SQL' }} <span class="font-normal text-app-muted">{{ t('show.ctrl_enter_hint') }}</span></span>
                        <div class="flex gap-2">
                            <PrimaryButton :disabled="queryLoading" @click="runQuery()">
                                {{ queryLoading ? t('show.running') : t('show.run') }}
                            </PrimaryButton>
                            <button v-if="!isLocal" type="button" class="db-btn-ghost" @click="openSaveQuery">{{ t('show.save_query') }}</button>
                        </div>
                    </div>
                    <textarea
                        v-model="querySql"
                        class="db-query-editor"
                        :placeholder="queryPlaceholder"
                        spellcheck="false"
                        @keydown="onQueryKeydown"
                    />
                    <p v-if="queryError" class="border-t border-red-500/40 bg-red-500/10 px-5 py-3 text-sm font-medium text-red-400">{{ queryError }}</p>
                </div>

                <div class="fui-card min-h-0 flex-1 overflow-auto rounded-2xl">
                    <div class="sticky top-0 z-10 flex items-center justify-between border-b border-app-border/50 bg-app-card/98 px-5 py-3 backdrop-blur-xl">
                        <span class="font-semibold text-app-text">
                            {{ t('show.results') }}
                            <span v-if="resultsAreEditable" class="ml-2 text-xs font-normal text-app-muted">· {{ t('show.double_click_edit') }}</span>
                        </span>
                        <a
                            v-if="selectedTable && !isLocal"
                            :href="route('connections.table.export', { connection: connectionId, table: selectedTable })"
                            class="text-sm font-medium text-cyan-400 transition-all duration-150 hover:underline"
                        >
                            {{ t('show.export_csv', { table: selectedTable }) }}
                        </a>
                        <button
                            v-else-if="selectedTable && isLocal"
                            type="button"
                            class="text-sm font-medium text-cyan-400 transition-all duration-150 hover:underline"
                            @click="exportTable(selectedTable)"
                        >
                            {{ t('show.export_csv', { table: selectedTable }) }}
                        </button>
                    </div>
                    <div class="overflow-auto p-2">
                        <table v-if="queryResult.data.length > 0 || tableData.data.length > 0" class="db-table min-w-full text-left">
                            <thead>
                                <tr>
                                    <th v-if="resultsAreEditable" class="db-table-th w-20"></th>
                                    <th
                                        v-for="col in (queryResult.columns.length ? queryResult.columns : tableData.columns)"
                                        :key="col"
                                        class="db-table-th"
                                    >
                                        {{ col }}
                                    </th>
                                </tr>
                            </thead>
                            <tbody>
                                <tr
                                    v-for="(row, i) in (queryResult.data.length ? queryResult.data : tableData.data)"
                                    :key="i"
                                    class="transition-colors duration-150"
                                >
                                    <td v-if="resultsAreEditable" class="db-table-td">
                                        <button type="button" class="text-xs font-medium text-red-400 transition-all duration-150 hover:underline" @click="deleteRow(row)">{{ t('connections.delete') }}</button>
                                    </td>
                                    <td
                                        v-for="col in (queryResult.columns.length ? queryResult.columns : tableData.columns)"
                                        :key="col"
                                        class="db-table-td max-w-xs truncate"
                                        :class="{ 'cursor-pointer': resultsAreEditable }"
                                        :title="resultsAreEditable ? t('show.double_click_edit') : String(row[col])"
                                        @dblclick="resultsAreEditable && startEdit(i, col)"
                                    >
                                        <template v-if="resultsAreEditable && editingCell && editingCell.rowIndex === i && editingCell.col === col">
                                            <input
                                                v-model="editValue"
                                                class="db-input w-full px-2 py-1.5 text-sm"
                                                @blur="saveEdit"
                                                @keydown.enter="saveEdit"
                                                @keydown.esc="cancelEdit"
                                            />
                                        </template>
                                        <button
                                            v-else-if="(resultsAreEditable ? getFkForColumn(col) : getFkForColumnInQuery(col)) && row[col] != null && row[col] !== ''"
                                            type="button"
                                            :class="['rounded px-1.5 py-0.5 text-xs font-medium text-cyan-400 hover:underline hover:bg-cyan-400/10', 'db-type-' + inferCellType(row[col])]"
                                            :title="t('show.view_referenced_row', { table: (resultsAreEditable ? getFkForColumn(col) : getFkForColumnInQuery(col))?.referenced_table })"
                                            @click.stop="viewRefRowFromFk(resultsAreEditable ? getFkForColumn(col) : getFkForColumnInQuery(col), row[col])"
                                        >
                                            {{ String(row[col]) }}
                                        </button>
                                        <span v-else :class="['rounded px-1.5 py-0.5 text-xs font-medium', 'db-type-' + inferCellType(row[col])]">{{ row[col] != null ? String(row[col]) : t('common.null') }}</span>
                                    </td>
                                </tr>
                            </tbody>
                        </table>
                        <p v-else-if="queryLoading || tableLoading" class="p-8 text-center text-app-muted">{{ t('common.loading') }}</p>
                        <p v-else-if="queryResult.affected > 0" class="p-6 text-center text-app-muted">{{ t('show.rows_affected', { count: queryResult.affected }) }}</p>
                        <p v-else class="p-12 text-center text-app-muted">{{ t('show.run_above') }}</p>
                    </div>
                </div>
            </template>

            <!-- Data tab: editable grid -->
            <template v-if="activeTab === 'data'">
                <div v-if="!selectedTable" class="fui-card flex flex-1 items-center justify-center rounded-2xl p-8 text-app-muted">
                    {{ t('show.select_table') }}
                </div>
                <div v-else class="fui-card flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl">
                    <div class="flex items-center justify-between border-b border-app-border px-4 py-2.5">
                        <div class="flex items-center gap-2">
                            <span class="text-sm font-medium text-app-muted">{{ t('show.table') }}: {{ selectedTable }}</span>
                            <span v-if="!primaryKey.length" class="rounded bg-red-400/20 px-2 py-0.5 text-xs text-red-400">{{ t('show.view_only') }}</span>
                        </div>
                        <div class="flex flex-wrap items-center gap-2">
                            <a v-if="!isLocal" :href="route('connections.table.export', { connection: connectionId, table: selectedTable })" class="db-btn-ghost inline-flex items-center gap-1.5 py-2 text-sm">
                                <svg class="h-4 w-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>
                                {{ t('show.export_csv_short') }}
                            </a>
                            <button v-else type="button" class="db-btn-ghost inline-flex items-center gap-1.5 py-2 text-sm" @click="exportTable(selectedTable)">
                                <svg class="h-4 w-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>
                                {{ t('show.export_csv_short') }}
                            </button>
                            <button type="button" class="db-btn-ghost inline-flex items-center gap-1.5 py-2 text-sm" @click="downloadBackup(selectedTable)">
                                <svg class="h-4 w-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" /></svg>
                                {{ t('show.backup_table') }}
                            </button>
                            <PrimaryButton @click="openAddRow">{{ t('show.add_row') }}</PrimaryButton>
                            <button type="button" class="db-btn-ghost text-red-400 hover:bg-red-400/10" @click="openTruncateModal">{{ t('show.truncate_table') }}</button>
                            <button type="button" class="db-btn-ghost" @click="loadTable(selectedTable)">{{ t('show.refresh') }}</button>
                        </div>
                    </div>
                    <p v-if="tableError" class="border-b border-red-400/30 bg-red-400/10 px-4 py-2 text-sm text-red-400">{{ tableError }}</p>
                    <div class="min-h-0 flex-1 overflow-auto p-2">
                        <table class="min-w-full text-left">
                            <thead>
                                <tr>
                                    <th class="db-table-th w-20"></th>
                                    <th v-for="col in tableData.columns" :key="col" class="db-table-th">{{ col }}</th>
                                </tr>
                            </thead>
                            <tbody>
                                <tr v-for="(row, ri) in tableData.data" :key="ri" class="transition-colors duration-150">
                                    <td class="db-table-td">
                                        <button type="button" class="text-xs font-medium text-red-400 transition hover:underline" @click="deleteRow(row)">{{ t('connections.delete') }}</button>
                                    </td>
                                    <td
                                        v-for="col in tableData.columns"
                                        :key="col"
                                        class="db-table-td max-w-xs"
                                        @dblclick="startEdit(ri, col)"
                                    >
                                        <input
                                            v-if="editingCell && editingCell.rowIndex === ri && editingCell.col === col"
                                            v-model="editValue"
                                            class="db-input w-full px-2 py-1.5 text-sm"
                                            @blur="saveEdit"
                                            @keydown.enter="saveEdit"
                                            @keydown.esc="cancelEdit"
                                        />
                                        <button
                                            v-else-if="getFkForColumn(col) && row[col] != null && row[col] !== ''"
                                            type="button"
                                            :class="['rounded px-1.5 py-0.5 text-xs font-medium text-cyan-400 hover:underline hover:bg-cyan-400/10', 'db-type-' + inferCellType(row[col])]"
                                            :title="t('show.view_referenced_row', { table: getFkForColumn(col)?.referenced_table })"
                                            @click.stop="viewRefRowFromFk(getFkForColumn(col), row[col])"
                                        >
                                            {{ String(row[col]) }}
                                        </button>
                                        <span v-else :class="['rounded px-1.5 py-0.5 text-xs font-medium', 'db-type-' + inferCellType(row[col])]">{{ row[col] != null ? String(row[col]) : t('common.null') }}</span>
                                    </td>
                                </tr>
                            </tbody>
                        </table>
                        <p v-if="tableLoading" class="p-4 text-app-muted">{{ t('common.loading') }}</p>
                        <p v-else-if="!tableData.data.length" class="p-4 text-app-muted">{{ t('common.no_rows') }}</p>
                    </div>
                </div>
            </template>

            <!-- Structure tab -->
            <template v-if="activeTab === 'structure'">
                <div v-if="!selectedTable" class="fui-card flex flex-1 flex-col items-center justify-center rounded-2xl p-12 text-center">
                    <p class="text-app-muted">{{ t('show.select_table_structure') }}</p>
                </div>
                <div v-else-if="currentStructure" class="flex min-h-0 flex-1 flex-col gap-4 overflow-auto">
                    <!-- Table editor: drop, truncate, edit collation/name -->
                    <div class="fui-card rounded-2xl border border-app-border p-5">
                        <h3 class="mb-4 text-sm font-bold uppercase tracking-wider text-app-muted">{{ t('show.table_editor') }}</h3>
                        <div v-if="tableOptionsLoading" class="py-4 text-center text-sm text-app-muted">{{ t('common.loading') }}</div>
                        <template v-else>
                            <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                                <div>
                                    <label class="mb-1 block text-xs font-medium text-app-muted">{{ t('show.table_name') }}</label>
                                    <input v-model="alterTableForm.name" type="text" class="db-input w-full" :placeholder="selectedTable" />
                                </div>
                                <div v-if="collations.length">
                                    <label class="mb-1 block text-xs font-medium text-app-muted">{{ t('show.collation') }}</label>
                                    <select v-model="alterTableForm.collation" class="db-input w-full">
                                        <option value="">{{ t('show.default_collation') }}</option>
                                        <option v-for="col in collations" :key="col" :value="col">{{ col }}</option>
                                    </select>
                                </div>
                                <div v-if="(connection?.driver === 'mysql' || connection?.driver === 'mariadb') && tableOptions">
                                    <label class="mb-1 block text-xs font-medium text-app-muted">{{ t('show.engine') }}</label>
                                    <select v-model="alterTableForm.engine" class="db-input w-full">
                                        <option value="InnoDB">InnoDB</option>
                                        <option value="MyISAM">MyISAM</option>
                                        <option value="MEMORY">MEMORY</option>
                                        <option value="CSV">CSV</option>
                                    </select>
                                </div>
                                <div v-if="(connection?.driver === 'mysql' || connection?.driver === 'mariadb') && tableOptions">
                                    <label class="mb-1 block text-xs font-medium text-app-muted">{{ t('show.comment') }}</label>
                                    <input v-model="alterTableForm.comment" type="text" class="db-input w-full" :placeholder="t('show.table_comment_placeholder')" />
                                </div>
                            </div>
                            <p v-if="alterTableError" class="mt-3 rounded-lg bg-red-400/10 px-3 py-2 text-sm text-red-400">{{ alterTableError }}</p>
                            <div class="mt-4 flex flex-wrap items-center gap-2">
                                <PrimaryButton :disabled="alterTableLoading" @click="saveTableOptions">{{ alterTableLoading ? t('common.loading') : t('show.save_table_options') }}</PrimaryButton>
                                <button type="button" class="db-btn-ghost" @click="openTruncateModal">{{ t('show.truncate_table') }}</button>
                                <button type="button" class="db-btn-ghost text-red-400 hover:bg-red-400/10" @click="openDropTableModal">{{ t('show.drop_table') }}</button>
                            </div>
                        </template>
                    </div>

                    <div class="fui-card overflow-hidden rounded-2xl">
                    <div class="border-b border-app-border bg-gradient-to-r from-cyan-500/15 to-transparent px-6 py-4 font-bold text-cyan-400">{{ selectedTable }}</div>
                    <div class="p-6">
                        <h4 class="mb-1.5 text-xs font-semibold uppercase tracking-wider text-app-muted">{{ t('show.primary_key') }}</h4>
                        <p class="text-sm text-app-muted">{{ currentStructure.primary_key?.length ? currentStructure.primary_key.join(', ') : '—' }}</p>
                        <h4 class="mt-6 mb-1.5 text-xs font-semibold uppercase tracking-wider text-app-muted">{{ t('show.foreign_keys') }}</h4>
                        <ul v-if="currentStructure.foreign_keys?.length" class="space-y-1.5 text-sm text-app-muted">
                            <li v-for="(fk, i) in currentStructure.foreign_keys" :key="i" class="rounded-lg bg-app-panel/60 px-3 py-2 font-mono">{{ fk.column }} → {{ fk.referenced_table }}.{{ fk.referenced_column }}</li>
                        </ul>
                        <p v-else class="text-sm text-app-muted">—</p>
                        <h4 class="mt-6 mb-2 text-xs font-semibold uppercase tracking-wider text-app-muted">{{ t('show.columns') }}</h4>
                        <div class="flex flex-wrap items-center justify-between gap-2">
                            <p v-if="columnsLoading" class="text-sm text-app-muted">{{ t('common.loading') }}</p>
                            <button v-else type="button" class="db-btn-ghost inline-flex items-center gap-1.5 text-sm text-cyan-400" @click="openAddColumnModal">
                                <span aria-hidden="true">+</span> {{ t('show.add_column') }}
                            </button>
                        </div>
                        <table class="mt-2 min-w-full">
                            <thead>
                                <tr>
                                    <th class="db-table-th">{{ t('common.name') }}</th>
                                    <th class="db-table-th">{{ t('common.type') }}</th>
                                    <th class="db-table-th">{{ t('show.null_column') }}</th>
                                    <th class="db-table-th">{{ t('show.key_column') }}</th>
                                    <th v-if="collations.length" class="db-table-th">{{ t('show.collation') }}</th>
                                    <th class="db-table-th w-28">{{ t('show.column_actions') }}</th>
                                </tr>
                            </thead>
                            <tbody>
                                <tr v-for="(c, i) in (columnsDetailed.length ? columnsDetailed : currentStructure.columns)" :key="c.name" class="transition-colors" :class="i % 2 === 0 ? 'bg-app-card/30' : ''">
                                    <td class="db-table-td font-medium text-app-text">{{ c.name }}</td>
                                    <td class="db-table-td font-mono text-sm">{{ c.type }}</td>
                                    <td class="db-table-td">{{ c.null ? 'YES' : 'NO' }}</td>
                                    <td class="db-table-td">{{ c.key || '—' }}</td>
                                    <td v-if="collations.length" class="db-table-td text-xs text-app-muted">{{ c.collation || '—' }}</td>
                                    <td class="db-table-td">
                                        <template v-if="connection?.driver !== 'mongodb'">
                                            <button type="button" class="text-xs text-cyan-400 hover:underline" @click="openEditColumnModal(c)">{{ t('connections.edit') }}</button>
                                            <span class="mx-1 text-app-muted">·</span>
                                            <button type="button" class="text-xs text-red-400 hover:underline" @click="openDropColumnModal(c.name)">{{ t('connections.delete') }}</button>
                                        </template>
                                        <span v-else class="text-app-muted">—</span>
                                    </td>
                                </tr>
                            </tbody>
                        </table>
                    </div>
                    </div>
                </div>
            </template>

            <!-- ER Diagram tab -->
            <template v-if="activeTab === 'er'">
                <div class="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
                    <ErDiagram :tables="schemaWithRels.tables" :relationships="schemaWithRels.relationships" />
                </div>
            </template>

            <!-- Settings tab: database options + users -->
            <template v-if="activeTab === 'settings'">
                <div class="space-y-6">
                    <!-- Database settings (collation/charset) -->
                    <div v-if="dbSettingsSupported" class="rounded-2xl border border-app-border bg-app-card overflow-hidden">
                        <div class="border-b border-app-border/50 bg-app-panel/50 px-5 py-3">
                            <h3 class="font-semibold text-app-text">{{ t('show.database_settings') }}</h3>
                        </div>
                        <div class="p-5 space-y-4">
                            <p v-if="dbOptionsLoading" class="text-app-muted">{{ t('common.loading') }}</p>
                            <p v-else-if="dbOptionsError" class="text-red-400 text-sm">{{ dbOptionsError }}</p>
                            <template v-else>
                                <div v-if="connection?.driver === 'mysql' || connection?.driver === 'mariadb'" class="grid gap-4 sm:grid-cols-2">
                                    <div>
                                        <label class="mb-1 block text-xs font-medium text-app-muted">{{ t('show.charset') }}</label>
                                        <select v-if="charsetsForDb.length" v-model="dbOptionsForm.charset" class="db-input w-full">
                                            <option value="">{{ t('show.default_collation') }}</option>
                                            <option v-for="cs in charsetsForDb" :key="cs" :value="cs">{{ cs }}</option>
                                        </select>
                                        <input v-else v-model="dbOptionsForm.charset" type="text" class="db-input w-full bg-app-panel/50" readonly />
                                    </div>
                                    <div>
                                        <label class="mb-1 block text-xs font-medium text-app-muted">{{ t('show.collation') }}</label>
                                        <select v-model="dbOptionsForm.collation" class="db-input w-full">
                                            <option value="">{{ t('show.default_collation') }}</option>
                                            <option v-for="col in collationsForDb" :key="col" :value="col">{{ col }}</option>
                                        </select>
                                    </div>
                                </div>
                                <div v-else-if="connection?.driver === 'pgsql'" class="grid gap-4 sm:grid-cols-2">
                                    <div>
                                        <label class="mb-1 block text-xs font-medium text-app-muted">{{ t('show.encoding') }}</label>
                                        <input v-model="dbOptionsForm.encoding" type="text" class="db-input w-full bg-app-panel/50" readonly />
                                    </div>
                                    <div>
                                        <label class="mb-1 block text-xs font-medium text-app-muted">{{ t('show.collation') }}</label>
                                        <input v-model="dbOptionsForm.collation" type="text" class="db-input w-full" />
                                    </div>
                                </div>
                                <div v-else-if="connection?.driver === 'sqlsrv'">
                                    <div>
                                        <label class="mb-1 block text-xs font-medium text-app-muted">{{ t('show.collation') }}</label>
                                        <input v-model="dbOptionsForm.collation" type="text" class="db-input w-full" />
                                    </div>
                                </div>
                                <div v-if="dbSettingsSupported" class="flex gap-2">
                                    <PrimaryButton :disabled="dbOptionsSaving" @click="saveDatabaseOptions">
                                        {{ dbOptionsSaving ? t('common.loading') : t('show.save_database_options') }}
                                    </PrimaryButton>
                                    <p v-if="dbOptionsSaveError" class="text-sm text-red-400">{{ dbOptionsSaveError }}</p>
                                </div>
                            </template>
                        </div>
                    </div>

                    <!-- Users (MySQL/MariaDB only) -->
                    <div v-if="connection?.driver === 'mysql' || connection?.driver === 'mariadb'" class="rounded-2xl border border-app-border bg-app-card overflow-hidden">
                        <div class="flex items-center justify-between border-b border-app-border/50 bg-app-panel/50 px-5 py-3">
                            <h3 class="font-semibold text-app-text">{{ t('show.database_users') }}</h3>
                            <button type="button" class="db-btn-ghost text-sm text-cyan-400" @click="openAddUserModal">{{ t('show.add_user') }}</button>
                        </div>
                        <div class="p-5">
                            <p v-if="dbUsersLoading" class="text-app-muted">{{ t('common.loading') }}</p>
                            <p v-else-if="dbUsersError" class="text-sm text-red-400">{{ dbUsersError }}</p>
                            <div v-else-if="dbUsers.length === 0" class="rounded-lg bg-app-panel/50 px-4 py-6 text-center text-app-muted">
                                {{ t('show.no_users_on_db') }}
                            </div>
                            <ul v-else class="space-y-2">
                                <li v-for="u in dbUsers" :key="u.user + '@' + u.host" class="flex items-center justify-between rounded-lg border border-app-border/50 bg-app-panel/30 px-4 py-2">
                                    <span class="font-mono text-sm text-app-text">{{ u.user }}@{{ u.host }}</span>
                                    <button type="button" class="db-btn-ghost text-xs text-red-400 hover:bg-red-400/10" @click="confirmDropUser(u)">{{ t('show.drop_user') }}</button>
                                </li>
                            </ul>
                        </div>
                    </div>

                    <p v-if="!dbSettingsSupported && connection?.driver !== 'mysql' && connection?.driver !== 'mariadb'" class="text-app-muted">
                        {{ t('show.settings_not_available') }}
                    </p>
                </div>
            </template>
            </div>
        </div>

        <!-- View referenced row modal (FK click) -->
        <div v-if="refRowModal.open" class="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4" @click.self="closeRefRowModal">
            <div class="w-full max-w-2xl max-h-[85vh] overflow-auto rounded-2xl border border-app-border bg-app-card p-6 shadow-glow-cyan-strong animate-slide-up">
                <div class="flex items-center justify-between border-b border-app-border pb-3">
                    <h3 class="text-lg font-bold text-cyan-400">{{ t('show.referenced_row_from', { table: refRowModal.table }) }}</h3>
                    <button type="button" class="text-app-muted hover:text-app-text" @click="closeRefRowModal">&times;</button>
                </div>
                <div v-if="refRowModal.loading" class="py-8 text-center text-app-muted">{{ t('common.loading') }}</div>
                <p v-else-if="refRowModal.error" class="mt-4 rounded-lg bg-red-400/10 px-4 py-2 text-sm text-red-400">{{ refRowModal.error }}</p>
                <div v-else-if="refRowModal.row" class="mt-4 space-y-2">
                    <div v-for="c in refRowModal.columns" :key="c" class="flex items-baseline gap-2 rounded-lg bg-app-panel/40 px-3 py-2">
                        <span class="min-w-[140px] text-xs font-medium text-app-muted">{{ c }}</span>
                        <span :class="['flex-1 break-all text-sm', 'db-type-' + inferCellType(refRowModal.row[c])]">{{ refRowModal.row[c] != null ? String(refRowModal.row[c]) : t('common.null') }}</span>
                    </div>
                </div>
            </div>
        </div>

        <!-- Add column modal -->
        <div v-if="addColumnOpen" class="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4" @click.self="closeAddColumnModal">
            <div class="w-full max-w-md rounded-2xl border border-app-border bg-app-card p-6 shadow-xl" @click.stop>
                <div class="flex items-center justify-between border-b border-app-border pb-4">
                    <h3 class="text-lg font-bold text-app-text">{{ t('show.add_column') }}</h3>
                    <button type="button" class="text-app-muted hover:text-app-text" @click="closeAddColumnModal">&times;</button>
                </div>
                <div class="mt-4 space-y-4">
                    <div>
                        <label class="mb-1 block text-xs font-medium text-app-muted">{{ t('common.name') }}</label>
                        <input v-model="addColumnForm.name" type="text" class="db-input w-full" required />
                    </div>
                    <div>
                        <label class="mb-1 block text-xs font-medium text-app-muted">{{ t('common.type') }}</label>
                        <select v-model="addColumnForm.type" class="db-input w-full">
                            <option v-for="dt in columnDataTypes" :key="dt" :value="dt">{{ dt }}</option>
                        </select>
                        <input v-if="!columnDataTypes.length" v-model="addColumnForm.type" type="text" class="db-input mt-1 w-full" :placeholder="t('common.type')" />
                    </div>
                    <div v-if="(connection?.driver === 'mysql' || connection?.driver === 'mariadb') && (addColumnForm.type === 'ENUM' || addColumnForm.type === 'SET')" class="space-y-2">
                        <label class="block text-xs font-medium text-app-muted">{{ t('show.enum_values') }}</label>
                        <div class="space-y-2 max-h-48 overflow-y-auto rounded-lg border border-app-border bg-app-panel/50 p-2">
                            <div v-for="(val, idx) in (addColumnForm.enumValues || [''])" :key="'add-' + idx" class="flex gap-2">
                                <input v-model="addColumnForm.enumValues[idx]" type="text" class="db-input flex-1 min-w-0" :placeholder="t('show.enum_value_placeholder')" />
                                <button type="button" class="db-btn-ghost shrink-0 px-2 text-red-400 hover:bg-red-400/10" :title="t('show.remove_value')" :disabled="(addColumnForm.enumValues || []).length <= 1" @click="removeEnumValue('add', idx)">×</button>
                            </div>
                        </div>
                        <button type="button" class="db-btn-ghost text-sm text-cyan-400" @click="addEnumValue('add')">+ {{ t('show.add_value') }}</button>
                    </div>
                    <label class="flex cursor-pointer items-center gap-2 text-sm text-app-text">
                        <input v-model="addColumnForm.null" type="checkbox" class="rounded border-app-border text-primary-600" />
                        {{ t('show.nullable') }}
                    </label>
                    <div>
                        <label class="mb-1 block text-xs font-medium text-app-muted">{{ t('show.default_value') }}</label>
                        <select v-if="isBooleanType(addColumnForm.type)" v-model="addColumnForm.default" class="db-input w-full">
                            <option value="">{{ t('show.default_none') }}</option>
                            <option value="1">{{ t('show.boolean_true') }}</option>
                            <option value="0">{{ t('show.boolean_false') }}</option>
                        </select>
                        <input v-else v-model="addColumnForm.default" type="text" class="db-input w-full" :placeholder="t('show.optional')" />
                    </div>
                    <div v-if="collations.length">
                        <label class="mb-1 block text-xs font-medium text-app-muted">{{ t('show.collation') }}</label>
                        <select v-model="addColumnForm.collation" class="db-input w-full">
                            <option value="">{{ t('show.default_collation') }}</option>
                            <option v-for="col in collations" :key="col" :value="col">{{ col }}</option>
                        </select>
                    </div>
                    <div v-if="connection?.driver === 'mysql' || connection?.driver === 'mariadb'">
                        <label class="mb-1 block text-xs font-medium text-app-muted">{{ t('show.comment') }}</label>
                        <input v-model="addColumnForm.comment" type="text" class="db-input w-full" />
                    </div>
                </div>
                <p v-if="addColumnError" class="mt-4 rounded-lg bg-red-400/10 px-4 py-2 text-sm text-red-400">{{ addColumnError }}</p>
                <div class="mt-6 flex justify-end gap-2">
                    <button type="button" class="db-btn-ghost" @click="closeAddColumnModal">{{ t('connections.cancel') }}</button>
                    <PrimaryButton :disabled="addColumnLoading || !addColumnForm.name?.trim()" @click="submitAddColumn">{{ addColumnLoading ? t('common.loading') : t('show.add_column') }}</PrimaryButton>
                </div>
            </div>
        </div>

        <!-- Edit column modal -->
        <div v-if="editColumnOpen" class="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4" @click.self="closeEditColumnModal">
            <div class="w-full max-w-md rounded-2xl border border-app-border bg-app-card p-6 shadow-xl" @click.stop>
                <div class="flex items-center justify-between border-b border-app-border pb-4">
                    <h3 class="text-lg font-bold text-app-text">{{ t('show.edit_column') }}</h3>
                    <button type="button" class="text-app-muted hover:text-app-text" @click="closeEditColumnModal">&times;</button>
                </div>
                <div class="mt-4 space-y-4">
                    <div>
                        <label class="mb-1 block text-xs font-medium text-app-muted">{{ t('common.name') }} ({{ t('show.rename') }})</label>
                        <input v-model="editColumnForm.name" type="text" class="db-input w-full" />
                    </div>
                    <div>
                        <label class="mb-1 block text-xs font-medium text-app-muted">{{ t('common.type') }}</label>
                        <select v-if="columnDataTypes.length" v-model="editColumnForm.type" class="db-input w-full">
                            <option v-for="dt in editColumnTypeOptions" :key="dt" :value="dt">{{ dt }}</option>
                        </select>
                        <input v-else v-model="editColumnForm.type" type="text" class="db-input w-full" />
                    </div>
                    <div v-if="(connection?.driver === 'mysql' || connection?.driver === 'mariadb') && (editColumnForm.type === 'ENUM' || editColumnForm.type === 'SET')" class="space-y-2">
                        <label class="block text-xs font-medium text-app-muted">{{ t('show.enum_values') }}</label>
                        <div class="space-y-2 max-h-48 overflow-y-auto rounded-lg border border-app-border bg-app-panel/50 p-2">
                            <div v-for="(val, idx) in (editColumnForm.enumValues || [''])" :key="'edit-' + idx" class="flex gap-2">
                                <input v-model="editColumnForm.enumValues[idx]" type="text" class="db-input flex-1 min-w-0" :placeholder="t('show.enum_value_placeholder')" />
                                <button type="button" class="db-btn-ghost shrink-0 px-2 text-red-400 hover:bg-red-400/10" :title="t('show.remove_value')" :disabled="(editColumnForm.enumValues || []).length <= 1" @click="removeEnumValue('edit', idx)">×</button>
                            </div>
                        </div>
                        <button type="button" class="db-btn-ghost text-sm text-cyan-400" @click="addEnumValue('edit')">+ {{ t('show.add_value') }}</button>
                    </div>
                    <label class="flex cursor-pointer items-center gap-2 text-sm text-app-text">
                        <input v-model="editColumnForm.null" type="checkbox" class="rounded border-app-border text-primary-600" />
                        {{ t('show.nullable') }}
                    </label>
                    <div>
                        <label class="mb-1 block text-xs font-medium text-app-muted">{{ t('show.default_value') }}</label>
                        <select v-if="isBooleanType(editColumnForm.type)" v-model="editColumnForm.default" class="db-input w-full">
                            <option value="">{{ t('show.default_none') }}</option>
                            <option value="1">{{ t('show.boolean_true') }}</option>
                            <option value="0">{{ t('show.boolean_false') }}</option>
                        </select>
                        <input v-else v-model="editColumnForm.default" type="text" class="db-input w-full" />
                    </div>
                    <div v-if="collations.length">
                        <label class="mb-1 block text-xs font-medium text-app-muted">{{ t('show.collation') }}</label>
                        <select v-model="editColumnForm.collation" class="db-input w-full">
                            <option value="">{{ t('show.default_collation') }}</option>
                            <option v-for="col in collations" :key="col" :value="col">{{ col }}</option>
                        </select>
                    </div>
                    <div v-if="connection?.driver === 'mysql' || connection?.driver === 'mariadb'">
                        <label class="mb-1 block text-xs font-medium text-app-muted">{{ t('show.comment') }}</label>
                        <input v-model="editColumnForm.comment" type="text" class="db-input w-full" />
                    </div>
                </div>
                <p v-if="editColumnError" class="mt-4 rounded-lg bg-red-400/10 px-4 py-2 text-sm text-red-400">{{ editColumnError }}</p>
                <div class="mt-6 flex justify-end gap-2">
                    <button type="button" class="db-btn-ghost" @click="closeEditColumnModal">{{ t('connections.cancel') }}</button>
                    <PrimaryButton :disabled="editColumnLoading" @click="submitEditColumn">{{ editColumnLoading ? t('common.loading') : t('show.save_table_options') }}</PrimaryButton>
                </div>
            </div>
        </div>

        <!-- Drop column modal -->
        <div v-if="dropColumnOpen" class="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4" @click.self="closeDropColumnModal">
            <div class="w-full max-w-md rounded-2xl border border-app-border bg-app-card p-6 shadow-xl" @click.stop>
                <div class="flex items-center justify-between border-b border-app-border pb-4">
                    <h3 class="text-lg font-bold text-app-text">{{ t('show.drop_column') }}</h3>
                    <button type="button" class="text-app-muted hover:text-app-text" @click="closeDropColumnModal">&times;</button>
                </div>
                <p class="mt-4 text-sm text-app-muted">{{ t('show.drop_column_confirm', { column: dropColumnTarget }) }}</p>
                <p v-if="dropColumnError" class="mt-4 rounded-lg bg-red-400/10 px-4 py-2 text-sm text-red-400">{{ dropColumnError }}</p>
                <div class="mt-6 flex justify-end gap-2">
                    <button type="button" class="db-btn-ghost" :disabled="dropColumnLoading" @click="closeDropColumnModal">{{ t('connections.cancel') }}</button>
                    <PrimaryButton :disabled="dropColumnLoading" class="bg-red-600 hover:bg-red-700" @click="confirmDropColumn">{{ dropColumnLoading ? t('common.loading') : t('show.drop_column_confirm_btn') }}</PrimaryButton>
                </div>
            </div>
        </div>

        <!-- Add database user modal -->
        <div v-if="addUserModalOpen" class="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4" @click.self="closeAddUserModal">
            <div class="w-full max-w-md rounded-2xl border border-app-border bg-app-card p-6 shadow-xl max-h-[90vh] overflow-auto" @click.stop>
                <div class="flex items-center justify-between border-b border-app-border pb-4">
                    <h3 class="text-lg font-bold text-app-text">{{ t('show.add_user') }}</h3>
                    <button type="button" class="text-app-muted hover:text-app-text" @click="closeAddUserModal">&times;</button>
                </div>
                <div class="mt-4 space-y-4">
                    <div>
                        <label class="mb-1 block text-xs font-medium text-app-muted">{{ t('show.user_username') }}</label>
                        <input v-model="addUserForm.username" type="text" class="db-input w-full" />
                    </div>
                    <div>
                        <label class="mb-1 block text-xs font-medium text-app-muted">{{ t('show.user_host') }}</label>
                        <input v-model="addUserForm.host" type="text" class="db-input w-full" placeholder="%" />
                    </div>
                    <div>
                        <label class="mb-1 block text-xs font-medium text-app-muted">{{ t('show.user_password') }}</label>
                        <input v-model="addUserForm.password" type="password" class="db-input w-full" />
                    </div>
                    <div>
                        <label class="mb-1 block text-xs font-medium text-app-muted">{{ t('show.privileges') }}</label>
                        <div class="max-h-40 overflow-y-auto rounded-lg border border-app-border bg-app-panel/50 p-2 flex flex-wrap gap-2">
                            <label v-for="priv in grantablePrivileges" :key="priv" class="inline-flex cursor-pointer items-center gap-1.5 rounded px-2 py-1 text-xs text-app-text hover:bg-app-card">
                                <input type="checkbox" :checked="(addUserForm.privileges || []).includes(priv)" @change="togglePrivilege(priv)" />
                                {{ priv }}
                            </label>
                        </div>
                    </div>
                </div>
                <p v-if="addUserError" class="mt-4 rounded-lg bg-red-400/10 px-4 py-2 text-sm text-red-400">{{ addUserError }}</p>
                <div class="mt-6 flex justify-end gap-2">
                    <button type="button" class="db-btn-ghost" @click="closeAddUserModal">{{ t('connections.cancel') }}</button>
                    <PrimaryButton :disabled="addUserLoading || !addUserForm.username?.trim() || !addUserForm.password" @click="submitAddUser">{{ addUserLoading ? t('common.loading') : t('show.create_user') }}</PrimaryButton>
                </div>
            </div>
        </div>

        <!-- Drop database user modal -->
        <div v-if="dropUserModalOpen" class="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4" @click.self="closeDropUserModal">
            <div class="w-full max-w-md rounded-2xl border border-app-border bg-app-card p-6 shadow-xl" @click.stop>
                <div class="flex items-center justify-between border-b border-app-border pb-4">
                    <h3 class="text-lg font-bold text-app-text">{{ t('show.drop_user') }}</h3>
                    <button type="button" class="text-app-muted hover:text-app-text" @click="closeDropUserModal">&times;</button>
                </div>
                <p class="mt-4 text-sm text-app-muted">{{ t('show.drop_user_confirm', { user: dropUserTarget?.user, host: dropUserTarget?.host }) }}</p>
                <p v-if="dropUserError" class="mt-4 rounded-lg bg-red-400/10 px-4 py-2 text-sm text-red-400">{{ dropUserError }}</p>
                <div class="mt-6 flex justify-end gap-2">
                    <button type="button" class="db-btn-ghost" :disabled="dropUserLoading" @click="closeDropUserModal">{{ t('connections.cancel') }}</button>
                    <PrimaryButton :disabled="dropUserLoading" class="bg-red-600 hover:bg-red-700" @click="confirmDropUserSubmit">{{ dropUserLoading ? t('common.loading') : t('show.drop_user_confirm_btn') }}</PrimaryButton>
                </div>
            </div>
        </div>

        <!-- Drop table modal -->
        <div v-if="dropTableModalOpen" class="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4" @click.self="closeDropTableModal">
            <div class="w-full max-w-md rounded-2xl border border-app-border bg-app-card p-6 shadow-xl" @click.stop>
                <div class="flex items-center justify-between border-b border-app-border pb-4">
                    <h3 class="text-lg font-bold text-app-text">{{ t('show.drop_table') }}</h3>
                    <button type="button" class="text-app-muted hover:text-app-text" @click="closeDropTableModal">&times;</button>
                </div>
                <p class="mt-4 text-sm text-app-muted">{{ t('show.drop_table_confirm', { table: selectedTable }) }}</p>
                <p v-if="dropTableError" class="mt-4 rounded-lg bg-red-400/10 px-4 py-2 text-sm text-red-400">{{ dropTableError }}</p>
                <div class="mt-6 flex justify-end gap-2">
                    <button type="button" class="db-btn-ghost" :disabled="dropTableLoading" @click="closeDropTableModal">{{ t('connections.cancel') }}</button>
                    <PrimaryButton :disabled="dropTableLoading" class="bg-red-600 hover:bg-red-700" @click="confirmDropTable">
                        {{ dropTableLoading ? t('common.loading') : t('show.drop_table_confirm_btn') }}
                    </PrimaryButton>
                </div>
            </div>
        </div>

        <!-- Truncate table modal -->
        <div v-if="truncateModalOpen" class="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4" @click.self="closeTruncateModal">
            <div class="w-full max-w-md rounded-2xl border border-app-border bg-app-card p-6 shadow-xl" @click.stop>
                <div class="flex items-center justify-between border-b border-app-border pb-4">
                    <h3 class="text-lg font-bold text-app-text">{{ t('show.truncate_table') }}</h3>
                    <button type="button" class="text-app-muted hover:text-app-text" @click="closeTruncateModal">&times;</button>
                </div>
                <p class="mt-4 text-sm text-app-muted">{{ t('show.truncate_confirm', { table: selectedTable }) }}</p>
                <label class="mt-4 flex cursor-pointer items-center gap-2 text-sm text-app-text">
                    <input v-model="truncateIgnoreFk" type="checkbox" class="rounded border-app-border text-primary-600 focus:ring-primary-500" />
                    <span>{{ t('show.ignore_foreign_keys') }}</span>
                </label>
                <p v-if="truncateError" class="mt-4 rounded-lg bg-red-400/10 px-4 py-2 text-sm text-red-400">{{ truncateError }}</p>
                <div class="mt-6 flex justify-end gap-2">
                    <button type="button" class="db-btn-ghost" :disabled="truncateLoading" @click="closeTruncateModal">{{ t('connections.cancel') }}</button>
                    <PrimaryButton :disabled="truncateLoading" class="bg-red-600 hover:bg-red-700" @click="submitTruncate">
                        {{ truncateLoading ? t('common.loading') : t('show.truncate_confirm_btn') }}
                    </PrimaryButton>
                </div>
            </div>
        </div>

        <!-- Add row modal -->
        <div v-if="addRowOpen" class="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4" @click.self="addRowOpen = false">
            <div class="w-full max-w-lg rounded-2xl border border-app-border bg-app-card p-6 shadow-glow-cyan-strong max-h-[90vh] overflow-auto animate-slide-up">
                <h3 class="text-xl font-bold text-app-text">{{ t('show.add_row_to', { table: selectedTable }) }}</h3>
                <div class="mt-5 space-y-4">
                    <div v-for="col in (tableData.columns || [])" :key="col" class="flex flex-col gap-1.5">
                        <label class="text-sm font-medium text-app-muted">{{ col }}</label>
                        <input v-model="newRow[col]" type="text" class="db-input" :placeholder="t('show.value_for', { col })" />
                    </div>
                </div>
                <div class="mt-6 flex justify-end gap-3">
                    <button type="button" class="db-btn-ghost" @click="addRowOpen = false">{{ t('connections.cancel') }}</button>
                    <PrimaryButton @click="submitAddRow">{{ t('show.insert_row') }}</PrimaryButton>
                </div>
            </div>
        </div>

        <!-- Restore modal -->
        <div v-if="restoreOpen" class="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4" @click.self="restoreOpen = false">
            <div class="w-full max-w-lg rounded-2xl border border-app-border bg-app-card p-6 shadow-glow-cyan-strong max-h-[90vh] overflow-auto animate-slide-up">
                <h3 class="text-lg font-semibold text-app-text">{{ t('show.restore_title') }}</h3>
                <p class="mt-1 text-sm text-app-muted">{{ t('show.restore_hint') }}</p>
                <div class="mt-4">
                    <label class="block text-sm text-app-muted">{{ t('show.upload_sql') }}</label>
                    <input
                        type="file"
                        accept=".sql,.txt"
                        class="mt-1 block w-full text-sm text-app-muted file:mr-2 file:rounded-lg file:border-0 file:bg-cyan-400/15 file:px-3 file:py-2 file:text-cyan-400"
                        @change="onRestoreFileChange"
                    />
                </div>
                <div class="mt-4">
                    <label class="block text-sm text-app-muted">{{ t('show.paste_sql') }}</label>
                    <textarea
                        v-model="restoreSql"
                        class="db-input mt-1 min-h-[120px] w-full rounded-lg p-3 font-mono text-sm"
                        placeholder="DROP TABLE IF EXISTS ...; CREATE TABLE ...;"
                        :disabled="restoreFile?.length"
                    />
                </div>
                <div v-if="restoreResult" class="mt-4 rounded-lg p-3 text-sm" :class="restoreResult.error ? 'bg-red-400/10 text-red-400' : 'bg-cyan-400/10 text-cyan-400'">
                    <template v-if="restoreResult.error">{{ restoreResult.error }}</template>
<template v-else>
                        <p class="font-medium">{{ t('show.executed', { count: restoreResult.executed }) }}</p>
                            <div v-if="restoreResult.errors?.length" class="mt-2">
                                <p class="text-red-400">{{ t('show.errors_count', { count: restoreResult.error_count }) }}</p>
                            <ul class="mt-1 max-h-32 list-inside list-disc overflow-y-auto text-xs text-app-muted">
                                <li v-for="(err, i) in (restoreResult.errors || []).slice(0, 10)" :key="i" class="truncate" :title="err">{{ err }}</li>
                            </ul>
                        </div>
                    </template>
                </div>
                <div class="mt-5 flex justify-end gap-3">
                    <button type="button" class="db-btn-ghost" @click="restoreOpen = false">{{ t('show.close') }}</button>
                    <PrimaryButton :disabled="restoreLoading || (!restoreFile?.length && !restoreSql.trim())" @click="submitRestore">
                        {{ restoreLoading ? t('show.restoring') : t('connections.restore') }}
                    </PrimaryButton>
                </div>
            </div>
        </div>

        <!-- Save query modal -->
        <div v-if="saveQueryOpen" class="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4" @click.self="saveQueryOpen = false">
            <div class="w-full max-w-sm rounded-2xl border border-app-border bg-app-card p-6 shadow-glow-cyan-strong animate-slide-up">
                <h3 class="text-xl font-bold text-app-text">{{ t('show.save_query') }}</h3>
                <input v-model="saveQueryName" type="text" class="db-input mt-4 w-full" :placeholder="t('show.query_name')" @keydown.enter="doSaveQuery" />
                <div class="mt-5 flex justify-end gap-3">
                    <button type="button" class="db-btn-ghost" @click="saveQueryOpen = false">{{ t('connections.cancel') }}</button>
                    <PrimaryButton @click="doSaveQuery">{{ t('show.save') }}</PrimaryButton>
                </div>
            </div>
        </div>
    </AuthenticatedLayout>
</template>
