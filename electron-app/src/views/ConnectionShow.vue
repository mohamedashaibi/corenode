<template>
  <div class="flex h-screen flex-col bg-app-bg">
    <header class="flex shrink-0 items-center justify-between border-b border-app-border bg-app-card/95 px-4 py-3">
      <div class="flex items-center gap-4">
        <router-link to="/" class="db-btn-ghost shrink-0">← Back</router-link>
        <h1 class="truncate text-lg font-bold text-app-text">{{ connection?.name }}</h1>
        <span class="rounded border border-app-accent/40 bg-app-accent/10 px-2 py-0.5 text-xs font-medium text-app-accent">{{ connection?.driver }}</span>
      </div>
      <div class="flex items-center gap-2">
        <button type="button" class="db-btn-ghost text-sm" @click="restoreOpen = true">Restore</button>
        <button type="button" class="db-btn-ghost text-sm" :disabled="backupLoading" @click="doBackup">{{ backupLoading ? 'Backing up…' : 'Backup' }}</button>
        <button type="button" class="db-btn-ghost text-sm" :disabled="testLoading" @click="testConn">{{ testLoading ? 'Testing…' : 'Test' }}</button>
        <span v-if="testResult === true" class="rounded bg-app-success/15 px-2 py-1 text-xs text-app-success">✓ Connected</span>
        <span v-if="testResult === false" class="rounded bg-app-danger/15 px-2 py-1 text-xs text-app-danger">Failed</span>
      </div>
    </header>

    <div class="flex flex-1 min-h-0">
      <!-- Schema sidebar -->
      <aside class="w-64 shrink-0 overflow-y-auto border-r border-app-border bg-app-card/50 p-3">
        <div class="mb-2 flex items-center justify-between">
          <span class="text-xs font-semibold uppercase text-app-muted">Schema</span>
          <button type="button" class="text-xs text-app-accent hover:underline" :disabled="schemaLoading" @click="loadSchema">{{ schemaLoading ? '…' : 'Refresh' }}</button>
        </div>
        <p v-if="schemaError" class="text-xs text-app-danger">{{ schemaError }}</p>
        <ul v-else class="space-y-1">
          <li v-for="(info, tableName) in schemaWithRels.tables" :key="tableName">
            <button
              type="button"
              class="w-full rounded-lg px-2 py-1.5 text-left text-sm transition-colors hover:bg-app-panel"
              :class="selectedTable === tableName ? 'bg-app-accent/15 text-app-accent' : 'text-app-text'"
              @click="selectTable(tableName)"
            >
              {{ tableName }}
            </button>
          </li>
          <li v-if="Object.keys(schemaWithRels.tables).length === 0 && !schemaLoading" class="text-xs text-app-muted">No tables</li>
        </ul>
      </aside>

      <!-- Main: tabs + content -->
      <main class="flex flex-1 flex-col min-h-0 overflow-hidden">
        <!-- Tab bar -->
        <div class="flex shrink-0 gap-1 rounded-t-xl border-b border-app-border bg-app-card/80 p-1.5">
          <button
            v-for="tab in [{ k: 'query', l: 'Query' }, { k: 'data', l: 'Data' }, { k: 'structure', l: 'Structure' }, { k: 'er', l: 'ER Diagram' }, { k: 'settings', l: 'Settings' }]"
            :key="tab.k"
            type="button"
            class="rounded-lg px-4 py-2.5 text-sm font-semibold transition-colors"
            :class="activeTab === tab.k ? 'bg-app-accent/20 text-app-accent' : 'text-app-muted hover:bg-app-panel hover:text-app-text'"
            @click="activeTab = tab.k"
          >
            {{ tab.l }}
          </button>
        </div>

        <!-- Query tab -->
        <template v-if="activeTab === 'query'">
        <div class="shrink-0 border-b border-app-border p-3">
          <div class="flex gap-2">
            <textarea
              v-model="querySql"
              class="db-input font-mono min-h-[100px] w-full resize-y text-sm"
              placeholder="SELECT * FROM ..."
              spellcheck="false"
              @keydown.ctrl.enter="runQuery"
              @keydown.meta.enter="runQuery"
            />
            <div class="flex flex-col gap-2">
              <button type="button" class="rounded-xl bg-app-accent px-4 py-2 text-sm font-medium text-white hover:bg-app-accent/90" :disabled="queryLoading" @click="runQuery">
                {{ queryLoading ? 'Running…' : 'Run' }}
              </button>
              <button type="button" class="db-btn-ghost text-sm" @click="openAiPanel">{{ aiPanelOpen ? 'Close AI' : 'Generate SQL' }}</button>
            </div>
          </div>
          <!-- Query history -->
          <div v-if="queryHistory.length > 0" class="mt-2 flex flex-wrap gap-1">
            <button
              v-for="(sql, idx) in queryHistory.slice(0, 8)"
              :key="idx"
              type="button"
              class="max-w-[200px] truncate rounded border border-app-border bg-app-panel px-2 py-1 text-xs text-app-muted hover:bg-app-border"
              :title="sql"
              @click="runHistoryQuery(sql)"
            >
              {{ sql.replace(/\s+/g, ' ').slice(0, 30) }}…
            </button>
          </div>
          <!-- AI panel -->
          <div v-if="aiPanelOpen" class="mt-3 flex gap-2 rounded-lg border border-app-border bg-app-panel p-3">
            <input v-model="aiPrompt" type="text" class="db-input flex-1" placeholder="e.g. show all users, count orders" @keydown.enter="generateAi" />
            <button type="button" class="rounded-lg bg-app-accent px-4 py-2 text-sm text-white" :disabled="aiLoading" @click="generateAi">{{ aiLoading ? '…' : 'Generate' }}</button>
          </div>
          <p v-if="queryError" class="mt-2 text-sm text-app-danger">{{ queryError }}</p>
        </div>

        <!-- Toolbar: Export CSV, Add row (when table selected) -->
        <div v-if="selectedTable && tableData.columns?.length" class="flex shrink-0 items-center gap-2 border-b border-app-border px-3 py-2">
          <button type="button" class="db-btn-ghost text-sm" :disabled="exportLoading" @click="exportTableCsv">
            {{ exportLoading ? '…' : 'Export CSV' }}
          </button>
          <button type="button" class="rounded-lg bg-app-accent/15 px-3 py-1.5 text-sm font-medium text-app-accent hover:bg-app-accent/25" @click="openAddRow">+ Add row</button>
        </div>

        <div class="flex-1 overflow-auto p-3">
          <p v-if="tableError && !addRowOpen" class="mb-2 text-sm text-app-danger">{{ tableError }}</p>
          <p v-if="!displayColumns?.length && !queryLoading && !tableLoading" class="text-app-muted">Run a query or select a table to view data.</p>
          <div v-else class="overflow-x-auto">
            <table class="w-full border-collapse text-sm">
              <thead>
                <tr>
                  <th v-for="col in displayColumns" :key="col" class="border border-app-border bg-app-panel px-3 py-2 text-left font-medium text-app-text">{{ col }}</th>
                  <th v-if="resultsAreEditable" class="border border-app-border bg-app-panel px-3 py-2 text-left font-medium text-app-text w-20">Actions</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="(row, i) in displayData" :key="i" class="border-b border-app-border hover:bg-app-panel/50">
                  <td v-for="col in displayColumns" :key="col" class="px-3 py-2 text-app-text">
                    <template v-if="resultsAreEditable && editingCell?.rowIndex === i && editingCell?.col === col">
                      <input v-model="editValue" class="db-input w-full py-1 text-sm" @keydown.enter="saveEdit" @keydown.esc="cancelEdit" />
                    </template>
                    <template v-else>
                      <span
                        v-if="resultsAreEditable && primaryKey.length"
                        class="cursor-pointer rounded px-1 hover:bg-app-accent/15"
                        @dblclick="startEdit(i, col)"
                      >{{ formatCell(row[col]) }}</span>
                      <span v-else>{{ formatCell(row[col]) }}</span>
                    </template>
                  </td>
                  <td v-if="resultsAreEditable" class="border border-app-border px-2 py-1">
                    <button type="button" class="text-app-danger hover:underline text-xs" @click="deleteRow(row)">Delete</button>
                  </td>
                </tr>
              </tbody>
            </table>
            <p class="mt-2 text-xs text-app-muted">
              {{ displayData?.length ?? 0 }} row(s)
              <span v-if="queryResult.affected != null && queryResult.affected !== displayData?.length"> · {{ queryResult.affected }} affected</span>
            </p>
          </div>
        </div>
        </template>

        <!-- Data tab -->
        <template v-if="activeTab === 'data'">
          <div v-if="!selectedTable" class="flex flex-1 items-center justify-center p-8 text-app-muted">
            Select a table from the schema to view and edit data.
          </div>
          <div v-else class="flex flex-1 flex-col min-h-0 overflow-hidden">
            <div class="flex shrink-0 items-center justify-between border-b border-app-border px-3 py-2">
              <span class="text-sm font-medium text-app-muted">Table: {{ selectedTable }}</span>
              <div class="flex items-center gap-2">
                <button type="button" class="db-btn-ghost text-sm" :disabled="exportLoading" @click="exportTableCsv">{{ exportLoading ? '…' : 'Export CSV' }}</button>
                <button type="button" class="rounded-lg bg-app-accent/15 px-3 py-1.5 text-sm font-medium text-app-accent hover:bg-app-accent/25" @click="openAddRow">+ Add row</button>
                <button type="button" class="db-btn-ghost text-sm" @click="loadTable(selectedTable)">Refresh</button>
              </div>
            </div>
            <p v-if="tableError" class="shrink-0 px-3 py-2 text-sm text-app-danger">{{ tableError }}</p>
            <div class="flex-1 overflow-auto p-3">
              <table v-if="tableData.columns?.length" class="w-full border-collapse text-sm">
                <thead>
                  <tr>
                    <th v-for="col in tableData.columns" :key="col" class="border border-app-border bg-app-panel px-3 py-2 text-left font-medium text-app-text">{{ col }}</th>
                    <th class="border border-app-border bg-app-panel px-3 py-2 w-20 text-app-text">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="(row, i) in tableData.data" :key="i" class="border-b border-app-border hover:bg-app-panel/50">
                    <td v-for="col in tableData.columns" :key="col" class="px-3 py-2 text-app-text">
                      <template v-if="editingCell?.rowIndex === i && editingCell?.col === col">
                        <input v-model="editValue" class="db-input w-full py-1 text-sm" @keydown.enter="saveEdit" @keydown.esc="cancelEdit" />
                      </template>
                      <span v-else class="cursor-pointer rounded px-1 hover:bg-app-accent/15" @dblclick="primaryKey.length ? startEdit(i, col) : null">{{ formatCell(row[col]) }}</span>
                    </td>
                    <td class="px-2 py-1">
                      <button type="button" class="text-xs text-app-danger hover:underline" :disabled="!primaryKey.length" @click="deleteRow(row)">Delete</button>
                    </td>
                  </tr>
                </tbody>
              </table>
              <p v-if="tableLoading" class="text-app-muted">Loading…</p>
              <p v-else-if="!tableData.data?.length" class="text-app-muted">No rows.</p>
            </div>
          </div>
        </template>

        <!-- Structure tab -->
        <template v-if="activeTab === 'structure'">
          <div v-if="!selectedTable" class="flex flex-1 items-center justify-center p-8 text-app-muted">
            Select a table from the schema to view its structure.
          </div>
          <div v-else class="flex-1 overflow-auto p-6 space-y-6">
            <!-- Table options (name, collation, engine, comment) -->
            <div class="db-card p-6">
              <h3 class="text-sm font-bold uppercase tracking-wider text-app-muted mb-4">Table options</h3>
              <div v-if="tableOptionsLoading" class="text-app-muted">Loading…</div>
              <template v-else>
                <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  <div>
                    <label class="mb-1 block text-xs font-medium text-app-muted">Table name</label>
                    <input v-model="alterTableForm.name" type="text" class="db-input w-full" />
                  </div>
                  <div v-if="collations.length">
                    <label class="mb-1 block text-xs font-medium text-app-muted">Collation</label>
                    <select v-model="alterTableForm.collation" class="db-input w-full">
                      <option value="">Default</option>
                      <option v-for="col in collations" :key="col" :value="col">{{ col }}</option>
                    </select>
                  </div>
                  <div v-if="connection?.driver === 'mysql' || connection?.driver === 'mariadb'">
                    <label class="mb-1 block text-xs font-medium text-app-muted">Engine</label>
                    <select v-model="alterTableForm.engine" class="db-input w-full">
                      <option value="InnoDB">InnoDB</option>
                      <option value="MyISAM">MyISAM</option>
                      <option value="MEMORY">MEMORY</option>
                      <option value="CSV">CSV</option>
                    </select>
                  </div>
                  <div v-if="connection?.driver === 'mysql' || connection?.driver === 'mariadb'">
                    <label class="mb-1 block text-xs font-medium text-app-muted">Comment</label>
                    <input v-model="alterTableForm.comment" type="text" class="db-input w-full" />
                  </div>
                </div>
                <p v-if="alterTableError" class="mt-2 text-sm text-app-danger">{{ alterTableError }}</p>
                <div class="mt-4 flex flex-wrap gap-2">
                  <button type="button" class="rounded-xl bg-app-accent px-4 py-2 text-sm font-medium text-white hover:bg-app-accent/90" :disabled="alterTableLoading" @click="saveTableOptions">{{ alterTableLoading ? '…' : 'Save table options' }}</button>
                  <button type="button" class="db-btn-ghost text-app-danger hover:bg-app-danger/10" @click="dropTableModalOpen = true">Drop table</button>
                </div>
              </template>
            </div>
            <!-- Columns -->
            <div class="db-card p-6">
              <div class="flex items-center justify-between mb-4">
                <h3 class="text-sm font-bold uppercase tracking-wider text-app-muted">Columns</h3>
                <button type="button" class="rounded-lg bg-app-accent/15 px-3 py-1.5 text-sm font-medium text-app-accent hover:bg-app-accent/25" @click="openAddColumnModal">+ Add column</button>
              </div>
              <p v-if="columnsLoading" class="text-app-muted">Loading…</p>
              <table v-else class="w-full border-collapse text-sm">
                <thead>
                  <tr>
                    <th class="border border-app-border bg-app-panel px-3 py-2 text-left font-medium text-app-text">Name</th>
                    <th class="border border-app-border bg-app-panel px-3 py-2 text-left font-medium text-app-text">Type</th>
                    <th class="border border-app-border bg-app-panel px-3 py-2 text-left font-medium text-app-text">Null</th>
                    <th class="border border-app-border bg-app-panel px-3 py-2 text-left font-medium text-app-text">Key</th>
                    <th v-if="collations.length" class="border border-app-border bg-app-panel px-3 py-2 text-left font-medium text-app-text">Collation</th>
                    <th class="border border-app-border bg-app-panel px-3 py-2 w-28 text-app-text">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="(c, i) in (columnsDetailed.length ? columnsDetailed : currentStructure?.columns || [])" :key="c.name" class="border-b border-app-border" :class="i % 2 === 0 ? 'bg-app-card/30' : ''">
                    <td class="px-3 py-2 font-medium text-app-text">{{ c.name }}</td>
                    <td class="px-3 py-2 font-mono text-sm">{{ c.type }}</td>
                    <td class="px-3 py-2">{{ c.null ? 'YES' : 'NO' }}</td>
                    <td class="px-3 py-2">{{ c.key || '—' }}</td>
                    <td v-if="collations.length" class="px-3 py-2 text-xs text-app-muted">{{ c.collation || '—' }}</td>
                    <td class="px-3 py-2">
                      <button type="button" class="text-xs text-app-accent hover:underline" @click="openEditColumnModal(c)">Edit</button>
                      <span class="mx-1 text-app-muted">·</span>
                      <button type="button" class="text-xs text-app-danger hover:underline" @click="openDropColumnModal(c.name)">Drop</button>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </template>

        <!-- ER Diagram tab -->
        <template v-if="activeTab === 'er'">
          <div class="flex min-h-0 flex-1 flex-col overflow-hidden p-4">
            <ErDiagram :tables="schemaWithRels.tables" :relationships="schemaWithRels.relationships" />
          </div>
        </template>

        <!-- Settings tab -->
        <template v-if="activeTab === 'settings'">
          <div class="flex-1 overflow-auto p-6">
            <div class="db-card max-w-xl p-6">
              <h3 class="text-sm font-bold uppercase tracking-wider text-app-muted mb-4">Database options</h3>
              <div v-if="dbOptionsLoading" class="text-app-muted">Loading…</div>
              <template v-else>
                <div v-if="charsets.length || collationsForDb.length" class="grid gap-4 sm:grid-cols-2">
                  <div v-if="charsets.length">
                    <label class="mb-1 block text-xs font-medium text-app-muted">Charset</label>
                    <select v-model="dbOptionsForm.charset" class="db-input w-full">
                      <option value="">Default</option>
                      <option v-for="ch in charsets" :key="ch" :value="ch">{{ ch }}</option>
                    </select>
                  </div>
                  <div v-if="collationsForDb.length">
                    <label class="mb-1 block text-xs font-medium text-app-muted">Collation</label>
                    <select v-model="dbOptionsForm.collation" class="db-input w-full">
                      <option value="">Default</option>
                      <option v-for="col in collationsForDb" :key="col" :value="col">{{ col }}</option>
                    </select>
                  </div>
                </div>
                <p v-if="connection?.driver === 'pgsql'" class="text-sm text-app-muted">Encoding: {{ dbOptionsForm.encoding || '—' }}</p>
                <p v-if="dbOptionsError" class="mt-2 text-sm text-app-danger">{{ dbOptionsError }}</p>
                <button v-if="charsets.length || collationsForDb.length" type="button" class="mt-4 rounded-xl bg-app-accent px-4 py-2 text-sm font-medium text-white hover:bg-app-accent/90" :disabled="dbOptionsSaving" @click="saveDatabaseOptions">{{ dbOptionsSaving ? '…' : 'Save database options' }}</button>
                <p v-else class="mt-2 text-sm text-app-muted">Database options (charset/collation) are not editable for this driver.</p>
              </template>
            </div>
          </div>
        </template>
      </main>
    </div>

    <!-- Add row modal -->
    <div v-if="addRowOpen" class="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" @click.self="addRowOpen = false">
      <div class="db-card max-h-[80vh] w-full max-w-lg overflow-auto p-6">
        <h3 class="text-lg font-semibold text-app-text">Add row</h3>
        <div class="mt-4 space-y-3">
          <div v-for="col in tableData.columns" :key="col" class="flex items-center gap-2">
            <label class="w-32 shrink-0 text-sm text-app-muted">{{ col }}</label>
            <input v-model="newRow[col]" type="text" class="db-input flex-1 py-1.5 text-sm" />
          </div>
        </div>
        <p v-if="tableError" class="mt-2 text-sm text-app-danger">{{ tableError }}</p>
        <div class="mt-6 flex gap-2">
          <button type="button" class="rounded-xl bg-app-accent px-4 py-2 text-sm font-medium text-white hover:bg-app-accent/90" :disabled="addRowLoading" @click="submitAddRow">
            {{ addRowLoading ? '…' : 'Insert' }}
          </button>
          <button type="button" class="db-btn-ghost" @click="addRowOpen = false">Cancel</button>
        </div>
      </div>
    </div>

    <!-- Restore modal -->
    <div v-if="restoreOpen" class="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" @click.self="restoreOpen = false">
      <div class="db-card max-h-[80vh] w-full max-w-2xl overflow-auto p-6">
        <h3 class="text-lg font-semibold text-app-text">Restore SQL</h3>
        <p class="mt-1 text-sm text-app-muted">Paste SQL to run (e.g. from a backup). This will execute the statements.</p>
        <textarea v-model="restoreSql" class="db-input mt-4 min-h-[200px] w-full font-mono text-sm" placeholder="INSERT INTO ..." />
        <p v-if="restoreError" class="mt-2 text-sm text-app-danger">{{ restoreError }}</p>
        <p v-if="restoreResult" class="mt-2 text-sm text-app-success">{{ restoreResult }}</p>
        <div class="mt-4 flex gap-2">
          <button type="button" class="rounded-xl bg-app-accent px-4 py-2 text-sm font-medium text-white hover:bg-app-accent/90" :disabled="restoreLoading" @click="submitRestore">
            {{ restoreLoading ? '…' : 'Run' }}
          </button>
          <button type="button" class="db-btn-ghost" @click="closeRestore">Cancel</button>
        </div>
      </div>
    </div>

    <!-- Drop table modal -->
    <div v-if="dropTableModalOpen" class="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" @click.self="dropTableModalOpen = false">
      <div class="db-card max-w-md p-6">
        <h3 class="text-lg font-semibold text-app-text">Drop table</h3>
        <p class="mt-2 text-sm text-app-muted">Drop table <strong>{{ selectedTable }}</strong>? This cannot be undone.</p>
        <p v-if="dropTableError" class="mt-2 text-sm text-app-danger">{{ dropTableError }}</p>
        <div class="mt-6 flex gap-2">
          <button type="button" class="rounded-xl bg-app-danger px-4 py-2 text-sm font-medium text-white hover:bg-app-danger/90" :disabled="dropTableLoading" @click="confirmDropTable">{{ dropTableLoading ? '…' : 'Drop' }}</button>
          <button type="button" class="db-btn-ghost" @click="dropTableModalOpen = false">Cancel</button>
        </div>
      </div>
    </div>

    <!-- Add column modal -->
    <div v-if="addColumnOpen" class="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" @click.self="addColumnOpen = false">
      <div class="db-card max-h-[80vh] w-full max-w-lg overflow-auto p-6">
        <h3 class="text-lg font-semibold text-app-text">Add column</h3>
        <div class="mt-4 space-y-3">
          <div>
            <label class="mb-1 block text-xs font-medium text-app-muted">Name</label>
            <input v-model="addColumnForm.name" type="text" class="db-input w-full" />
          </div>
          <div>
            <label class="mb-1 block text-xs font-medium text-app-muted">Type ({{ connection?.driver || 'db' }})</label>
            <select v-model="addColumnForm.type" class="db-input w-full">
              <option v-for="t in addColumnTypeOptions" :key="t" :value="t">{{ t }}</option>
            </select>
            <p v-if="!addColumnTypeOptions.length" class="mt-1 text-xs text-app-muted">Loading types…</p>
          </div>
          <div class="flex items-center gap-2">
            <input id="add-null" v-model="addColumnForm.null" type="checkbox" class="rounded" />
            <label for="add-null" class="text-sm text-app-muted">Allow NULL</label>
          </div>
          <div>
            <label class="mb-1 block text-xs font-medium text-app-muted">Default (optional)</label>
            <input v-model="addColumnForm.default" type="text" class="db-input w-full" />
          </div>
          <div v-if="collations.length">
            <label class="mb-1 block text-xs font-medium text-app-muted">Collation (optional)</label>
            <select v-model="addColumnForm.collation" class="db-input w-full">
              <option value="">Default</option>
              <option v-for="col in collations" :key="col" :value="col">{{ col }}</option>
            </select>
          </div>
          <div v-if="connection?.driver === 'mysql' || connection?.driver === 'mariadb'">
            <label class="mb-1 block text-xs font-medium text-app-muted">Comment (optional)</label>
            <input v-model="addColumnForm.comment" type="text" class="db-input w-full" />
          </div>
        </div>
        <p v-if="addColumnError" class="mt-2 text-sm text-app-danger">{{ addColumnError }}</p>
        <div class="mt-6 flex gap-2">
          <button type="button" class="rounded-xl bg-app-accent px-4 py-2 text-sm font-medium text-white hover:bg-app-accent/90" :disabled="addColumnLoading" @click="submitAddColumn">{{ addColumnLoading ? '…' : 'Add' }}</button>
          <button type="button" class="db-btn-ghost" @click="addColumnOpen = false">Cancel</button>
        </div>
      </div>
    </div>

    <!-- Edit column modal -->
    <div v-if="editColumnOpen" class="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" @click.self="editColumnOpen = false">
      <div class="db-card max-h-[80vh] w-full max-w-lg overflow-auto p-6">
        <h3 class="text-lg font-semibold text-app-text">Edit column {{ editColumnName }}</h3>
        <div class="mt-4 space-y-3">
          <div>
            <label class="mb-1 block text-xs font-medium text-app-muted">New name (optional)</label>
            <input v-model="editColumnForm.newName" type="text" class="db-input w-full" />
          </div>
          <div>
            <label class="mb-1 block text-xs font-medium text-app-muted">Type ({{ connection?.driver || 'db' }})</label>
            <select v-model="editColumnForm.type" class="db-input w-full">
              <option v-for="t in editColumnTypeOptions" :key="t" :value="t">{{ t }}</option>
            </select>
            <p v-if="!editColumnTypeOptions.length" class="mt-1 text-xs text-app-muted">Loading types…</p>
          </div>
          <div class="flex items-center gap-2">
            <input id="edit-null" v-model="editColumnForm.null" type="checkbox" class="rounded" />
            <label for="edit-null" class="text-sm text-app-muted">Allow NULL</label>
          </div>
          <div>
            <label class="mb-1 block text-xs font-medium text-app-muted">Default (optional)</label>
            <input v-model="editColumnForm.default" type="text" class="db-input w-full" />
          </div>
          <div v-if="collations.length">
            <label class="mb-1 block text-xs font-medium text-app-muted">Collation (optional)</label>
            <select v-model="editColumnForm.collation" class="db-input w-full">
              <option value="">Default</option>
              <option v-for="col in collations" :key="col" :value="col">{{ col }}</option>
            </select>
          </div>
          <div v-if="connection?.driver === 'mysql' || connection?.driver === 'mariadb'">
            <label class="mb-1 block text-xs font-medium text-app-muted">Comment (optional)</label>
            <input v-model="editColumnForm.comment" type="text" class="db-input w-full" />
          </div>
        </div>
        <p v-if="editColumnError" class="mt-2 text-sm text-app-danger">{{ editColumnError }}</p>
        <div class="mt-6 flex gap-2">
          <button type="button" class="rounded-xl bg-app-accent px-4 py-2 text-sm font-medium text-white hover:bg-app-accent/90" :disabled="editColumnLoading" @click="submitEditColumn">{{ editColumnLoading ? '…' : 'Save' }}</button>
          <button type="button" class="db-btn-ghost" @click="editColumnOpen = false">Cancel</button>
        </div>
      </div>
    </div>

    <!-- Drop column modal -->
    <div v-if="dropColumnOpen" class="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" @click.self="dropColumnOpen = false">
      <div class="db-card max-w-md p-6">
        <h3 class="text-lg font-semibold text-app-text">Drop column</h3>
        <p class="mt-2 text-sm text-app-muted">Drop column <strong>{{ dropColumnTarget }}</strong> from {{ selectedTable }}? This cannot be undone.</p>
        <p v-if="dropColumnError" class="mt-2 text-sm text-app-danger">{{ dropColumnError }}</p>
        <div class="mt-6 flex gap-2">
          <button type="button" class="rounded-xl bg-app-danger px-4 py-2 text-sm font-medium text-white hover:bg-app-danger/90" :disabled="dropColumnLoading" @click="confirmDropColumn">{{ dropColumnLoading ? '…' : 'Drop' }}</button>
          <button type="button" class="db-btn-ghost" @click="dropColumnOpen = false">Cancel</button>
        </div>
      </div>
    </div>

    <!-- Toast -->
    <div v-if="toast" class="fixed bottom-4 right-4 z-50 rounded-lg bg-app-panel px-4 py-2 text-sm text-app-text shadow-lg border border-app-border">
      {{ toast }}
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { api } from '@/api';
import ErDiagram from '@/components/ErDiagram.vue';

