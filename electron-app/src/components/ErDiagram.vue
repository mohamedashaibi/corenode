<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';

const props = defineProps({
  tables: { type: Object, default: () => ({}) },
  relationships: { type: Array, default: () => [] },
});

const tableNames = computed(() => Object.keys(props.tables || {}));

const boxWidth = 220;
const boxHeight = 180;
const padding = 40;

const normalizedRels = computed(() =>
  (props.relationships || []).map((r) => ({
    from_table: r.from_table ?? r.fromTable,
    to_table: r.to_table ?? r.toTable,
    from_column: r.from_column ?? r.fromColumn,
    to_column: r.to_column ?? r.toColumn,
  })).filter((r) => r.from_table && r.to_table)
);

const positions = ref({});
const containerRef = ref(null);
const containerWidth = ref(0);
let resizeObserver = null;

onMounted(() => {
  if (!containerRef.value) return;
  resizeObserver = new ResizeObserver((entries) => {
    for (const e of entries) {
      const w = e.contentRect.width;
      if (w > 0) containerWidth.value = w;
    }
  });
  resizeObserver.observe(containerRef.value);
});

watch(tableNames, (names) => {
  const next = { ...positions.value };
  const cols = 4;
  names.forEach((name, i) => {
    if (next[name]) return;
    const col = i % cols;
    const row = Math.floor(i / cols);
    next[name] = {
      x: padding + col * (boxWidth + padding),
      y: padding + row * (boxHeight + padding),
    };
  });
  positions.value = next;
}, { immediate: true });

const canvasSize = computed(() => {
  const pos = positions.value;
  let maxX = 0;
  let maxY = 0;
  tableNames.value.forEach((name) => {
    const p = pos[name];
    if (p) {
      maxX = Math.max(maxX, p.x + boxWidth);
      maxY = Math.max(maxY, p.y + boxHeight);
    }
  });
  const contentWidth = maxX + padding;
  const minWidth = containerWidth.value > 0 ? Math.max(containerWidth.value, contentWidth) : Math.max(700, contentWidth);
  return {
    width: minWidth,
    height: Math.max(480, maxY + padding),
  };
});

const relationshipLines = computed(() => {
  const pos = positions.value;
  return normalizedRels.value
    .filter((r) => pos[r.from_table] && pos[r.to_table])
    .map((r) => {
      const from = pos[r.from_table];
      const to = pos[r.to_table];
      const x1 = from.x + boxWidth / 2;
      const y1 = from.y + boxHeight / 2;
      const x2 = to.x + boxWidth / 2;
      const y2 = to.y + boxHeight / 2;
      const midX = (x1 + x2) / 2;
      const midY = (y1 + y2) / 2;
      const label = `${r.from_column} → ${r.to_table}.${r.to_column}`;
      return { x1, y1, x2, y2, midX, midY, label };
    });
});

const dragging = ref(null);
const dragStart = ref({ mouseX: 0, mouseY: 0, posX: 0, posY: 0 });

function onDragStart(e, name) {
  if (e.button !== 0) return;
  e.preventDefault();
  e.stopPropagation();
  const p = positions.value[name];
  if (!p) return;
  dragging.value = name;
  dragStart.value = {
    mouseX: e.clientX,
    mouseY: e.clientY,
    posX: p.x,
    posY: p.y,
  };
}

function onDragMove(e) {
  if (!dragging.value) return;
  e.preventDefault();
  const name = dragging.value;
  const { mouseX, mouseY, posX, posY } = dragStart.value;
  positions.value = {
    ...positions.value,
    [name]: {
      x: Math.max(0, posX + (e.clientX - mouseX)),
      y: Math.max(0, posY + (e.clientY - mouseY)),
    },
  };
}

function onDragEnd() {
  dragging.value = null;
}

