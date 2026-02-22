import { o as onMounted, j as watch, p as onBeforeUnmount, i as openBlock, c as createElementBlock, a as createBaseVNode, F as Fragment, r as renderList, t as toDisplayString, k as withModifiers, q as normalizeStyle, s as normalizeClass, d as createTextVNode, e as createCommentVNode, f as ref, x as computed, b as createVNode, w as withCtx, l as withDirectives, v as vModelText, y as withKeys, m as vModelSelect, z as vModelCheckbox, g as resolveComponent, n as useRoute, h as useRouter } from "./index-w4M7t-2D.js";
import { a as api } from "./api-CU9gvHEa.js";
const _hoisted_1$1 = ["width", "height"];
const _hoisted_2$1 = ["x1", "y1", "x2", "y2"];
const _hoisted_3$1 = ["x", "y", "width"];
const _hoisted_4$1 = ["x", "y"];
const _hoisted_5$1 = ["onMousedown"];
const _hoisted_6$1 = { class: "flex items-center justify-between border-b border-app-border bg-app-panel/50 px-3 py-2 font-bold text-app-accent text-sm" };
const _hoisted_7$1 = { class: "max-h-32 overflow-y-auto p-2.5 text-xs text-app-muted space-y-1" };
const _hoisted_8$1 = { class: "truncate font-medium text-app-text" };
const _hoisted_9$1 = { class: "text-app-muted shrink-0" };
const _hoisted_10$1 = {
  key: 0,
  class: "mt-1 text-xs text-app-danger/80"
};
const boxWidth = 220;
const boxHeight = 180;
const padding = 40;
const _sfc_main$1 = {
  __name: "ErDiagram",
  props: {
    tables: { type: Object, default: () => ({}) },
    relationships: { type: Array, default: () => [] }
  },
  setup(__props) {
    const props = __props;
    const tableNames = computed(() => Object.keys(props.tables || {}));
    const normalizedRels = computed(
      () => (props.relationships || []).map((r) => ({
        from_table: r.from_table ?? r.fromTable,
        to_table: r.to_table ?? r.toTable,
        from_column: r.from_column ?? r.fromColumn,
        to_column: r.to_column ?? r.toColumn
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
          y: padding + row * (boxHeight + padding)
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
        height: Math.max(480, maxY + padding)
      };
    });
    const relationshipLines = computed(() => {
      const pos = positions.value;
      return normalizedRels.value.filter((r) => pos[r.from_table] && pos[r.to_table]).map((r) => {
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
        posY: p.y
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
          y: Math.max(0, posY + (e.clientY - mouseY))
        }
      };
    }
    function onDragEnd() {
      dragging.value = null;
    }
    function exportToJson() {
      const payload = {
        exportedAt: (/* @__PURE__ */ new Date()).toISOString(),
        tables: {},
        relationships: normalizedRels.value,
        layout: positions.value
      };
      tableNames.value.forEach((name) => {
        payload.tables[name] = {
          columns: (props.tables[name]?.columns || []).map((c) => ({ name: c.name, type: c.type, key: c.key })),
          position: positions.value[name] || { x: 0, y: 0 }
        };
      });
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `er-diagram-${(/* @__PURE__ */ new Date()).toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
    }
    onBeforeUnmount(() => {
      if (typeof window !== "undefined") {
        window.removeEventListener("mousemove", onDragMove);
        window.removeEventListener("mouseup", onDragEnd);
        window.removeEventListener("mouseleave", onDragEnd);
      }
      resizeObserver?.disconnect();
    });
    if (typeof window !== "undefined") {
      window.addEventListener("mousemove", onDragMove);
      window.addEventListener("mouseup", onDragEnd);
      window.addEventListener("mouseleave", onDragEnd);
    }
    return (_ctx, _cache) => {
      return openBlock(), createElementBlock("div", {
        ref_key: "containerRef",
        ref: containerRef,
        class: normalizeClass(["relative flex min-h-0 min-w-0 flex-1 flex-col rounded-xl border border-app-border bg-app-card p-4", dragging.value ? "overflow-hidden" : "overflow-auto"]),
        style: { "min-height": "420px" }
      }, [
        createBaseVNode("div", { class: "mb-3 flex shrink-0 flex-wrap items-center gap-2" }, [
          createBaseVNode("button", {
            type: "button",
            class: "rounded-xl border border-app-accent/50 bg-app-accent/10 px-4 py-2 text-sm font-medium text-app-accent hover:bg-app-accent/20",
            onClick: exportToJson
          }, " Export JSON ")
        ]),
        createBaseVNode("div", {
          class: "relative",
          style: normalizeStyle({ width: canvasSize.value.width + "px", height: canvasSize.value.height + "px", minHeight: "400px" })
        }, [
          (openBlock(), createElementBlock("svg", {
            class: "absolute left-0 top-0 pointer-events-none",
            width: canvasSize.value.width,
            height: canvasSize.value.height,
            style: { "z-index": "1" }
          }, [
            _cache[0] || (_cache[0] = createBaseVNode("defs", null, [
              createBaseVNode("marker", {
                id: "erArrow",
                markerWidth: "14",
                markerHeight: "10",
                refX: "12",
                refY: "5",
                orient: "auto"
              }, [
                createBaseVNode("polygon", {
                  points: "0 0, 14 5, 0 10",
                  class: "fill-app-accent"
                })
              ])
            ], -1)),
            (openBlock(true), createElementBlock(Fragment, null, renderList(relationshipLines.value, (line, i) => {
              return openBlock(), createElementBlock("line", {
                key: i,
                x1: line.x1,
                y1: line.y1,
                x2: line.x2,
                y2: line.y2,
                stroke: "currentColor",
                class: "stroke-app-accent",
                "stroke-width": "3",
                "stroke-linecap": "round",
                "marker-end": "url(#erArrow)"
              }, null, 8, _hoisted_2$1);
            }), 128)),
            (openBlock(true), createElementBlock(Fragment, null, renderList(relationshipLines.value, (line, i) => {
              return openBlock(), createElementBlock("g", {
                key: "lbl-" + i
              }, [
                createBaseVNode("rect", {
                  x: line.midX - (line.label.length * 5 + 16) / 2,
                  y: line.midY - 10,
                  width: line.label.length * 5 + 16,
                  height: "18",
                  rx: "4",
                  class: "fill-app-card stroke-app-accent/70",
                  "stroke-width": "1.5"
                }, null, 8, _hoisted_3$1),
                createBaseVNode("text", {
                  x: line.midX,
                  y: line.midY + 3.5,
                  "text-anchor": "middle",
                  "font-size": "10",
                  "font-weight": "600",
                  class: "fill-app-accent"
                }, toDisplayString(line.label), 9, _hoisted_4$1)
              ]);
            }), 128))
          ], 8, _hoisted_1$1)),
          (openBlock(true), createElementBlock(Fragment, null, renderList(tableNames.value, (name) => {
            return openBlock(), createElementBlock("div", {
              key: name,
              role: "button",
              tabindex: "0",
              class: normalizeClass(["er-table-box absolute overflow-hidden rounded-xl border-2 bg-app-card select-none touch-none border-app-accent/50 hover:border-app-accent", dragging.value === name ? "border-app-accent z-30" : "z-20"]),
              style: normalizeStyle({
                left: (positions.value[name]?.x ?? 0) + "px",
                top: (positions.value[name]?.y ?? 0) + "px",
                width: boxWidth + "px",
                minHeight: boxHeight + "px",
                cursor: dragging.value === name ? "grabbing" : "grab"
              }),
              onMousedown: withModifiers(($event) => onDragStart($event, name), ["prevent"])
            }, [
              createBaseVNode("div", _hoisted_6$1, [
                createBaseVNode("span", null, toDisplayString(name), 1),
                _cache[1] || (_cache[1] = createBaseVNode("span", { class: "text-app-muted text-xs font-normal" }, "⋮⋮", -1))
              ]),
              createBaseVNode("div", _hoisted_7$1, [
                (openBlock(true), createElementBlock(Fragment, null, renderList(__props.tables[name]?.columns || [], (col) => {
                  return openBlock(), createElementBlock("div", {
                    key: col.name,
                    class: "flex justify-between gap-2 truncate rounded px-1.5 py-0.5 hover:bg-app-panel/60"
                  }, [
                    createBaseVNode("span", _hoisted_8$1, toDisplayString(col.name), 1),
                    createBaseVNode("span", _hoisted_9$1, toDisplayString(col.type), 1)
                  ]);
                }), 128))
              ])
            ], 46, _hoisted_5$1);
          }), 128))
        ], 4),
        _cache[2] || (_cache[2] = createBaseVNode("p", { class: "mt-3 text-xs text-app-muted" }, [
          createBaseVNode("strong", null, "Drag any table"),
          createTextVNode(" to move it. Lines show foreign keys: from_column → to_table.to_column. ")
        ], -1)),
        tableNames.value.length && !normalizedRels.value.length ? (openBlock(), createElementBlock("p", _hoisted_10$1, " No foreign key relationships found for this database. ")) : createCommentVNode("", true)
      ], 2);
    };
  }
};
const _hoisted_1 = { class: "flex h-screen flex-col bg-app-bg" };
const _hoisted_2 = { class: "flex shrink-0 items-center justify-between border-b border-app-border bg-app-card/95 px-4 py-3" };
const _hoisted_3 = { class: "flex items-center gap-4" };
const _hoisted_4 = { class: "truncate text-lg font-bold text-app-text" };
const _hoisted_5 = { class: "rounded border border-app-accent/40 bg-app-accent/10 px-2 py-0.5 text-xs font-medium text-app-accent" };
const _hoisted_6 = { class: "flex items-center gap-2" };
const _hoisted_7 = ["disabled"];
const _hoisted_8 = ["disabled"];
const _hoisted_9 = {
  key: 0,
  class: "rounded bg-app-success/15 px-2 py-1 text-xs text-app-success"
};
const _hoisted_10 = {
  key: 1,
  class: "rounded bg-app-danger/15 px-2 py-1 text-xs text-app-danger"
};
const _hoisted_11 = { class: "flex flex-1 min-h-0" };
const _hoisted_12 = { class: "w-64 shrink-0 overflow-y-auto border-r border-app-border bg-app-card/50 p-3" };
const _hoisted_13 = { class: "mb-2 flex items-center justify-between" };
const _hoisted_14 = ["disabled"];
const _hoisted_15 = {
  key: 0,
  class: "text-xs text-app-danger"
};
const _hoisted_16 = {
  key: 1,
  class: "space-y-1"
};
const _hoisted_17 = ["onClick"];
const _hoisted_18 = {
  key: 0,
  class: "text-xs text-app-muted"
};
const _hoisted_19 = { class: "flex flex-1 flex-col min-h-0 overflow-hidden" };
const _hoisted_20 = { class: "flex shrink-0 gap-1 rounded-t-xl border-b border-app-border bg-app-card/80 p-1.5" };
const _hoisted_21 = ["onClick"];
const _hoisted_22 = { class: "shrink-0 border-b border-app-border p-3" };
const _hoisted_23 = { class: "flex gap-2" };
const _hoisted_24 = ["onKeydown"];
const _hoisted_25 = { class: "flex flex-col gap-2" };
const _hoisted_26 = ["disabled"];
const _hoisted_27 = {
  key: 0,
  class: "mt-2 flex flex-wrap gap-1"
};
const _hoisted_28 = ["title", "onClick"];
const _hoisted_29 = {
  key: 1,
  class: "mt-3 flex gap-2 rounded-lg border border-app-border bg-app-panel p-3"
};
const _hoisted_30 = ["disabled"];
const _hoisted_31 = {
  key: 2,
  class: "mt-2 text-sm text-app-danger"
};
const _hoisted_32 = {
  key: 0,
  class: "flex shrink-0 items-center gap-2 border-b border-app-border px-3 py-2"
};
const _hoisted_33 = ["disabled"];
const _hoisted_34 = { class: "flex-1 overflow-auto p-3" };
const _hoisted_35 = {
  key: 0,
  class: "mb-2 text-sm text-app-danger"
};
const _hoisted_36 = {
  key: 1,
  class: "text-app-muted"
};
const _hoisted_37 = {
  key: 2,
  class: "overflow-x-auto"
};
const _hoisted_38 = { class: "w-full border-collapse text-sm" };
const _hoisted_39 = {
  key: 0,
  class: "border border-app-border bg-app-panel px-3 py-2 text-left font-medium text-app-text w-20"
};
const _hoisted_40 = ["onDblclick"];
const _hoisted_41 = { key: 1 };
const _hoisted_42 = {
  key: 0,
  class: "border border-app-border px-2 py-1"
};
const _hoisted_43 = ["onClick"];
const _hoisted_44 = { class: "mt-2 text-xs text-app-muted" };
const _hoisted_45 = { key: 0 };
const _hoisted_46 = {
  key: 0,
  class: "flex flex-1 items-center justify-center p-8 text-app-muted"
};
const _hoisted_47 = {
  key: 1,
  class: "flex flex-1 flex-col min-h-0 overflow-hidden"
};
const _hoisted_48 = { class: "flex shrink-0 items-center justify-between border-b border-app-border px-3 py-2" };
const _hoisted_49 = { class: "text-sm font-medium text-app-muted" };
const _hoisted_50 = { class: "flex items-center gap-2" };
const _hoisted_51 = ["disabled"];
const _hoisted_52 = {
  key: 0,
  class: "shrink-0 px-3 py-2 text-sm text-app-danger"
};
const _hoisted_53 = { class: "flex-1 overflow-auto p-3" };
const _hoisted_54 = {
  key: 0,
  class: "w-full border-collapse text-sm"
};
const _hoisted_55 = ["onDblclick"];
const _hoisted_56 = { class: "px-2 py-1" };
const _hoisted_57 = ["disabled", "onClick"];
const _hoisted_58 = {
  key: 1,
  class: "text-app-muted"
};
const _hoisted_59 = {
  key: 2,
  class: "text-app-muted"
};
const _hoisted_60 = {
  key: 0,
  class: "flex flex-1 items-center justify-center p-8 text-app-muted"
};
const _hoisted_61 = {
  key: 1,
  class: "flex-1 overflow-auto p-6 space-y-6"
};
const _hoisted_62 = { class: "db-card p-6" };
const _hoisted_63 = {
  key: 0,
  class: "text-app-muted"
};
const _hoisted_64 = { class: "grid gap-4 sm:grid-cols-2 lg:grid-cols-4" };
const _hoisted_65 = { key: 0 };
const _hoisted_66 = ["value"];
const _hoisted_67 = { key: 1 };
const _hoisted_68 = { key: 2 };
const _hoisted_69 = {
  key: 0,
  class: "mt-2 text-sm text-app-danger"
};
const _hoisted_70 = { class: "mt-4 flex flex-wrap gap-2" };
const _hoisted_71 = ["disabled"];
const _hoisted_72 = { class: "db-card p-6" };
const _hoisted_73 = {
  key: 0,
  class: "text-app-muted"
};
const _hoisted_74 = {
  key: 1,
  class: "w-full border-collapse text-sm"
};
const _hoisted_75 = {
  key: 0,
  class: "border border-app-border bg-app-panel px-3 py-2 text-left font-medium text-app-text"
};
const _hoisted_76 = { class: "px-3 py-2 font-medium text-app-text" };
const _hoisted_77 = { class: "px-3 py-2 font-mono text-sm" };
const _hoisted_78 = { class: "px-3 py-2" };
const _hoisted_79 = { class: "px-3 py-2" };
const _hoisted_80 = {
  key: 0,
  class: "px-3 py-2 text-xs text-app-muted"
};
const _hoisted_81 = { class: "px-3 py-2" };
const _hoisted_82 = ["onClick"];
const _hoisted_83 = ["onClick"];
const _hoisted_84 = {
  key: 3,
  class: "flex min-h-0 flex-1 flex-col overflow-hidden p-4"
};
const _hoisted_85 = {
  key: 4,
  class: "flex-1 overflow-auto p-6"
};
const _hoisted_86 = { class: "db-card max-w-xl p-6" };
const _hoisted_87 = {
  key: 0,
  class: "text-app-muted"
};
const _hoisted_88 = {
  key: 0,
  class: "grid gap-4 sm:grid-cols-2"
};
const _hoisted_89 = { key: 0 };
const _hoisted_90 = ["value"];
const _hoisted_91 = { key: 1 };
const _hoisted_92 = ["value"];
const _hoisted_93 = {
  key: 1,
  class: "text-sm text-app-muted"
};
const _hoisted_94 = {
  key: 2,
  class: "mt-2 text-sm text-app-danger"
};
const _hoisted_95 = ["disabled"];
const _hoisted_96 = {
  key: 4,
  class: "mt-2 text-sm text-app-muted"
};
const _hoisted_97 = { class: "db-card max-h-[80vh] w-full max-w-lg overflow-auto p-6" };
const _hoisted_98 = { class: "mt-4 space-y-3" };
const _hoisted_99 = { class: "w-32 shrink-0 text-sm text-app-muted" };
const _hoisted_100 = ["onUpdate:modelValue"];
const _hoisted_101 = {
  key: 0,
  class: "mt-2 text-sm text-app-danger"
};
const _hoisted_102 = { class: "mt-6 flex gap-2" };
const _hoisted_103 = ["disabled"];
const _hoisted_104 = { class: "db-card max-h-[80vh] w-full max-w-2xl overflow-auto p-6" };
const _hoisted_105 = {
  key: 0,
  class: "mt-2 text-sm text-app-danger"
};
const _hoisted_106 = {
  key: 1,
  class: "mt-2 text-sm text-app-success"
};
const _hoisted_107 = { class: "mt-4 flex gap-2" };
const _hoisted_108 = ["disabled"];
const _hoisted_109 = { class: "db-card max-w-md p-6" };
const _hoisted_110 = { class: "mt-2 text-sm text-app-muted" };
const _hoisted_111 = {
  key: 0,
  class: "mt-2 text-sm text-app-danger"
};
const _hoisted_112 = { class: "mt-6 flex gap-2" };
const _hoisted_113 = ["disabled"];
const _hoisted_114 = { class: "db-card max-h-[80vh] w-full max-w-lg overflow-auto p-6" };
const _hoisted_115 = { class: "mt-4 space-y-3" };
const _hoisted_116 = { class: "mb-1 block text-xs font-medium text-app-muted" };
const _hoisted_117 = ["value"];
const _hoisted_118 = {
  key: 0,
  class: "mt-1 text-xs text-app-muted"
};
const _hoisted_119 = { class: "flex items-center gap-2" };
const _hoisted_120 = { key: 0 };
const _hoisted_121 = ["value"];
const _hoisted_122 = { key: 1 };
const _hoisted_123 = {
  key: 0,
  class: "mt-2 text-sm text-app-danger"
};
const _hoisted_124 = { class: "mt-6 flex gap-2" };
const _hoisted_125 = ["disabled"];
const _hoisted_126 = { class: "db-card max-h-[80vh] w-full max-w-lg overflow-auto p-6" };
const _hoisted_127 = { class: "text-lg font-semibold text-app-text" };
const _hoisted_128 = { class: "mt-4 space-y-3" };
const _hoisted_129 = { class: "mb-1 block text-xs font-medium text-app-muted" };
const _hoisted_130 = ["value"];
const _hoisted_131 = {
  key: 0,
  class: "mt-1 text-xs text-app-muted"
};
const _hoisted_132 = { class: "flex items-center gap-2" };
const _hoisted_133 = { key: 0 };
const _hoisted_134 = ["value"];
const _hoisted_135 = { key: 1 };
const _hoisted_136 = {
  key: 0,
  class: "mt-2 text-sm text-app-danger"
};
const _hoisted_137 = { class: "mt-6 flex gap-2" };
const _hoisted_138 = ["disabled"];
const _hoisted_139 = { class: "db-card max-w-md p-6" };
const _hoisted_140 = { class: "mt-2 text-sm text-app-muted" };
const _hoisted_141 = {
  key: 0,
  class: "mt-2 text-sm text-app-danger"
};
const _hoisted_142 = { class: "mt-6 flex gap-2" };
const _hoisted_143 = ["disabled"];
const _hoisted_144 = {
  key: 6,
  class: "fixed bottom-4 right-4 z-50 rounded-lg bg-app-panel px-4 py-2 text-sm text-app-text shadow-lg border border-app-border"
};
const _sfc_main = {
  __name: "ConnectionShow",
  setup(__props) {
    const route = useRoute();
    const router = useRouter();
    const activeTab = ref("query");
    const connection = ref(null);
    const schemaWithRels = ref({ tables: {}, relationships: [] });
    const schemaLoading = ref(false);
    const schemaError = ref(null);
    const querySql = ref("SELECT * FROM ");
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
    const aiPrompt = ref("");
    const aiLoading = ref(false);
    const editingCell = ref(null);
    const editValue = ref("");
    const addRowOpen = ref(false);
    const newRow = ref({});
    const addRowLoading = ref(false);
    const restoreOpen = ref(false);
    const restoreSql = ref("");
    const restoreLoading = ref(false);
    const restoreError = ref(null);
    const restoreResult = ref(null);
    const toast = ref(null);
    const tableOptionsLoading = ref(false);
    const alterTableForm = ref({ name: "", engine: "InnoDB", collation: "", comment: "" });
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
    const addColumnForm = ref({ name: "", type: "VARCHAR(255)", null: true, default: "", collation: "", comment: "" });
    const addColumnLoading = ref(false);
    const addColumnError = ref(null);
    const editColumnOpen = ref(false);
    const editColumnForm = ref({ newName: "", type: "VARCHAR(255)", null: true, default: "", collation: "", comment: "" });
    const editColumnName = ref("");
    const editColumnLoading = ref(false);
    const editColumnError = ref(null);
    const dropColumnOpen = ref(false);
    const dropColumnTarget = ref("");
    const dropColumnLoading = ref(false);
    const dropColumnError = ref(null);
    const dbOptionsForm = ref({ charset: "", collation: "", encoding: "" });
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
        options: c.options || {}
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
    const resultsAreEditable = computed(
      () => !!selectedTable.value && tableData.value.columns?.length > 0 && tableData.value.data?.length > 0 && primaryKey.value.length > 0
    );
    const displayData = computed(() => {
      if (resultsAreEditable.value) return tableData.value.data;
      return queryResult.value.data || [];
    });
    const displayColumns = computed(() => {
      if (resultsAreEditable.value && tableData.value.columns?.length) return tableData.value.columns;
      return queryResult.value.columns || [];
    });
    const addColumnTypeOptions = computed(() => columnDataTypes.value?.length ? columnDataTypes.value : []);
    const editColumnTypeOptions = computed(() => {
      const list = columnDataTypes.value || [];
      const current = editColumnForm.value?.type;
      if (!current) return list;
      if (list.includes(current)) return list;
      return [current, ...list];
    });
    function getRowWhere(row) {
      const where = {};
      primaryKey.value.forEach((pk) => {
        where[pk] = row[pk];
      });
      return Object.keys(where).length ? where : null;
    }
    function showToast(msg) {
      toast.value = msg;
      setTimeout(() => {
        toast.value = null;
      }, 3e3);
    }
    async function loadConnection() {
      const list = await api.connections.list() || [];
      const c = list.find((x) => x.id === route.params.id);
      if (!c) {
        router.replace("/");
        return;
      }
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
        schemaError.value = e.message || "Failed to load schema";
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
        tableError.value = e.message || "Failed to load table";
        tableData.value = { data: [], columns: [] };
      } finally {
        tableLoading.value = false;
      }
    }
    function selectTable(tableName) {
      selectedTable.value = tableName;
      const q = connection.value?.driver === "pgsql" ? `SELECT * FROM "${tableName}" LIMIT 100` : `SELECT * FROM \`${tableName}\` LIMIT 100`;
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
          affected: res.affected ?? null
        };
      } catch (e) {
        queryError.value = e.message || "Query failed";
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
      if (v == null) return "—";
      if (typeof v === "object") return JSON.stringify(v);
      return String(v);
    }
    function startEdit(rowIndex, col) {
      const row = tableData.value.data[rowIndex];
      editingCell.value = { rowIndex, col };
      editValue.value = row[col] != null ? String(row[col]) : "";
    }
    async function saveEdit() {
      if (editingCell.value == null) return;
      const { rowIndex, col } = editingCell.value;
      const row = tableData.value.data[rowIndex];
      const where = getRowWhere(row);
      if (!where) {
        tableError.value = "No primary key for this table";
        editingCell.value = null;
        return;
      }
      const newVal = editValue.value === "" ? null : editValue.value;
      try {
        await api.db.updateRow(config.value, selectedTable.value, where, { [col]: newVal });
        tableData.value.data[rowIndex] = { ...row, [col]: newVal };
        editingCell.value = null;
        tableError.value = null;
        showToast("Row updated");
      } catch (e) {
        tableError.value = e.message || "Update failed";
      }
    }
    function cancelEdit() {
      editingCell.value = null;
    }
    async function deleteRow(row) {
      const where = getRowWhere(row);
      if (!where || !confirm("Delete this row?")) return;
      try {
        await api.db.deleteRow(config.value, selectedTable.value, where);
        tableData.value.data = tableData.value.data.filter((r) => r !== row);
        tableError.value = null;
        showToast("Row deleted");
      } catch (e) {
        tableError.value = e.message || "Delete failed";
      }
    }
    function openAddRow() {
      newRow.value = {};
      tableData.value.columns.forEach((c) => {
        newRow.value[c] = "";
      });
      addRowOpen.value = true;
      tableError.value = null;
    }
    async function submitAddRow() {
      const row = {};
      tableData.value.columns.forEach((c) => {
        const v = newRow.value[c];
        row[c] = v === "" || v == null ? null : v;
      });
      addRowLoading.value = true;
      tableError.value = null;
      try {
        await api.db.insertRow(config.value, selectedTable.value, row);
        addRowOpen.value = false;
        loadTable(selectedTable.value);
        showToast("Row added");
      } catch (e) {
        tableError.value = e.message || "Insert failed";
      } finally {
        addRowLoading.value = false;
      }
    }
    async function exportTableCsv() {
      if (!selectedTable.value || !config.value) return;
      exportLoading.value = true;
      try {
        const csv = await api.db.exportTable(config.value, selectedTable.value);
        const blob = new Blob([csv], { type: "text/csv" });
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = `${selectedTable.value}.csv`;
        a.click();
        URL.revokeObjectURL(a.href);
        showToast("Exported");
      } catch (e) {
        tableError.value = e.message || "Export failed";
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
          aiPrompt.value = "";
          aiPanelOpen.value = false;
        }
      } catch (e) {
        queryError.value = e.message || "Generation failed";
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
        const blob = new Blob([sql], { type: "application/sql" });
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = `backup_${connection.value?.name || "db"}_${(/* @__PURE__ */ new Date()).toISOString().slice(0, 19).replace(/:/g, "-")}.sql`;
        a.click();
        URL.revokeObjectURL(a.href);
        showToast("Backup downloaded");
      } catch (e) {
        queryError.value = e.message || "Backup failed";
      } finally {
        backupLoading.value = false;
      }
    }
    function closeRestore() {
      restoreOpen.value = false;
      restoreSql.value = "";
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
        restoreResult.value = "Restore completed.";
        loadSchema();
        if (selectedTable.value) loadTable(selectedTable.value);
      } catch (e) {
        restoreError.value = e.message || "Restore failed";
      } finally {
        restoreLoading.value = false;
      }
    }
    async function loadTableOptions() {
      if (!config.value || !selectedTable.value) return;
      tableOptionsLoading.value = true;
      alterTableError.value = null;
      try {
        const opts = await api.db.tableOptions(config.value, selectedTable.value);
        alterTableForm.value = {
          name: opts?.name ?? selectedTable.value,
          engine: opts?.engine ?? "InnoDB",
          collation: opts?.collation ?? "",
          comment: opts?.comment ?? ""
        };
      } catch (e) {
        alterTableForm.value = { name: selectedTable.value, engine: "InnoDB", collation: "", comment: "" };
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
          Promise.resolve(api.db.columnDataTypes(config.value))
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
          comment: alterTableForm.value.comment || null
        });
        showToast("Table options saved");
        await loadSchema();
        if (alterTableForm.value.name && alterTableForm.value.name !== selectedTable.value) {
          selectedTable.value = alterTableForm.value.name;
        }
        loadTableOptions();
        loadColumnsDetailed();
      } catch (e) {
        alterTableError.value = e.message || "Save failed";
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
        showToast("Table dropped");
        await loadSchema();
      } catch (e) {
        dropTableError.value = e.message || "Drop failed";
      } finally {
        dropTableLoading.value = false;
      }
    }
    async function openAddColumnModal() {
      addColumnError.value = null;
      if (!columnDataTypes.value.length && config.value) await loadCollationsAndTypes();
      const defaultType = columnDataTypes.value[0] || "VARCHAR(255)";
      addColumnForm.value = { name: "", type: defaultType, null: true, default: "", collation: "", comment: "" };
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
          default: addColumnForm.value.default || void 0,
          collation: addColumnForm.value.collation || void 0,
          comment: addColumnForm.value.comment || void 0
        });
        addColumnOpen.value = false;
        showToast("Column added");
        loadColumnsDetailed();
        loadSchema();
      } catch (e) {
        addColumnError.value = e.message || "Add column failed";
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
        type: col.type || columnDataTypes.value[0] || "VARCHAR(255)",
        null: !!col.null,
        default: col.default ?? "",
        collation: col.collation ?? "",
        comment: col.comment ?? ""
      };
      editColumnOpen.value = true;
    }
    async function submitEditColumn() {
      if (!config.value || !selectedTable.value || !editColumnName.value) return;
      editColumnLoading.value = true;
      editColumnError.value = null;
      try {
        await api.db.alterColumn(config.value, selectedTable.value, editColumnName.value, {
          newName: editColumnForm.value.newName?.trim() || void 0,
          type: editColumnForm.value.type,
          null: editColumnForm.value.null,
          default: editColumnForm.value.default || void 0,
          collation: editColumnForm.value.collation || void 0,
          comment: editColumnForm.value.comment || void 0
        });
        editColumnOpen.value = false;
        showToast("Column updated");
        loadColumnsDetailed();
        loadSchema();
      } catch (e) {
        editColumnError.value = e.message || "Update failed";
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
        showToast("Column dropped");
        loadColumnsDetailed();
        loadSchema();
      } catch (e) {
        dropColumnError.value = e.message || "Drop failed";
      } finally {
        dropColumnLoading.value = false;
      }
    }
    async function loadDbOptions() {
      if (!config.value) return;
      dbOptionsLoading.value = true;
      dbOptionsError.value = null;
      try {
        const opts = await api.db.databaseOptions(config.value);
        dbOptionsForm.value = { charset: opts?.charset ?? "", collation: opts?.collation ?? "", encoding: opts?.encoding ?? "" };
        const [chars, cols] = await Promise.all([
          api.db.charsets(config.value),
          api.db.collations(config.value)
        ]);
        charsets.value = chars || [];
        collationsForDb.value = cols || [];
      } catch (e) {
        dbOptionsError.value = e.message || "Load failed";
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
          charset: dbOptionsForm.value.charset || void 0,
          collation: dbOptionsForm.value.collation || void 0
        });
        showToast("Database options saved");
        loadDbOptions();
      } catch (e) {
        dbOptionsError.value = e.message || "Save failed";
      } finally {
        dbOptionsSaving.value = false;
      }
    }
    onMounted(async () => {
      await loadConnection();
      if (connection.value) {
        loadSchema();
        loadCollationsAndTypes();
      }
    });
    watch(() => route.params.id, loadConnection);
    watch([activeTab, selectedTable], () => {
      if (activeTab.value === "structure" && config.value) {
        if (selectedTable.value) {
          loadTableOptions();
          loadColumnsDetailed();
        }
        if (!columnDataTypes.value.length) loadCollationsAndTypes();
      }
    });
    watch(activeTab, (tab) => {
      if (tab === "settings" && config.value) loadDbOptions();
    });
    return (_ctx, _cache) => {
      const _component_router_link = resolveComponent("router-link");
      return openBlock(), createElementBlock("div", _hoisted_1, [
        createBaseVNode("header", _hoisted_2, [
          createBaseVNode("div", _hoisted_3, [
            createVNode(_component_router_link, {
              to: "/",
              class: "db-btn-ghost shrink-0"
            }, {
              default: withCtx(() => [..._cache[37] || (_cache[37] = [
                createTextVNode("← Back", -1)
              ])]),
              _: 1
            }),
            createBaseVNode("h1", _hoisted_4, toDisplayString(connection.value?.name), 1),
            createBaseVNode("span", _hoisted_5, toDisplayString(connection.value?.driver), 1)
          ]),
          createBaseVNode("div", _hoisted_6, [
            createBaseVNode("button", {
              type: "button",
              class: "db-btn-ghost text-sm",
              onClick: _cache[0] || (_cache[0] = ($event) => restoreOpen.value = true)
            }, "Restore"),
            createBaseVNode("button", {
              type: "button",
              class: "db-btn-ghost text-sm",
              disabled: backupLoading.value,
              onClick: doBackup
            }, toDisplayString(backupLoading.value ? "Backing up…" : "Backup"), 9, _hoisted_7),
            createBaseVNode("button", {
              type: "button",
              class: "db-btn-ghost text-sm",
              disabled: testLoading.value,
              onClick: testConn
            }, toDisplayString(testLoading.value ? "Testing…" : "Test"), 9, _hoisted_8),
            testResult.value === true ? (openBlock(), createElementBlock("span", _hoisted_9, "✓ Connected")) : createCommentVNode("", true),
            testResult.value === false ? (openBlock(), createElementBlock("span", _hoisted_10, "Failed")) : createCommentVNode("", true)
          ])
        ]),
        createBaseVNode("div", _hoisted_11, [
          createBaseVNode("aside", _hoisted_12, [
            createBaseVNode("div", _hoisted_13, [
              _cache[38] || (_cache[38] = createBaseVNode("span", { class: "text-xs font-semibold uppercase text-app-muted" }, "Schema", -1)),
              createBaseVNode("button", {
                type: "button",
                class: "text-xs text-app-accent hover:underline",
                disabled: schemaLoading.value,
                onClick: loadSchema
              }, toDisplayString(schemaLoading.value ? "…" : "Refresh"), 9, _hoisted_14)
            ]),
            schemaError.value ? (openBlock(), createElementBlock("p", _hoisted_15, toDisplayString(schemaError.value), 1)) : (openBlock(), createElementBlock("ul", _hoisted_16, [
              (openBlock(true), createElementBlock(Fragment, null, renderList(schemaWithRels.value.tables, (info, tableName) => {
                return openBlock(), createElementBlock("li", { key: tableName }, [
                  createBaseVNode("button", {
                    type: "button",
                    class: normalizeClass(["w-full rounded-lg px-2 py-1.5 text-left text-sm transition-colors hover:bg-app-panel", selectedTable.value === tableName ? "bg-app-accent/15 text-app-accent" : "text-app-text"]),
                    onClick: ($event) => selectTable(tableName)
                  }, toDisplayString(tableName), 11, _hoisted_17)
                ]);
              }), 128)),
              Object.keys(schemaWithRels.value.tables).length === 0 && !schemaLoading.value ? (openBlock(), createElementBlock("li", _hoisted_18, "No tables")) : createCommentVNode("", true)
            ]))
          ]),
          createBaseVNode("main", _hoisted_19, [
            createBaseVNode("div", _hoisted_20, [
              (openBlock(), createElementBlock(Fragment, null, renderList([{ k: "query", l: "Query" }, { k: "data", l: "Data" }, { k: "structure", l: "Structure" }, { k: "er", l: "ER Diagram" }, { k: "settings", l: "Settings" }], (tab) => {
                return createBaseVNode("button", {
                  key: tab.k,
                  type: "button",
                  class: normalizeClass(["rounded-lg px-4 py-2.5 text-sm font-semibold transition-colors", activeTab.value === tab.k ? "bg-app-accent/20 text-app-accent" : "text-app-muted hover:bg-app-panel hover:text-app-text"]),
                  onClick: ($event) => activeTab.value = tab.k
                }, toDisplayString(tab.l), 11, _hoisted_21);
              }), 64))
            ]),
            activeTab.value === "query" ? (openBlock(), createElementBlock(Fragment, { key: 0 }, [
              createBaseVNode("div", _hoisted_22, [
                createBaseVNode("div", _hoisted_23, [
                  withDirectives(createBaseVNode("textarea", {
                    "onUpdate:modelValue": _cache[1] || (_cache[1] = ($event) => querySql.value = $event),
                    class: "db-input font-mono min-h-[100px] w-full resize-y text-sm",
                    placeholder: "SELECT * FROM ...",
                    spellcheck: "false",
                    onKeydown: [
                      withKeys(withModifiers(runQuery, ["ctrl"]), ["enter"]),
                      withKeys(withModifiers(runQuery, ["meta"]), ["enter"])
                    ]
                  }, null, 40, _hoisted_24), [
                    [vModelText, querySql.value]
                  ]),
                  createBaseVNode("div", _hoisted_25, [
                    createBaseVNode("button", {
                      type: "button",
                      class: "rounded-xl bg-app-accent px-4 py-2 text-sm font-medium text-white hover:bg-app-accent/90",
                      disabled: queryLoading.value,
                      onClick: runQuery
                    }, toDisplayString(queryLoading.value ? "Running…" : "Run"), 9, _hoisted_26),
                    createBaseVNode("button", {
                      type: "button",
                      class: "db-btn-ghost text-sm",
                      onClick: openAiPanel
                    }, toDisplayString(aiPanelOpen.value ? "Close AI" : "Generate SQL"), 1)
                  ])
                ]),
                queryHistory.value.length > 0 ? (openBlock(), createElementBlock("div", _hoisted_27, [
                  (openBlock(true), createElementBlock(Fragment, null, renderList(queryHistory.value.slice(0, 8), (sql, idx) => {
                    return openBlock(), createElementBlock("button", {
                      key: idx,
                      type: "button",
                      class: "max-w-[200px] truncate rounded border border-app-border bg-app-panel px-2 py-1 text-xs text-app-muted hover:bg-app-border",
                      title: sql,
                      onClick: ($event) => runHistoryQuery(sql)
                    }, toDisplayString(sql.replace(/\s+/g, " ").slice(0, 30)) + "… ", 9, _hoisted_28);
                  }), 128))
                ])) : createCommentVNode("", true),
                aiPanelOpen.value ? (openBlock(), createElementBlock("div", _hoisted_29, [
                  withDirectives(createBaseVNode("input", {
                    "onUpdate:modelValue": _cache[2] || (_cache[2] = ($event) => aiPrompt.value = $event),
                    type: "text",
                    class: "db-input flex-1",
                    placeholder: "e.g. show all users, count orders",
                    onKeydown: withKeys(generateAi, ["enter"])
                  }, null, 544), [
                    [vModelText, aiPrompt.value]
                  ]),
                  createBaseVNode("button", {
                    type: "button",
                    class: "rounded-lg bg-app-accent px-4 py-2 text-sm text-white",
                    disabled: aiLoading.value,
                    onClick: generateAi
                  }, toDisplayString(aiLoading.value ? "…" : "Generate"), 9, _hoisted_30)
                ])) : createCommentVNode("", true),
                queryError.value ? (openBlock(), createElementBlock("p", _hoisted_31, toDisplayString(queryError.value), 1)) : createCommentVNode("", true)
              ]),
              selectedTable.value && tableData.value.columns?.length ? (openBlock(), createElementBlock("div", _hoisted_32, [
                createBaseVNode("button", {
                  type: "button",
                  class: "db-btn-ghost text-sm",
                  disabled: exportLoading.value,
                  onClick: exportTableCsv
                }, toDisplayString(exportLoading.value ? "…" : "Export CSV"), 9, _hoisted_33),
                createBaseVNode("button", {
                  type: "button",
                  class: "rounded-lg bg-app-accent/15 px-3 py-1.5 text-sm font-medium text-app-accent hover:bg-app-accent/25",
                  onClick: openAddRow
                }, "+ Add row")
              ])) : createCommentVNode("", true),
              createBaseVNode("div", _hoisted_34, [
                tableError.value && !addRowOpen.value ? (openBlock(), createElementBlock("p", _hoisted_35, toDisplayString(tableError.value), 1)) : createCommentVNode("", true),
                !displayColumns.value?.length && !queryLoading.value && !tableLoading.value ? (openBlock(), createElementBlock("p", _hoisted_36, "Run a query or select a table to view data.")) : (openBlock(), createElementBlock("div", _hoisted_37, [
                  createBaseVNode("table", _hoisted_38, [
                    createBaseVNode("thead", null, [
                      createBaseVNode("tr", null, [
                        (openBlock(true), createElementBlock(Fragment, null, renderList(displayColumns.value, (col) => {
                          return openBlock(), createElementBlock("th", {
                            key: col,
                            class: "border border-app-border bg-app-panel px-3 py-2 text-left font-medium text-app-text"
                          }, toDisplayString(col), 1);
                        }), 128)),
                        resultsAreEditable.value ? (openBlock(), createElementBlock("th", _hoisted_39, "Actions")) : createCommentVNode("", true)
                      ])
                    ]),
                    createBaseVNode("tbody", null, [
                      (openBlock(true), createElementBlock(Fragment, null, renderList(displayData.value, (row, i) => {
                        return openBlock(), createElementBlock("tr", {
                          key: i,
                          class: "border-b border-app-border hover:bg-app-panel/50"
                        }, [
                          (openBlock(true), createElementBlock(Fragment, null, renderList(displayColumns.value, (col) => {
                            return openBlock(), createElementBlock("td", {
                              key: col,
                              class: "px-3 py-2 text-app-text"
                            }, [
                              resultsAreEditable.value && editingCell.value?.rowIndex === i && editingCell.value?.col === col ? withDirectives((openBlock(), createElementBlock("input", {
                                key: 0,
                                "onUpdate:modelValue": _cache[3] || (_cache[3] = ($event) => editValue.value = $event),
                                class: "db-input w-full py-1 text-sm",
                                onKeydown: [
                                  withKeys(saveEdit, ["enter"]),
                                  withKeys(cancelEdit, ["esc"])
                                ]
                              }, null, 544)), [
                                [vModelText, editValue.value]
                              ]) : (openBlock(), createElementBlock(Fragment, { key: 1 }, [
                                resultsAreEditable.value && primaryKey.value.length ? (openBlock(), createElementBlock("span", {
                                  key: 0,
                                  class: "cursor-pointer rounded px-1 hover:bg-app-accent/15",
                                  onDblclick: ($event) => startEdit(i, col)
                                }, toDisplayString(formatCell(row[col])), 41, _hoisted_40)) : (openBlock(), createElementBlock("span", _hoisted_41, toDisplayString(formatCell(row[col])), 1))
                              ], 64))
                            ]);
                          }), 128)),
                          resultsAreEditable.value ? (openBlock(), createElementBlock("td", _hoisted_42, [
                            createBaseVNode("button", {
                              type: "button",
                              class: "text-app-danger hover:underline text-xs",
                              onClick: ($event) => deleteRow(row)
                            }, "Delete", 8, _hoisted_43)
                          ])) : createCommentVNode("", true)
                        ]);
                      }), 128))
                    ])
                  ]),
                  createBaseVNode("p", _hoisted_44, [
                    createTextVNode(toDisplayString(displayData.value?.length ?? 0) + " row(s) ", 1),
                    queryResult.value.affected != null && queryResult.value.affected !== displayData.value?.length ? (openBlock(), createElementBlock("span", _hoisted_45, " · " + toDisplayString(queryResult.value.affected) + " affected", 1)) : createCommentVNode("", true)
                  ])
                ]))
              ])
            ], 64)) : createCommentVNode("", true),
            activeTab.value === "data" ? (openBlock(), createElementBlock(Fragment, { key: 1 }, [
              !selectedTable.value ? (openBlock(), createElementBlock("div", _hoisted_46, " Select a table from the schema to view and edit data. ")) : (openBlock(), createElementBlock("div", _hoisted_47, [
                createBaseVNode("div", _hoisted_48, [
                  createBaseVNode("span", _hoisted_49, "Table: " + toDisplayString(selectedTable.value), 1),
                  createBaseVNode("div", _hoisted_50, [
                    createBaseVNode("button", {
                      type: "button",
                      class: "db-btn-ghost text-sm",
                      disabled: exportLoading.value,
                      onClick: exportTableCsv
                    }, toDisplayString(exportLoading.value ? "…" : "Export CSV"), 9, _hoisted_51),
                    createBaseVNode("button", {
                      type: "button",
                      class: "rounded-lg bg-app-accent/15 px-3 py-1.5 text-sm font-medium text-app-accent hover:bg-app-accent/25",
                      onClick: openAddRow
                    }, "+ Add row"),
                    createBaseVNode("button", {
                      type: "button",
                      class: "db-btn-ghost text-sm",
                      onClick: _cache[4] || (_cache[4] = ($event) => loadTable(selectedTable.value))
                    }, "Refresh")
                  ])
                ]),
                tableError.value ? (openBlock(), createElementBlock("p", _hoisted_52, toDisplayString(tableError.value), 1)) : createCommentVNode("", true),
                createBaseVNode("div", _hoisted_53, [
                  tableData.value.columns?.length ? (openBlock(), createElementBlock("table", _hoisted_54, [
                    createBaseVNode("thead", null, [
                      createBaseVNode("tr", null, [
                        (openBlock(true), createElementBlock(Fragment, null, renderList(tableData.value.columns, (col) => {
                          return openBlock(), createElementBlock("th", {
                            key: col,
                            class: "border border-app-border bg-app-panel px-3 py-2 text-left font-medium text-app-text"
                          }, toDisplayString(col), 1);
                        }), 128)),
                        _cache[39] || (_cache[39] = createBaseVNode("th", { class: "border border-app-border bg-app-panel px-3 py-2 w-20 text-app-text" }, "Actions", -1))
                      ])
                    ]),
                    createBaseVNode("tbody", null, [
                      (openBlock(true), createElementBlock(Fragment, null, renderList(tableData.value.data, (row, i) => {
                        return openBlock(), createElementBlock("tr", {
                          key: i,
                          class: "border-b border-app-border hover:bg-app-panel/50"
                        }, [
                          (openBlock(true), createElementBlock(Fragment, null, renderList(tableData.value.columns, (col) => {
                            return openBlock(), createElementBlock("td", {
                              key: col,
                              class: "px-3 py-2 text-app-text"
                            }, [
                              editingCell.value?.rowIndex === i && editingCell.value?.col === col ? withDirectives((openBlock(), createElementBlock("input", {
                                key: 0,
                                "onUpdate:modelValue": _cache[5] || (_cache[5] = ($event) => editValue.value = $event),
                                class: "db-input w-full py-1 text-sm",
                                onKeydown: [
                                  withKeys(saveEdit, ["enter"]),
                                  withKeys(cancelEdit, ["esc"])
                                ]
                              }, null, 544)), [
                                [vModelText, editValue.value]
                              ]) : (openBlock(), createElementBlock("span", {
                                key: 1,
                                class: "cursor-pointer rounded px-1 hover:bg-app-accent/15",
                                onDblclick: ($event) => primaryKey.value.length ? startEdit(i, col) : null
                              }, toDisplayString(formatCell(row[col])), 41, _hoisted_55))
                            ]);
                          }), 128)),
                          createBaseVNode("td", _hoisted_56, [
                            createBaseVNode("button", {
                              type: "button",
                              class: "text-xs text-app-danger hover:underline",
                              disabled: !primaryKey.value.length,
                              onClick: ($event) => deleteRow(row)
                            }, "Delete", 8, _hoisted_57)
                          ])
                        ]);
                      }), 128))
                    ])
                  ])) : createCommentVNode("", true),
                  tableLoading.value ? (openBlock(), createElementBlock("p", _hoisted_58, "Loading…")) : !tableData.value.data?.length ? (openBlock(), createElementBlock("p", _hoisted_59, "No rows.")) : createCommentVNode("", true)
                ])
              ]))
            ], 64)) : createCommentVNode("", true),
            activeTab.value === "structure" ? (openBlock(), createElementBlock(Fragment, { key: 2 }, [
              !selectedTable.value ? (openBlock(), createElementBlock("div", _hoisted_60, " Select a table from the schema to view its structure. ")) : (openBlock(), createElementBlock("div", _hoisted_61, [
                createBaseVNode("div", _hoisted_62, [
                  _cache[46] || (_cache[46] = createBaseVNode("h3", { class: "text-sm font-bold uppercase tracking-wider text-app-muted mb-4" }, "Table options", -1)),
                  tableOptionsLoading.value ? (openBlock(), createElementBlock("div", _hoisted_63, "Loading…")) : (openBlock(), createElementBlock(Fragment, { key: 1 }, [
                    createBaseVNode("div", _hoisted_64, [
                      createBaseVNode("div", null, [
                        _cache[40] || (_cache[40] = createBaseVNode("label", { class: "mb-1 block text-xs font-medium text-app-muted" }, "Table name", -1)),
                        withDirectives(createBaseVNode("input", {
                          "onUpdate:modelValue": _cache[6] || (_cache[6] = ($event) => alterTableForm.value.name = $event),
                          type: "text",
                          class: "db-input w-full"
                        }, null, 512), [
                          [vModelText, alterTableForm.value.name]
                        ])
                      ]),
                      collations.value.length ? (openBlock(), createElementBlock("div", _hoisted_65, [
                        _cache[42] || (_cache[42] = createBaseVNode("label", { class: "mb-1 block text-xs font-medium text-app-muted" }, "Collation", -1)),
                        withDirectives(createBaseVNode("select", {
                          "onUpdate:modelValue": _cache[7] || (_cache[7] = ($event) => alterTableForm.value.collation = $event),
                          class: "db-input w-full"
                        }, [
                          _cache[41] || (_cache[41] = createBaseVNode("option", { value: "" }, "Default", -1)),
                          (openBlock(true), createElementBlock(Fragment, null, renderList(collations.value, (col) => {
                            return openBlock(), createElementBlock("option", {
                              key: col,
                              value: col
                            }, toDisplayString(col), 9, _hoisted_66);
                          }), 128))
                        ], 512), [
                          [vModelSelect, alterTableForm.value.collation]
                        ])
                      ])) : createCommentVNode("", true),
                      connection.value?.driver === "mysql" || connection.value?.driver === "mariadb" ? (openBlock(), createElementBlock("div", _hoisted_67, [
                        _cache[44] || (_cache[44] = createBaseVNode("label", { class: "mb-1 block text-xs font-medium text-app-muted" }, "Engine", -1)),
                        withDirectives(createBaseVNode("select", {
                          "onUpdate:modelValue": _cache[8] || (_cache[8] = ($event) => alterTableForm.value.engine = $event),
                          class: "db-input w-full"
                        }, [..._cache[43] || (_cache[43] = [
                          createBaseVNode("option", { value: "InnoDB" }, "InnoDB", -1),
                          createBaseVNode("option", { value: "MyISAM" }, "MyISAM", -1),
                          createBaseVNode("option", { value: "MEMORY" }, "MEMORY", -1),
                          createBaseVNode("option", { value: "CSV" }, "CSV", -1)
                        ])], 512), [
                          [vModelSelect, alterTableForm.value.engine]
                        ])
                      ])) : createCommentVNode("", true),
                      connection.value?.driver === "mysql" || connection.value?.driver === "mariadb" ? (openBlock(), createElementBlock("div", _hoisted_68, [
                        _cache[45] || (_cache[45] = createBaseVNode("label", { class: "mb-1 block text-xs font-medium text-app-muted" }, "Comment", -1)),
                        withDirectives(createBaseVNode("input", {
                          "onUpdate:modelValue": _cache[9] || (_cache[9] = ($event) => alterTableForm.value.comment = $event),
                          type: "text",
                          class: "db-input w-full"
                        }, null, 512), [
                          [vModelText, alterTableForm.value.comment]
                        ])
                      ])) : createCommentVNode("", true)
                    ]),
                    alterTableError.value ? (openBlock(), createElementBlock("p", _hoisted_69, toDisplayString(alterTableError.value), 1)) : createCommentVNode("", true),
                    createBaseVNode("div", _hoisted_70, [
                      createBaseVNode("button", {
                        type: "button",
                        class: "rounded-xl bg-app-accent px-4 py-2 text-sm font-medium text-white hover:bg-app-accent/90",
                        disabled: alterTableLoading.value,
                        onClick: saveTableOptions
                      }, toDisplayString(alterTableLoading.value ? "…" : "Save table options"), 9, _hoisted_71),
                      createBaseVNode("button", {
                        type: "button",
                        class: "db-btn-ghost text-app-danger hover:bg-app-danger/10",
                        onClick: _cache[10] || (_cache[10] = ($event) => dropTableModalOpen.value = true)
                      }, "Drop table")
                    ])
                  ], 64))
                ]),
                createBaseVNode("div", _hoisted_72, [
                  createBaseVNode("div", { class: "flex items-center justify-between mb-4" }, [
                    _cache[47] || (_cache[47] = createBaseVNode("h3", { class: "text-sm font-bold uppercase tracking-wider text-app-muted" }, "Columns", -1)),
                    createBaseVNode("button", {
                      type: "button",
                      class: "rounded-lg bg-app-accent/15 px-3 py-1.5 text-sm font-medium text-app-accent hover:bg-app-accent/25",
                      onClick: openAddColumnModal
                    }, "+ Add column")
                  ]),
                  columnsLoading.value ? (openBlock(), createElementBlock("p", _hoisted_73, "Loading…")) : (openBlock(), createElementBlock("table", _hoisted_74, [
                    createBaseVNode("thead", null, [
                      createBaseVNode("tr", null, [
                        _cache[48] || (_cache[48] = createBaseVNode("th", { class: "border border-app-border bg-app-panel px-3 py-2 text-left font-medium text-app-text" }, "Name", -1)),
                        _cache[49] || (_cache[49] = createBaseVNode("th", { class: "border border-app-border bg-app-panel px-3 py-2 text-left font-medium text-app-text" }, "Type", -1)),
                        _cache[50] || (_cache[50] = createBaseVNode("th", { class: "border border-app-border bg-app-panel px-3 py-2 text-left font-medium text-app-text" }, "Null", -1)),
                        _cache[51] || (_cache[51] = createBaseVNode("th", { class: "border border-app-border bg-app-panel px-3 py-2 text-left font-medium text-app-text" }, "Key", -1)),
                        collations.value.length ? (openBlock(), createElementBlock("th", _hoisted_75, "Collation")) : createCommentVNode("", true),
                        _cache[52] || (_cache[52] = createBaseVNode("th", { class: "border border-app-border bg-app-panel px-3 py-2 w-28 text-app-text" }, "Actions", -1))
                      ])
                    ]),
                    createBaseVNode("tbody", null, [
                      (openBlock(true), createElementBlock(Fragment, null, renderList(columnsDetailed.value.length ? columnsDetailed.value : currentStructure.value?.columns || [], (c, i) => {
                        return openBlock(), createElementBlock("tr", {
                          key: c.name,
                          class: normalizeClass(["border-b border-app-border", i % 2 === 0 ? "bg-app-card/30" : ""])
                        }, [
                          createBaseVNode("td", _hoisted_76, toDisplayString(c.name), 1),
                          createBaseVNode("td", _hoisted_77, toDisplayString(c.type), 1),
                          createBaseVNode("td", _hoisted_78, toDisplayString(c.null ? "YES" : "NO"), 1),
                          createBaseVNode("td", _hoisted_79, toDisplayString(c.key || "—"), 1),
                          collations.value.length ? (openBlock(), createElementBlock("td", _hoisted_80, toDisplayString(c.collation || "—"), 1)) : createCommentVNode("", true),
                          createBaseVNode("td", _hoisted_81, [
                            createBaseVNode("button", {
                              type: "button",
                              class: "text-xs text-app-accent hover:underline",
                              onClick: ($event) => openEditColumnModal(c)
                            }, "Edit", 8, _hoisted_82),
                            _cache[53] || (_cache[53] = createBaseVNode("span", { class: "mx-1 text-app-muted" }, "·", -1)),
                            createBaseVNode("button", {
                              type: "button",
                              class: "text-xs text-app-danger hover:underline",
                              onClick: ($event) => openDropColumnModal(c.name)
                            }, "Drop", 8, _hoisted_83)
                          ])
                        ], 2);
                      }), 128))
                    ])
                  ]))
                ])
              ]))
            ], 64)) : createCommentVNode("", true),
            activeTab.value === "er" ? (openBlock(), createElementBlock("div", _hoisted_84, [
              createVNode(_sfc_main$1, {
                tables: schemaWithRels.value.tables,
                relationships: schemaWithRels.value.relationships
              }, null, 8, ["tables", "relationships"])
            ])) : createCommentVNode("", true),
            activeTab.value === "settings" ? (openBlock(), createElementBlock("div", _hoisted_85, [
              createBaseVNode("div", _hoisted_86, [
                _cache[58] || (_cache[58] = createBaseVNode("h3", { class: "text-sm font-bold uppercase tracking-wider text-app-muted mb-4" }, "Database options", -1)),
                dbOptionsLoading.value ? (openBlock(), createElementBlock("div", _hoisted_87, "Loading…")) : (openBlock(), createElementBlock(Fragment, { key: 1 }, [
                  charsets.value.length || collationsForDb.value.length ? (openBlock(), createElementBlock("div", _hoisted_88, [
                    charsets.value.length ? (openBlock(), createElementBlock("div", _hoisted_89, [
                      _cache[55] || (_cache[55] = createBaseVNode("label", { class: "mb-1 block text-xs font-medium text-app-muted" }, "Charset", -1)),
                      withDirectives(createBaseVNode("select", {
                        "onUpdate:modelValue": _cache[11] || (_cache[11] = ($event) => dbOptionsForm.value.charset = $event),
                        class: "db-input w-full"
                      }, [
                        _cache[54] || (_cache[54] = createBaseVNode("option", { value: "" }, "Default", -1)),
                        (openBlock(true), createElementBlock(Fragment, null, renderList(charsets.value, (ch) => {
                          return openBlock(), createElementBlock("option", {
                            key: ch,
                            value: ch
                          }, toDisplayString(ch), 9, _hoisted_90);
                        }), 128))
                      ], 512), [
                        [vModelSelect, dbOptionsForm.value.charset]
                      ])
                    ])) : createCommentVNode("", true),
                    collationsForDb.value.length ? (openBlock(), createElementBlock("div", _hoisted_91, [
                      _cache[57] || (_cache[57] = createBaseVNode("label", { class: "mb-1 block text-xs font-medium text-app-muted" }, "Collation", -1)),
                      withDirectives(createBaseVNode("select", {
                        "onUpdate:modelValue": _cache[12] || (_cache[12] = ($event) => dbOptionsForm.value.collation = $event),
                        class: "db-input w-full"
                      }, [
                        _cache[56] || (_cache[56] = createBaseVNode("option", { value: "" }, "Default", -1)),
                        (openBlock(true), createElementBlock(Fragment, null, renderList(collationsForDb.value, (col) => {
                          return openBlock(), createElementBlock("option", {
                            key: col,
                            value: col
                          }, toDisplayString(col), 9, _hoisted_92);
                        }), 128))
                      ], 512), [
                        [vModelSelect, dbOptionsForm.value.collation]
                      ])
                    ])) : createCommentVNode("", true)
                  ])) : createCommentVNode("", true),
                  connection.value?.driver === "pgsql" ? (openBlock(), createElementBlock("p", _hoisted_93, "Encoding: " + toDisplayString(dbOptionsForm.value.encoding || "—"), 1)) : createCommentVNode("", true),
                  dbOptionsError.value ? (openBlock(), createElementBlock("p", _hoisted_94, toDisplayString(dbOptionsError.value), 1)) : createCommentVNode("", true),
                  charsets.value.length || collationsForDb.value.length ? (openBlock(), createElementBlock("button", {
                    key: 3,
                    type: "button",
                    class: "mt-4 rounded-xl bg-app-accent px-4 py-2 text-sm font-medium text-white hover:bg-app-accent/90",
                    disabled: dbOptionsSaving.value,
                    onClick: saveDatabaseOptions
                  }, toDisplayString(dbOptionsSaving.value ? "…" : "Save database options"), 9, _hoisted_95)) : (openBlock(), createElementBlock("p", _hoisted_96, "Database options (charset/collation) are not editable for this driver."))
                ], 64))
              ])
            ])) : createCommentVNode("", true)
          ])
        ]),
        addRowOpen.value ? (openBlock(), createElementBlock("div", {
          key: 0,
          class: "fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4",
          onClick: _cache[14] || (_cache[14] = withModifiers(($event) => addRowOpen.value = false, ["self"]))
        }, [
          createBaseVNode("div", _hoisted_97, [
            _cache[59] || (_cache[59] = createBaseVNode("h3", { class: "text-lg font-semibold text-app-text" }, "Add row", -1)),
            createBaseVNode("div", _hoisted_98, [
              (openBlock(true), createElementBlock(Fragment, null, renderList(tableData.value.columns, (col) => {
                return openBlock(), createElementBlock("div", {
                  key: col,
                  class: "flex items-center gap-2"
                }, [
                  createBaseVNode("label", _hoisted_99, toDisplayString(col), 1),
                  withDirectives(createBaseVNode("input", {
                    "onUpdate:modelValue": ($event) => newRow.value[col] = $event,
                    type: "text",
                    class: "db-input flex-1 py-1.5 text-sm"
                  }, null, 8, _hoisted_100), [
                    [vModelText, newRow.value[col]]
                  ])
                ]);
              }), 128))
            ]),
            tableError.value ? (openBlock(), createElementBlock("p", _hoisted_101, toDisplayString(tableError.value), 1)) : createCommentVNode("", true),
            createBaseVNode("div", _hoisted_102, [
              createBaseVNode("button", {
                type: "button",
                class: "rounded-xl bg-app-accent px-4 py-2 text-sm font-medium text-white hover:bg-app-accent/90",
                disabled: addRowLoading.value,
                onClick: submitAddRow
              }, toDisplayString(addRowLoading.value ? "…" : "Insert"), 9, _hoisted_103),
              createBaseVNode("button", {
                type: "button",
                class: "db-btn-ghost",
                onClick: _cache[13] || (_cache[13] = ($event) => addRowOpen.value = false)
              }, "Cancel")
            ])
          ])
        ])) : createCommentVNode("", true),
        restoreOpen.value ? (openBlock(), createElementBlock("div", {
          key: 1,
          class: "fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4",
          onClick: _cache[16] || (_cache[16] = withModifiers(($event) => restoreOpen.value = false, ["self"]))
        }, [
          createBaseVNode("div", _hoisted_104, [
            _cache[60] || (_cache[60] = createBaseVNode("h3", { class: "text-lg font-semibold text-app-text" }, "Restore SQL", -1)),
            _cache[61] || (_cache[61] = createBaseVNode("p", { class: "mt-1 text-sm text-app-muted" }, "Paste SQL to run (e.g. from a backup). This will execute the statements.", -1)),
            withDirectives(createBaseVNode("textarea", {
              "onUpdate:modelValue": _cache[15] || (_cache[15] = ($event) => restoreSql.value = $event),
              class: "db-input mt-4 min-h-[200px] w-full font-mono text-sm",
              placeholder: "INSERT INTO ..."
            }, null, 512), [
              [vModelText, restoreSql.value]
            ]),
            restoreError.value ? (openBlock(), createElementBlock("p", _hoisted_105, toDisplayString(restoreError.value), 1)) : createCommentVNode("", true),
            restoreResult.value ? (openBlock(), createElementBlock("p", _hoisted_106, toDisplayString(restoreResult.value), 1)) : createCommentVNode("", true),
            createBaseVNode("div", _hoisted_107, [
              createBaseVNode("button", {
                type: "button",
                class: "rounded-xl bg-app-accent px-4 py-2 text-sm font-medium text-white hover:bg-app-accent/90",
                disabled: restoreLoading.value,
                onClick: submitRestore
              }, toDisplayString(restoreLoading.value ? "…" : "Run"), 9, _hoisted_108),
              createBaseVNode("button", {
                type: "button",
                class: "db-btn-ghost",
                onClick: closeRestore
              }, "Cancel")
            ])
          ])
        ])) : createCommentVNode("", true),
        dropTableModalOpen.value ? (openBlock(), createElementBlock("div", {
          key: 2,
          class: "fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4",
          onClick: _cache[18] || (_cache[18] = withModifiers(($event) => dropTableModalOpen.value = false, ["self"]))
        }, [
          createBaseVNode("div", _hoisted_109, [
            _cache[64] || (_cache[64] = createBaseVNode("h3", { class: "text-lg font-semibold text-app-text" }, "Drop table", -1)),
            createBaseVNode("p", _hoisted_110, [
              _cache[62] || (_cache[62] = createTextVNode("Drop table ", -1)),
              createBaseVNode("strong", null, toDisplayString(selectedTable.value), 1),
              _cache[63] || (_cache[63] = createTextVNode("? This cannot be undone.", -1))
            ]),
            dropTableError.value ? (openBlock(), createElementBlock("p", _hoisted_111, toDisplayString(dropTableError.value), 1)) : createCommentVNode("", true),
            createBaseVNode("div", _hoisted_112, [
              createBaseVNode("button", {
                type: "button",
                class: "rounded-xl bg-app-danger px-4 py-2 text-sm font-medium text-white hover:bg-app-danger/90",
                disabled: dropTableLoading.value,
                onClick: confirmDropTable
              }, toDisplayString(dropTableLoading.value ? "…" : "Drop"), 9, _hoisted_113),
              createBaseVNode("button", {
                type: "button",
                class: "db-btn-ghost",
                onClick: _cache[17] || (_cache[17] = ($event) => dropTableModalOpen.value = false)
              }, "Cancel")
            ])
          ])
        ])) : createCommentVNode("", true),
        addColumnOpen.value ? (openBlock(), createElementBlock("div", {
          key: 3,
          class: "fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4",
          onClick: _cache[26] || (_cache[26] = withModifiers(($event) => addColumnOpen.value = false, ["self"]))
        }, [
          createBaseVNode("div", _hoisted_114, [
            _cache[71] || (_cache[71] = createBaseVNode("h3", { class: "text-lg font-semibold text-app-text" }, "Add column", -1)),
            createBaseVNode("div", _hoisted_115, [
              createBaseVNode("div", null, [
                _cache[65] || (_cache[65] = createBaseVNode("label", { class: "mb-1 block text-xs font-medium text-app-muted" }, "Name", -1)),
                withDirectives(createBaseVNode("input", {
                  "onUpdate:modelValue": _cache[19] || (_cache[19] = ($event) => addColumnForm.value.name = $event),
                  type: "text",
                  class: "db-input w-full"
                }, null, 512), [
                  [vModelText, addColumnForm.value.name]
                ])
              ]),
              createBaseVNode("div", null, [
                createBaseVNode("label", _hoisted_116, "Type (" + toDisplayString(connection.value?.driver || "db") + ")", 1),
                withDirectives(createBaseVNode("select", {
                  "onUpdate:modelValue": _cache[20] || (_cache[20] = ($event) => addColumnForm.value.type = $event),
                  class: "db-input w-full"
                }, [
                  (openBlock(true), createElementBlock(Fragment, null, renderList(addColumnTypeOptions.value, (t) => {
                    return openBlock(), createElementBlock("option", {
                      key: t,
                      value: t
                    }, toDisplayString(t), 9, _hoisted_117);
                  }), 128))
                ], 512), [
                  [vModelSelect, addColumnForm.value.type]
                ]),
                !addColumnTypeOptions.value.length ? (openBlock(), createElementBlock("p", _hoisted_118, "Loading types…")) : createCommentVNode("", true)
              ]),
              createBaseVNode("div", _hoisted_119, [
                withDirectives(createBaseVNode("input", {
                  id: "add-null",
                  "onUpdate:modelValue": _cache[21] || (_cache[21] = ($event) => addColumnForm.value.null = $event),
                  type: "checkbox",
                  class: "rounded"
                }, null, 512), [
                  [vModelCheckbox, addColumnForm.value.null]
                ]),
                _cache[66] || (_cache[66] = createBaseVNode("label", {
                  for: "add-null",
                  class: "text-sm text-app-muted"
                }, "Allow NULL", -1))
              ]),
              createBaseVNode("div", null, [
                _cache[67] || (_cache[67] = createBaseVNode("label", { class: "mb-1 block text-xs font-medium text-app-muted" }, "Default (optional)", -1)),
                withDirectives(createBaseVNode("input", {
                  "onUpdate:modelValue": _cache[22] || (_cache[22] = ($event) => addColumnForm.value.default = $event),
                  type: "text",
                  class: "db-input w-full"
                }, null, 512), [
                  [vModelText, addColumnForm.value.default]
                ])
              ]),
              collations.value.length ? (openBlock(), createElementBlock("div", _hoisted_120, [
                _cache[69] || (_cache[69] = createBaseVNode("label", { class: "mb-1 block text-xs font-medium text-app-muted" }, "Collation (optional)", -1)),
                withDirectives(createBaseVNode("select", {
                  "onUpdate:modelValue": _cache[23] || (_cache[23] = ($event) => addColumnForm.value.collation = $event),
                  class: "db-input w-full"
                }, [
                  _cache[68] || (_cache[68] = createBaseVNode("option", { value: "" }, "Default", -1)),
                  (openBlock(true), createElementBlock(Fragment, null, renderList(collations.value, (col) => {
                    return openBlock(), createElementBlock("option", {
                      key: col,
                      value: col
                    }, toDisplayString(col), 9, _hoisted_121);
                  }), 128))
                ], 512), [
                  [vModelSelect, addColumnForm.value.collation]
                ])
              ])) : createCommentVNode("", true),
              connection.value?.driver === "mysql" || connection.value?.driver === "mariadb" ? (openBlock(), createElementBlock("div", _hoisted_122, [
                _cache[70] || (_cache[70] = createBaseVNode("label", { class: "mb-1 block text-xs font-medium text-app-muted" }, "Comment (optional)", -1)),
                withDirectives(createBaseVNode("input", {
                  "onUpdate:modelValue": _cache[24] || (_cache[24] = ($event) => addColumnForm.value.comment = $event),
                  type: "text",
                  class: "db-input w-full"
                }, null, 512), [
                  [vModelText, addColumnForm.value.comment]
                ])
              ])) : createCommentVNode("", true)
            ]),
            addColumnError.value ? (openBlock(), createElementBlock("p", _hoisted_123, toDisplayString(addColumnError.value), 1)) : createCommentVNode("", true),
            createBaseVNode("div", _hoisted_124, [
              createBaseVNode("button", {
                type: "button",
                class: "rounded-xl bg-app-accent px-4 py-2 text-sm font-medium text-white hover:bg-app-accent/90",
                disabled: addColumnLoading.value,
                onClick: submitAddColumn
              }, toDisplayString(addColumnLoading.value ? "…" : "Add"), 9, _hoisted_125),
              createBaseVNode("button", {
                type: "button",
                class: "db-btn-ghost",
                onClick: _cache[25] || (_cache[25] = ($event) => addColumnOpen.value = false)
              }, "Cancel")
            ])
          ])
        ])) : createCommentVNode("", true),
        editColumnOpen.value ? (openBlock(), createElementBlock("div", {
          key: 4,
          class: "fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4",
          onClick: _cache[34] || (_cache[34] = withModifiers(($event) => editColumnOpen.value = false, ["self"]))
        }, [
          createBaseVNode("div", _hoisted_126, [
            createBaseVNode("h3", _hoisted_127, "Edit column " + toDisplayString(editColumnName.value), 1),
            createBaseVNode("div", _hoisted_128, [
              createBaseVNode("div", null, [
                _cache[72] || (_cache[72] = createBaseVNode("label", { class: "mb-1 block text-xs font-medium text-app-muted" }, "New name (optional)", -1)),
                withDirectives(createBaseVNode("input", {
                  "onUpdate:modelValue": _cache[27] || (_cache[27] = ($event) => editColumnForm.value.newName = $event),
                  type: "text",
                  class: "db-input w-full"
                }, null, 512), [
                  [vModelText, editColumnForm.value.newName]
                ])
              ]),
              createBaseVNode("div", null, [
                createBaseVNode("label", _hoisted_129, "Type (" + toDisplayString(connection.value?.driver || "db") + ")", 1),
                withDirectives(createBaseVNode("select", {
                  "onUpdate:modelValue": _cache[28] || (_cache[28] = ($event) => editColumnForm.value.type = $event),
                  class: "db-input w-full"
                }, [
                  (openBlock(true), createElementBlock(Fragment, null, renderList(editColumnTypeOptions.value, (t) => {
                    return openBlock(), createElementBlock("option", {
                      key: t,
                      value: t
                    }, toDisplayString(t), 9, _hoisted_130);
                  }), 128))
                ], 512), [
                  [vModelSelect, editColumnForm.value.type]
                ]),
                !editColumnTypeOptions.value.length ? (openBlock(), createElementBlock("p", _hoisted_131, "Loading types…")) : createCommentVNode("", true)
              ]),
              createBaseVNode("div", _hoisted_132, [
                withDirectives(createBaseVNode("input", {
                  id: "edit-null",
                  "onUpdate:modelValue": _cache[29] || (_cache[29] = ($event) => editColumnForm.value.null = $event),
                  type: "checkbox",
                  class: "rounded"
                }, null, 512), [
                  [vModelCheckbox, editColumnForm.value.null]
                ]),
                _cache[73] || (_cache[73] = createBaseVNode("label", {
                  for: "edit-null",
                  class: "text-sm text-app-muted"
                }, "Allow NULL", -1))
              ]),
              createBaseVNode("div", null, [
                _cache[74] || (_cache[74] = createBaseVNode("label", { class: "mb-1 block text-xs font-medium text-app-muted" }, "Default (optional)", -1)),
                withDirectives(createBaseVNode("input", {
                  "onUpdate:modelValue": _cache[30] || (_cache[30] = ($event) => editColumnForm.value.default = $event),
                  type: "text",
                  class: "db-input w-full"
                }, null, 512), [
                  [vModelText, editColumnForm.value.default]
                ])
              ]),
              collations.value.length ? (openBlock(), createElementBlock("div", _hoisted_133, [
                _cache[76] || (_cache[76] = createBaseVNode("label", { class: "mb-1 block text-xs font-medium text-app-muted" }, "Collation (optional)", -1)),
                withDirectives(createBaseVNode("select", {
                  "onUpdate:modelValue": _cache[31] || (_cache[31] = ($event) => editColumnForm.value.collation = $event),
                  class: "db-input w-full"
                }, [
                  _cache[75] || (_cache[75] = createBaseVNode("option", { value: "" }, "Default", -1)),
                  (openBlock(true), createElementBlock(Fragment, null, renderList(collations.value, (col) => {
                    return openBlock(), createElementBlock("option", {
                      key: col,
                      value: col
                    }, toDisplayString(col), 9, _hoisted_134);
                  }), 128))
                ], 512), [
                  [vModelSelect, editColumnForm.value.collation]
                ])
              ])) : createCommentVNode("", true),
              connection.value?.driver === "mysql" || connection.value?.driver === "mariadb" ? (openBlock(), createElementBlock("div", _hoisted_135, [
                _cache[77] || (_cache[77] = createBaseVNode("label", { class: "mb-1 block text-xs font-medium text-app-muted" }, "Comment (optional)", -1)),
                withDirectives(createBaseVNode("input", {
                  "onUpdate:modelValue": _cache[32] || (_cache[32] = ($event) => editColumnForm.value.comment = $event),
                  type: "text",
                  class: "db-input w-full"
                }, null, 512), [
                  [vModelText, editColumnForm.value.comment]
                ])
              ])) : createCommentVNode("", true)
            ]),
            editColumnError.value ? (openBlock(), createElementBlock("p", _hoisted_136, toDisplayString(editColumnError.value), 1)) : createCommentVNode("", true),
            createBaseVNode("div", _hoisted_137, [
              createBaseVNode("button", {
                type: "button",
                class: "rounded-xl bg-app-accent px-4 py-2 text-sm font-medium text-white hover:bg-app-accent/90",
                disabled: editColumnLoading.value,
                onClick: submitEditColumn
              }, toDisplayString(editColumnLoading.value ? "…" : "Save"), 9, _hoisted_138),
              createBaseVNode("button", {
                type: "button",
                class: "db-btn-ghost",
                onClick: _cache[33] || (_cache[33] = ($event) => editColumnOpen.value = false)
              }, "Cancel")
            ])
          ])
        ])) : createCommentVNode("", true),
        dropColumnOpen.value ? (openBlock(), createElementBlock("div", {
          key: 5,
          class: "fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4",
          onClick: _cache[36] || (_cache[36] = withModifiers(($event) => dropColumnOpen.value = false, ["self"]))
        }, [
          createBaseVNode("div", _hoisted_139, [
            _cache[79] || (_cache[79] = createBaseVNode("h3", { class: "text-lg font-semibold text-app-text" }, "Drop column", -1)),
            createBaseVNode("p", _hoisted_140, [
              _cache[78] || (_cache[78] = createTextVNode("Drop column ", -1)),
              createBaseVNode("strong", null, toDisplayString(dropColumnTarget.value), 1),
              createTextVNode(" from " + toDisplayString(selectedTable.value) + "? This cannot be undone.", 1)
            ]),
            dropColumnError.value ? (openBlock(), createElementBlock("p", _hoisted_141, toDisplayString(dropColumnError.value), 1)) : createCommentVNode("", true),
            createBaseVNode("div", _hoisted_142, [
              createBaseVNode("button", {
                type: "button",
                class: "rounded-xl bg-app-danger px-4 py-2 text-sm font-medium text-white hover:bg-app-danger/90",
                disabled: dropColumnLoading.value,
                onClick: confirmDropColumn
              }, toDisplayString(dropColumnLoading.value ? "…" : "Drop"), 9, _hoisted_143),
              createBaseVNode("button", {
                type: "button",
                class: "db-btn-ghost",
                onClick: _cache[35] || (_cache[35] = ($event) => dropColumnOpen.value = false)
              }, "Cancel")
            ])
          ])
        ])) : createCommentVNode("", true),
        toast.value ? (openBlock(), createElementBlock("div", _hoisted_144, toDisplayString(toast.value), 1)) : createCommentVNode("", true)
      ]);
    };
  }
};
export {
  _sfc_main as default
};