const route = useRoute();
const router = useRouter();
const activeTab = ref('query');
const connection = ref(null);
const schemaWithRels = ref({ tables: {}, relationships: [] });
const schemaLoading = ref(false);
const schemaError = ref(null);
const querySql = ref('SELECT * FROM ');
const queryLoading = ref(false);
const queryError = ref(null);
const queryResult = ref({ data: [], columns: [], affected: null });
const queryHistory = ref([]);
const selectedTable = ref(null);
const tableData = ref({ data: [], columns: [] });
const tableLoading = ref(false);
const tableError = ref(null);
const testLoading = ref(false);
const testResult = ref(null);
const backupLoading = ref(false);
const exportLoading = ref(false);
const aiPanelOpen = ref(false);
const aiPrompt = ref('');
const aiLoading = ref(false);
const editingCell = ref(null);
const editValue = ref('');
const addRowOpen = ref(false);
const newRow = ref({});
const addRowLoading = ref(false);
const restoreOpen = ref(false);
const restoreSql = ref('');
const restoreLoading = ref(false);
const restoreError = ref(null);
const restoreResult = ref(null);
const toast = ref(null);
// Structure: table options & columns
const tableOptionsLoading = ref(false);
const alterTableForm = ref({ name: '', engine: 'InnoDB', collation: '', comment: '' });
const alterTableLoading = ref(false);
const alterTableError = ref(null);
const dropTableModalOpen = ref(false);
const dropTableLoading = ref(false);
const dropTableError = ref(null);
const columnsDetailed = ref([]);
const columnsLoading = ref(false);
const collations = ref([]);
const columnDataTypes = ref([]);
const addColumnOpen = ref(false);
const addColumnForm = ref({ name: '', type: 'VARCHAR(255)', null: true, default: '', collation: '', comment: '' });
const addColumnLoading = ref(false);
const addColumnError = ref(null);
const editColumnOpen = ref(false);
const editColumnForm = ref({ newName: '', type: 'VARCHAR(255)', null: true, default: '', collation: '', comment: '' });
const editColumnName = ref('');
const editColumnLoading = ref(false);
const editColumnError = ref(null);
const dropColumnOpen = ref(false);
const dropColumnTarget = ref('');
const dropColumnLoading = ref(false);
const dropColumnError = ref(null);
// Settings: database options
const dbOptionsForm = ref({ charset: '', collation: '', encoding: '' });
const dbOptionsLoading = ref(false);
const dbOptionsSaving = ref(false);
const dbOptionsError = ref(null);
const collationsForDb = ref([]);
const charsets = ref([]);