function exportToJson() {
  const payload = {
    exportedAt: new Date().toISOString(),
    tables: {},
    relationships: normalizedRels.value,
    layout: positions.value,
  };
  tableNames.value.forEach((name) => {
    payload.tables[name] = {
      columns: (props.tables[name]?.columns || []).map((c) => ({ name: c.name, type: c.type, key: c.key })),
      position: positions.value[name] || { x: 0, y: 0 },
    };
  });
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `er-diagram-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

onBeforeUnmount(() => {
  if (typeof window !== 'undefined') {
    window.removeEventListener('mousemove', onDragMove);
    window.removeEventListener('mouseup', onDragEnd);
    window.removeEventListener('mouseleave', onDragEnd);
  }
  resizeObserver?.disconnect();
});
if (typeof window !== 'undefined') {
  window.addEventListener('mousemove', onDragMove);
  window.addEventListener('mouseup', onDragEnd);
  window.addEventListener('mouseleave', onDragEnd);
}
</script>

<template>
  <div
    ref="containerRef"
    class="relative flex min-h-0 min-w-0 flex-1 flex-col rounded-xl border border-app-border bg-app-card p-4"
    :class="dragging ? 'overflow-hidden' : 'overflow-auto'"
    style="min-height: 420px;"
  >
    <div class="mb-3 flex shrink-0 flex-wrap items-center gap-2">
      <button
        type="button"
        class="rounded-xl border border-app-accent/50 bg-app-accent/10 px-4 py-2 text-sm font-medium text-app-accent hover:bg-app-accent/20"
        @click="exportToJson"
      >
        Export JSON
      </button>
    </div>
    <div
      class="relative"
      :style="{ width: canvasSize.width + 'px', height: canvasSize.height + 'px', minHeight: '400px' }"
    >
      <svg
        class="absolute left-0 top-0 pointer-events-none"
        :width="canvasSize.width"
        :height="canvasSize.height"
        style="z-index: 1;"
      >
        <defs>
          <marker id="erArrow" markerWidth="14" markerHeight="10" refX="12" refY="5" orient="auto">
            <polygon points="0 0, 14 5, 0 10" class="fill-app-accent" />
          </marker>
        </defs>
        <line
          v-for="(line, i) in relationshipLines"
          :key="i"
          :x1="line.x1"
          :y1="line.y1"
          :x2="line.x2"
          :y2="line.y2"
          stroke="currentColor"
          class="stroke-app-accent"
          stroke-width="3"
          stroke-linecap="round"
          marker-end="url(#erArrow)"
        />
        <g v-for="(line, i) in relationshipLines" :key="'lbl-' + i">
          <rect
            :x="line.midX - (line.label.length * 5 + 16) / 2"
            :y="line.midY - 10"
            :width="line.label.length * 5 + 16"
            height="18"
            rx="4"
            class="fill-app-card stroke-app-accent/70"
            stroke-width="1.5"
          />
          <text
            :x="line.midX"
            :y="line.midY + 3.5"
            text-anchor="middle"
            font-size="10"
            font-weight="600"
            class="fill-app-accent"
          >
            {{ line.label }}
          </text>
        </g>
      </svg>

      <div
        v-for="name in tableNames"
        :key="name"
        role="button"
        tabindex="0"
        class="er-table-box absolute overflow-hidden rounded-xl border-2 bg-app-card select-none touch-none border-app-accent/50 hover:border-app-accent"
        :class="dragging === name ? 'border-app-accent z-30' : 'z-20'"
        :style="{
          left: (positions[name]?.x ?? 0) + 'px',
          top: (positions[name]?.y ?? 0) + 'px',
          width: boxWidth + 'px',
          minHeight: boxHeight + 'px',
          cursor: dragging === name ? 'grabbing' : 'grab',
        }"
        @mousedown.prevent="onDragStart($event, name)"
      >
        <div class="flex items-center justify-between border-b border-app-border bg-app-panel/50 px-3 py-2 font-bold text-app-accent text-sm">
          <span>{{ name }}</span>
          <span class="text-app-muted text-xs font-normal">⋮⋮</span>
        </div>
        <div class="max-h-32 overflow-y-auto p-2.5 text-xs text-app-muted space-y-1">
          <div
            v-for="col in (tables[name]?.columns || [])"
            :key="col.name"
            class="flex justify-between gap-2 truncate rounded px-1.5 py-0.5 hover:bg-app-panel/60"
          >
            <span class="truncate font-medium text-app-text">{{ col.name }}</span>
            <span class="text-app-muted shrink-0">{{ col.type }}</span>
          </div>
        </div>
      </div>
    </div>
    <p class="mt-3 text-xs text-app-muted">
      <strong>Drag any table</strong> to move it. Lines show foreign keys: from_column → to_table.to_column.
    </p>
    <p v-if="tableNames.length && !normalizedRels.length" class="mt-1 text-xs text-app-danger/80">
      No foreign key relationships found for this database.
    </p>
  </div>
</template>
