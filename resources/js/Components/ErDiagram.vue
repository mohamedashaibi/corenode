<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import html2canvas from 'html2canvas';
import { jsPDF } from 'jspdf';
import { useTranslations } from '@/composables/useTranslations';

const t = useTranslations();
const props = defineProps({
    tables: { type: Object, required: true },
    relationships: { type: Array, default: () => [] },
});

const tableNames = computed(() => Object.keys(props.tables || {}));

const boxWidth = 220;
const boxHeight = 180;
const padding = 40;

// Normalize relationship keys (backend may send snake_case)
const normalizedRels = computed(() =>
    (props.relationships || []).map((r) => ({
        from_table: r.from_table ?? r.fromTable,
        to_table: r.to_table ?? r.toTable,
        from_column: r.from_column ?? r.fromColumn,
        to_column: r.to_column ?? r.toColumn,
    })).filter((r) => r.from_table && r.to_table)
);

// Draggable positions: tableName -> { x, y } (top-left)
const positions = ref({});
const containerRef = ref(null);
const diagramCanvasRef = ref(null);
const containerWidth = ref(0);
const exportLoading = ref(false);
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

// Simple center-to-center lines (reliable and visible)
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

// Drag state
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
    const newPos = {
        x: Math.max(0, posX + (e.clientX - mouseX)),
        y: Math.max(0, posY + (e.clientY - mouseY)),
    };
    positions.value = {
        ...positions.value,
        [name]: newPos,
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

async function exportToPdf() {
    if (!diagramCanvasRef.value) return;
    exportLoading.value = true;
    try {
        const w = Math.ceil(canvasSize.value.width);
        const h = Math.ceil(canvasSize.value.height);
        const scale = Math.min(2, Math.max(1, 1920 / w));
        let captureEl = diagramCanvasRef.value;
        let clone = null;
        const parent = diagramCanvasRef.value.parentElement;
        if (parent && (parent.scrollHeight > parent.clientHeight || parent.scrollWidth > parent.clientWidth)) {
            clone = diagramCanvasRef.value.cloneNode(true);
            clone.style.position = 'fixed';
            clone.style.left = '0';
            clone.style.top = '0';
            clone.style.zIndex = '-9999';
            clone.style.width = `${w}px`;
            clone.style.height = `${h}px`;
            clone.style.pointerEvents = 'none';
            document.body.appendChild(clone);
            captureEl = clone;
        }
        const canvas = await html2canvas(captureEl, {
            backgroundColor: '#0f0f16',
            scale,
            width: w,
            height: h,
            logging: false,
            useCORS: true,
            windowWidth: w + 100,
            windowHeight: h + 100,
            scrollX: 0,
            scrollY: 0,
        });
        if (clone) clone.remove();
        const imgData = canvas.toDataURL('image/png');
        const pdf = new jsPDF({
            orientation: 'portrait',
            unit: 'mm',
            format: 'a4',
        });
        const pageW = pdf.internal.pageSize.getWidth();
        const pageH = pdf.internal.pageSize.getHeight();
        const margin = 12;
        let y = margin;
        const lineH = 6;
        const titleSize = 14;
        const tableTitleSize = 11;
        const colSize = 9;

        pdf.setFontSize(titleSize);
        pdf.setTextColor(0, 180, 200);
        pdf.text('ER Diagram - Table Definitions', margin, y);
        y += lineH * 2;

        for (const name of tableNames.value) {
            const tbl = props.tables[name];
            const cols = tbl?.columns || [];
            if (y + lineH * (cols.length + 2) > pageH - margin) {
                pdf.addPage();
                y = margin;
            }
            pdf.setFontSize(tableTitleSize);
            pdf.setTextColor(0, 200, 220);
            pdf.text(`Table: ${name}`, margin, y);
            y += lineH;
            pdf.setFontSize(colSize);
            pdf.setTextColor(80, 80, 90);
            for (const c of cols) {
                const keyTag = (c.key || '').toUpperCase() === 'PRI' ? ' (PK)' : '';
                pdf.text(`  • ${c.name}: ${c.type || '?'}${keyTag}`, margin + 2, y);
                y += lineH;
                if (y > pageH - margin) {
                    pdf.addPage();
                    y = margin;
                }
            }
            y += lineH * 0.5;
        }

        pdf.addPage({
            orientation: canvas.width > canvas.height ? 'landscape' : 'portrait',
        });
        const diagramPageW = pdf.internal.pageSize.getWidth();
        const diagramPageH = pdf.internal.pageSize.getHeight();
        const ratio = canvas.width / canvas.height;
        const titleH = margin + lineH * 2;
        const availH = diagramPageH - titleH - margin;
        const availW = diagramPageW - margin * 2;
        let imgW = availW;
        let imgH = availW / ratio;
        if (imgH > availH) {
            imgH = availH;
            imgW = availH * ratio;
        }
        const imgX = (diagramPageW - imgW) / 2;
        pdf.setFontSize(titleSize);
        pdf.setTextColor(0, 180, 200);
        pdf.text('ER Diagram', margin, margin);
        pdf.addImage(imgData, 'PNG', imgX, titleH, imgW, imgH);
        pdf.save(`er-diagram-${new Date().toISOString().slice(0, 10)}.pdf`);
    } catch (e) {
        console.error('PDF export failed:', e);
    } finally {
        exportLoading.value = false;
    }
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
        class="er-diagram-container relative flex min-h-0 min-w-0 flex-1 flex-col rounded-2xl border border-app-border bg-app-card shadow-card p-6"
        :class="dragging ? 'overflow-hidden' : 'overflow-auto'"
        style="min-height: 420px;"
    >
        <div class="mb-3 flex shrink-0 flex-wrap items-center gap-2">
            <button
                type="button"
                class="rounded-xl border border-cyber-cyan/50 bg-cyber-cyan/10 px-4 py-2 text-sm font-medium text-cyber-cyan transition-all duration-150 hover:border-cyber-cyan hover:bg-cyber-cyan/20"
                @click="exportToJson"
            >
                {{ t('show.er_export_json') }}
            </button>
            <button
                type="button"
                class="rounded-xl border border-cyber-cyan/50 bg-cyber-cyan/10 px-4 py-2 text-sm font-medium text-cyber-cyan transition-all duration-150 hover:border-cyber-cyan hover:bg-cyber-cyan/20 disabled:opacity-50"
                :disabled="exportLoading"
                @click="exportToPdf"
            >
                {{ exportLoading ? t('show.er_exporting') : t('show.er_export_pdf') }}
            </button>
        </div>
        <div
            ref="diagramCanvasRef"
            class="relative"
            :style="{ width: canvasSize.width + 'px', height: canvasSize.height + 'px', minHeight: '400px' }"
        >
            <!-- Layer 1: SVG lines (behind) -->
            <svg
                class="absolute left-0 top-0 pointer-events-none"
                :width="canvasSize.width"
                :height="canvasSize.height"
                style="z-index: 1;"
            >
                <defs>
                    <marker id="erArrow" markerWidth="14" markerHeight="10" refX="12" refY="5" orient="auto">
                        <polygon points="0 0, 14 5, 0 10" fill="#00f5ff" />
                    </marker>
                </defs>
                <line
                    v-for="(line, i) in relationshipLines"
                    :key="i"
                    :x1="line.x1"
                    :y1="line.y1"
                    :x2="line.x2"
                    :y2="line.y2"
                    stroke="#00f5ff"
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
                        fill="#0f0f16"
                        stroke="rgba(0,245,255,0.7)"
                        stroke-width="1.5"
                    />
                    <text
                        :x="line.midX"
                        :y="line.midY + 3.5"
                        text-anchor="middle"
                        font-size="10"
                        font-weight="600"
                        fill="#00f5ff"
                    >
                        {{ line.label }}
                    </text>
                </g>
            </svg>

            <!-- Layer 2: Draggable tables (on top) -->
            <div
                v-for="name in tableNames"
                :key="name"
                role="button"
                tabindex="0"
                class="er-table-box absolute overflow-hidden rounded-xl border-2 bg-app-card select-none touch-none"
                :class="dragging === name ? 'border-cyber-cyan shadow-glow-cyan-strong z-30' : 'border-cyber-cyan/50 hover:border-cyber-cyan shadow-glow-cyan-sm z-20'"
                :style="{
                    left: (positions[name]?.x ?? 0) + 'px',
                    top: (positions[name]?.y ?? 0) + 'px',
                    width: boxWidth + 'px',
                    minHeight: boxHeight + 'px',
                    cursor: dragging === name ? 'grabbing' : 'grab',
                }"
                @mousedown.prevent="onDragStart($event, name)"
            >
                <!-- Drag handle bar -->
                <div class="flex items-center justify-between border-b border-cyber-border bg-gradient-to-r from-cyber-cyan/25 to-cyber-cyan/10 px-3 py-2 font-bold text-cyber-cyan text-sm">
                    <span>{{ name }}</span>
                    <span class="text-cyber-muted text-xs font-normal">⋮⋮</span>
                </div>
                <div class="max-h-32 overflow-y-auto p-2.5 text-xs text-app-muted space-y-1">
                    <div
                        v-for="col in (tables[name]?.columns || [])"
                        :key="col.name"
                        class="flex justify-between gap-2 truncate rounded px-1.5 py-0.5 hover:bg-cyber-panel/60"
                    >
                        <span class="truncate font-medium text-app-muted">{{ col.name }}</span>
                        <span class="text-cyber-muted shrink-0">{{ col.type }}</span>
                    </div>
                </div>
            </div>
        </div>
        <p class="mt-3 text-xs text-cyber-muted">
            <strong>Drag any table</strong> to move it. Lines show foreign keys: from_column → to_table.to_column.
        </p>
        <p v-if="tableNames.length && !normalizedRels.length" class="mt-1 text-xs text-cyber-magenta">
            No foreign key relationships found for this database.
        </p>
    </div>
</template>