const config = computed(() => {
  const c = connection.value;
  if (!c) return null;
  return {
    driver: c.driver,
    host: c.host,
    port: c.port,
    database: c.database,
    username: c.username,
    password: c.password,
    options: c.options || {},
  };
});

const primaryKey = computed(() => {
  if (!selectedTable.value || !schemaWithRels.value.tables[selectedTable.value]) return [];
  return schemaWithRels.value.tables[selectedTable.value].primary_key || [];
});

const currentStructure = computed(() => {
  if (!selectedTable.value || !schemaWithRels.value.tables[selectedTable.value]) return null;
  return schemaWithRels.value.tables[selectedTable.value];
});

/** When viewing table data (not custom query), show tableData and allow edit/delete/add */
const resultsAreEditable = computed(() =>
  !!selectedTable.value &&
  tableData.value.columns?.length > 0 &&
  tableData.value.data?.length > 0 &&
  primaryKey.value.length > 0
);

const displayData = computed(() => {
  if (resultsAreEditable.value) return tableData.value.data;
  return queryResult.value.data || [];
});

const displayColumns = computed(() => {
  if (resultsAreEditable.value && tableData.value.columns?.length) return tableData.value.columns;
  return queryResult.value.columns || [];
});

/** Column type options for Add column: driver-specific from api.db.columnDataTypes */
const addColumnTypeOptions = computed(() => columnDataTypes.value?.length ? columnDataTypes.value : []);

/** Column type options for Edit column: driver-specific list + current type if not in list */
const editColumnTypeOptions = computed(() => {
  const list = columnDataTypes.value || [];
  const current = editColumnForm.value?.type;
  if (!current) return list;
  if (list.includes(current)) return list;
  return [current, ...list];
});

function getRowWhere(row) {
  const where = {};
  primaryKey.value.forEach((pk) => { where[pk] = row[pk]; });
  return Object.keys(where).length ? where : null;
}

function showToast(msg) {
  toast.value = msg;
  setTimeout(() => { toast.value = null; }, 3000);
}

async function loadConnection() {
  const list = (await api.connections.list()) || [];
  const c = list.find((x) => x.id === route.params.id);
  if (!c) { router.replace('/'); return; }
  connection.value = c;
}

async function loadSchema() {
  if (!config.value) return;
  schemaLoading.value = true;
  schemaError.value = null;
  try {
    const res = await api.db.schemaRelationships(config.value);
    schemaWithRels.value = { tables: res.tables || {}, relationships: res.relationships || [] };
  } catch (e) {
    schemaError.value = e.message || 'Failed to load schema';
  } finally {
    schemaLoading.value = false;
  }
}

async function loadTable(tableName) {
  if (!config.value || !tableName) return;
  tableLoading.value = true;
  tableError.value = null;
  try {
    const res = await api.db.tableData(config.value, tableName, { limit: 100, offset: 0 });
    tableData.value = { data: res.data || [], columns: res.columns || [] };
  } catch (e) {
    tableError.value = e.message || 'Failed to load table';
    tableData.value = { data: [], columns: [] };
  } finally {
    tableLoading.value = false;
  }
}

function selectTable(tableName) {
  selectedTable.value = tableName;
  const q = connection.value?.driver === 'pgsql' ? `SELECT * FROM "${tableName}" LIMIT 100` : `SELECT * FROM \`${tableName}\` LIMIT 100`;
  querySql.value = q;
  runQuery();
  loadTable(tableName);
}

async function runQuery(optionalSql = null) {
  const sql = optionalSql ?? querySql.value?.trim();
  if (!sql || !config.value) return;
  queryLoading.value = true;
  queryError.value = null;
  if (sql && !queryHistory.value.includes(sql)) {
    queryHistory.value = [sql, ...queryHistory.value].slice(0, 20);
  }
  try {
    const res = await api.db.query(config.value, sql);
    queryResult.value = {
      data: res.data || [],
      columns: res.columns || (res.data?.[0] ? Object.keys(res.data[0]) : []),
      affected: res.affected ?? null,
    };
  } catch (e) {
    queryError.value = e.message || 'Query failed';
    queryResult.value = { data: [], columns: [], affected: null };
  } finally {
    queryLoading.value = false;
  }
}

function runHistoryQuery(sql) {
  querySql.value = sql;
  runQuery(sql);
}

function formatCell(v) {
  if (v == null) return '—';
  if (typeof v === 'object') return JSON.stringify(v);
  return String(v);
}

function startEdit(rowIndex, col) {
  const row = tableData.value.data[rowIndex];
  editingCell.value = { rowIndex, col };
  editValue.value = row[col] != null ? String(row[col]) : '';
}

async function saveEdit() {
  if (editingCell.value == null) return;
  const { rowIndex, col } = editingCell.value;
  const row = tableData.value.data[rowIndex];
  const where = getRowWhere(row);
  if (!where) {
    tableError.value = 'No primary key for this table';
    editingCell.value = null;
    return;
  }
  const newVal = editValue.value === '' ? null : editValue.value;
  try {
    await api.db.updateRow(config.value, selectedTable.value, where, { [col]: newVal });
    tableData.value.data[rowIndex] = { ...row, [col]: newVal };
    editingCell.value = null;
    tableError.value = null;
    showToast('Row updated');
  } catch (e) {
    tableError.value = e.message || 'Update failed';
  }
}

function cancelEdit() {
  editingCell.value = null;
}

async function deleteRow(row) {
  const where = getRowWhere(row);
  if (!where || !confirm('Delete this row?')) return;
  try {
    await api.db.deleteRow(config.value, selectedTable.value, where);
    tableData.value.data = tableData.value.data.filter((r) => r !== row);
    tableError.value = null;
    showToast('Row deleted');
  } catch (e) {
    tableError.value = e.message || 'Delete failed';
  }
}

function openAddRow() {
  newRow.value = {};
  tableData.value.columns.forEach((c) => { newRow.value[c] = ''; });
  addRowOpen.value = true;
  tableError.value = null;
}

async function submitAddRow() {
  const row = {};
  tableData.value.columns.forEach((c) => {
    const v = newRow.value[c];
    row[c] = v === '' || v == null ? null : v;
  });
  addRowLoading.value = true;
  tableError.value = null;
  try {
    await api.db.insertRow(config.value, selectedTable.value, row);
    addRowOpen.value = false;
    loadTable(selectedTable.value);
    showToast('Row added');
  } catch (e) {
    tableError.value = e.message || 'Insert failed';
  } finally {
    addRowLoading.value = false;
  }
}

async function exportTableCsv() {
  if (!selectedTable.value || !config.value) return;
  exportLoading.value = true;
  try {
    const csv = await api.db.exportTable(config.value, selectedTable.value);
    const blob = new Blob([csv], { type: 'text/csv' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `${selectedTable.value}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
    showToast('Exported');
  } catch (e) {
    tableError.value = e.message || 'Export failed';
  } finally {
    exportLoading.value = false;
  }
}

function openAiPanel() {
  aiPanelOpen.value = !aiPanelOpen.value;
}

async function generateAi() {
  const prompt = aiPrompt.value?.trim();
  if (!prompt || !config.value) return;
  aiLoading.value = true;
  queryError.value = null;
  try {
    const res = await api.db.generateQuery(config.value, prompt);
    if (res?.query) {
      querySql.value = res.query;
      aiPrompt.value = '';
      aiPanelOpen.value = false;
    }
  } catch (e) {
    queryError.value = e.message || 'Generation failed';
  } finally {
    aiLoading.value = false;
  }
}

async function testConn() {
  if (!config.value) return;
  testLoading.value = true;
  testResult.value = null;
  try {
    const ok = await api.db.test(config.value);
    testResult.value = ok;
  } catch {
    testResult.value = false;
  } finally {
    testLoading.value = false;
  }
}

async function doBackup() {
  if (!config.value) return;
  backupLoading.value = true;
  try {
    const sql = await api.db.backup(config.value);
    const blob = new Blob([sql], { type: 'application/sql' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `backup_${connection.value?.name || 'db'}_${new Date().toISOString().slice(0, 19).replace(/:/g, '-')}.sql`;
    a.click();
    URL.revokeObjectURL(a.href);
    showToast('Backup downloaded');
  } catch (e) {
    queryError.value = e.message || 'Backup failed';
  } finally {
    backupLoading.value = false;
  }
}

function closeRestore() {
  restoreOpen.value = false;
  restoreSql.value = '';
  restoreError.value = null;
  restoreResult.value = null;
}

async function submitRestore() {
  const content = restoreSql.value?.trim();
  if (!content || !config.value) return;
  restoreLoading.value = true;
  restoreError.value = null;
  restoreResult.value = null;
  try {
    await api.db.restore(config.value, content);
    restoreResult.value = 'Restore completed.';
    loadSchema();
    if (selectedTable.value) loadTable(selectedTable.value);
  } catch (e) {
    restoreError.value = e.message || 'Restore failed';
  } finally {
    restoreLoading.value = false;
  }
}

// ——— Structure: table options & columns ———
async function loadTableOptions() {
  if (!config.value || !selectedTable.value) return;
  tableOptionsLoading.value = true;
  alterTableError.value = null;
  try {
    const opts = await api.db.tableOptions(config.value, selectedTable.value);
    alterTableForm.value = {
      name: opts?.name ?? selectedTable.value,
      engine: opts?.engine ?? 'InnoDB',
      collation: opts?.collation ?? '',
      comment: opts?.comment ?? '',
    };
  } catch (e) {
    alterTableForm.value = { name: selectedTable.value, engine: 'InnoDB', collation: '', comment: '' };
  } finally {
    tableOptionsLoading.value = false;
  }
}

async function loadColumnsDetailed() {
  if (!config.value || !selectedTable.value) return;
  columnsLoading.value = true;
  try {
    const cols = await api.db.columnsDetailed(config.value, selectedTable.value);
    columnsDetailed.value = cols || [];
  } catch {
    columnsDetailed.value = [];
  } finally {
    columnsLoading.value = false;
  }
}

async function loadCollationsAndTypes() {
  if (!config.value) return;
  try {
    const [cols, types] = await Promise.all([
      api.db.collations(config.value),
      Promise.resolve(api.db.columnDataTypes(config.value)),
    ]);
    collations.value = cols || [];
    columnDataTypes.value = Array.isArray(types) ? types : [];
  } catch {
    collations.value = [];
    columnDataTypes.value = [];
  }
}

async function saveTableOptions() {
  if (!config.value || !selectedTable.value) return;
  alterTableLoading.value = true;
  alterTableError.value = null;
  try {
    await api.db.alterTableOptions(config.value, selectedTable.value, {
      name: alterTableForm.value.name,
      engine: alterTableForm.value.engine,
      collation: alterTableForm.value.collation || null,
      comment: alterTableForm.value.comment || null,
    });
    showToast('Table options saved');
    await loadSchema();
    if (alterTableForm.value.name && alterTableForm.value.name !== selectedTable.value) {
      selectedTable.value = alterTableForm.value.name;
    }
    loadTableOptions();
    loadColumnsDetailed();
  } catch (e) {
    alterTableError.value = e.message || 'Save failed';
  } finally {
    alterTableLoading.value = false;
  }
}

async function confirmDropTable() {
  if (!config.value || !selectedTable.value) return;
  dropTableLoading.value = true;
  dropTableError.value = null;
  try {
    await api.db.dropTable(config.value, selectedTable.value);
    dropTableModalOpen.value = false;
    selectedTable.value = null;
    showToast('Table dropped');
    await loadSchema();
  } catch (e) {
    dropTableError.value = e.message || 'Drop failed';
  } finally {
    dropTableLoading.value = false;
  }
}

async function openAddColumnModal() {
  addColumnError.value = null;
  if (!columnDataTypes.value.length && config.value) await loadCollationsAndTypes();
  const defaultType = columnDataTypes.value[0] || 'VARCHAR(255)';
  addColumnForm.value = { name: '', type: defaultType, null: true, default: '', collation: '', comment: '' };
  addColumnOpen.value = true;
}

async function submitAddColumn() {
  if (!config.value || !selectedTable.value || !addColumnForm.value.name?.trim()) return;
  addColumnLoading.value = true;
  addColumnError.value = null;
  try {
    await api.db.addColumn(config.value, selectedTable.value, {
      name: addColumnForm.value.name.trim(),
      type: addColumnForm.value.type,
      null: addColumnForm.value.null,
      default: addColumnForm.value.default || undefined,
      collation: addColumnForm.value.collation || undefined,
      comment: addColumnForm.value.comment || undefined,
    });
    addColumnOpen.value = false;
    showToast('Column added');
    loadColumnsDetailed();
    loadSchema();
  } catch (e) {
    addColumnError.value = e.message || 'Add column failed';
  } finally {
    addColumnLoading.value = false;
  }
}

async function openEditColumnModal(col) {
  editColumnError.value = null;
  if (!columnDataTypes.value.length && config.value) await loadCollationsAndTypes();
  editColumnName.value = col.name;
  editColumnForm.value = {
    newName: col.name,
    type: col.type || columnDataTypes.value[0] || 'VARCHAR(255)',
    null: !!col.null,
    default: col.default ?? '',
    collation: col.collation ?? '',
    comment: col.comment ?? '',
  };
  editColumnOpen.value = true;
}

async function submitEditColumn() {
  if (!config.value || !selectedTable.value || !editColumnName.value) return;
  editColumnLoading.value = true;
  editColumnError.value = null;
  try {
    await api.db.alterColumn(config.value, selectedTable.value, editColumnName.value, {
      newName: editColumnForm.value.newName?.trim() || undefined,
      type: editColumnForm.value.type,
      null: editColumnForm.value.null,
      default: editColumnForm.value.default || undefined,
      collation: editColumnForm.value.collation || undefined,
      comment: editColumnForm.value.comment || undefined,
    });
    editColumnOpen.value = false;
    showToast('Column updated');
    loadColumnsDetailed();
    loadSchema();
  } catch (e) {
    editColumnError.value = e.message || 'Update failed';
  } finally {
    editColumnLoading.value = false;
  }
}

function openDropColumnModal(columnName) {
  dropColumnTarget.value = columnName;
  dropColumnError.value = null;
  dropColumnOpen.value = true;
}

async function confirmDropColumn() {
  if (!config.value || !selectedTable.value || !dropColumnTarget.value) return;
  dropColumnLoading.value = true;
  dropColumnError.value = null;
  try {
    await api.db.dropColumn(config.value, selectedTable.value, dropColumnTarget.value);
    dropColumnOpen.value = false;
    showToast('Column dropped');
    loadColumnsDetailed();
    loadSchema();
  } catch (e) {
    dropColumnError.value = e.message || 'Drop failed';
  } finally {
    dropColumnLoading.value = false;
  }
}

// ——— Settings: database options ———
async function loadDbOptions() {
  if (!config.value) return;
  dbOptionsLoading.value = true;
  dbOptionsError.value = null;
  try {
    const opts = await api.db.databaseOptions(config.value);
    dbOptionsForm.value = { charset: opts?.charset ?? '', collation: opts?.collation ?? '', encoding: opts?.encoding ?? '' };
    const [chars, cols] = await Promise.all([
      api.db.charsets(config.value),
      api.db.collations(config.value),
    ]);
    charsets.value = chars || [];
    collationsForDb.value = cols || [];
  } catch (e) {
    dbOptionsError.value = e.message || 'Load failed';
  } finally {
    dbOptionsLoading.value = false;
  }
}

async function saveDatabaseOptions() {
  if (!config.value) return;
  dbOptionsSaving.value = true;
  dbOptionsError.value = null;
  try {
    await api.db.updateDatabaseOptions(config.value, {
      charset: dbOptionsForm.value.charset || undefined,
      collation: dbOptionsForm.value.collation || undefined,
    });
    showToast('Database options saved');
    loadDbOptions();
  } catch (e) {
    dbOptionsError.value = e.message || 'Save failed';
  } finally {
    dbOptionsSaving.value = false;
  }
}

onMounted(async () => {
  await loadConnection();
  if (connection.value) {
    loadSchema();
    loadCollationsAndTypes(); // driver-specific column types for Structure tab
  }
});

watch(() => route.params.id, loadConnection);

watch([activeTab, selectedTable], () => {
  if (activeTab.value === 'structure' && config.value) {
    if (selectedTable.value) {
      loadTableOptions();
      loadColumnsDetailed();
    }
    if (!columnDataTypes.value.length) loadCollationsAndTypes();
  }
});

watch(activeTab, (tab) => {
  if (tab === 'settings' && config.value) loadDbOptions();
});
</script>
