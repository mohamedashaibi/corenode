import { o as onMounted, c as createElementBlock, a as createBaseVNode, b as createVNode, w as withCtx, u as unref, d as createTextVNode, F as Fragment, r as renderList, e as createCommentVNode, f as ref, g as resolveComponent, h as useRouter, i as openBlock, t as toDisplayString } from "./index-w4M7t-2D.js";
import { i as isElectron, a as api } from "./api-CU9gvHEa.js";
const _hoisted_1 = { class: "min-h-screen" };
const _hoisted_2 = { class: "border-b border-app-border bg-app-card/95 px-6 py-4" };
const _hoisted_3 = { class: "flex items-center justify-between" };
const _hoisted_4 = { class: "flex items-center gap-3" };
const _hoisted_5 = ["aria-label"];
const _hoisted_6 = {
  class: "h-5 w-5",
  fill: "none",
  stroke: "currentColor",
  viewBox: "0 0 24 24"
};
const _hoisted_7 = {
  key: 0,
  "stroke-linecap": "round",
  "stroke-linejoin": "round",
  "stroke-width": "2",
  d: "M12 3v1m0 16v1m9-9h-1M4 12H3m15.364 6.364l-.707-.707M6.343 6.343l-.707-.707m12.728 0l-.707.707M6.343 17.657l-.707.707M16 12a4 4 0 11-8 0 4 4 0 018 0z"
};
const _hoisted_8 = {
  key: 1,
  "stroke-linecap": "round",
  "stroke-linejoin": "round",
  "stroke-width": "2",
  d: "M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z"
};
const _hoisted_9 = { class: "mx-auto max-w-6xl px-6 py-10" };
const _hoisted_10 = {
  key: 0,
  class: "db-card border-2 border-amber-500/30 bg-amber-500/5 p-8 text-center"
};
const _hoisted_11 = {
  key: 1,
  class: "db-card border-2 border-dashed border-app-border p-16 text-center"
};
const _hoisted_12 = { key: 2 };
const _hoisted_13 = { class: "grid gap-6 sm:grid-cols-2 lg:grid-cols-3" };
const _hoisted_14 = ["onClick"];
const _hoisted_15 = { class: "flex items-start gap-4" };
const _hoisted_16 = { class: "flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-app-accent/20 bg-app-accent/10 text-2xl font-bold text-app-accent" };
const _hoisted_17 = { class: "min-w-0 flex-1" };
const _hoisted_18 = { class: "truncate font-bold text-app-text" };
const _hoisted_19 = { class: "mt-1 truncate text-sm text-app-muted" };
const _hoisted_20 = { class: "mt-4 flex border-t border-app-border pt-4" };
const _hoisted_21 = ["onClick"];
const _hoisted_22 = ["onClick"];
const _sfc_main = {
  __name: "ConnectionsIndex",
  setup(__props) {
    const router = useRouter();
    const connections = ref([]);
    const isDark = ref(false);
    function toggleTheme() {
      isDark.value = !isDark.value;
      document.documentElement.classList.toggle("dark", isDark.value);
      localStorage.setItem("theme", isDark.value ? "dark" : "light");
    }
    async function load() {
      connections.value = await api.connections.list() || [];
    }
    function openConnection(conn) {
      router.push({ name: "connection-show", params: { id: conn.id } });
    }
    function editConnection(conn) {
      router.push({ name: "connection-edit", params: { id: conn.id } });
    }
    async function deleteConnection(conn) {
      if (!confirm("Delete this connection?")) return;
      const list = connections.value.filter((c) => c.id !== conn.id);
      await api.connections.save(list);
      connections.value = list;
    }
    onMounted(() => {
      isDark.value = document.documentElement.classList.contains("dark");
      load();
    });
    return (_ctx, _cache) => {
      const _component_router_link = resolveComponent("router-link");
      return openBlock(), createElementBlock("div", _hoisted_1, [
        createBaseVNode("header", _hoisted_2, [
          createBaseVNode("div", _hoisted_3, [
            _cache[1] || (_cache[1] = createBaseVNode("h1", { class: "text-2xl font-bold text-app-text" }, "Database Connections", -1)),
            createBaseVNode("div", _hoisted_4, [
              createBaseVNode("button", {
                type: "button",
                class: "db-btn-ghost",
                onClick: toggleTheme,
                "aria-label": isDark.value ? "Light mode" : "Dark mode"
              }, [
                (openBlock(), createElementBlock("svg", _hoisted_6, [
                  isDark.value ? (openBlock(), createElementBlock("path", _hoisted_7)) : (openBlock(), createElementBlock("path", _hoisted_8))
                ]))
              ], 8, _hoisted_5),
              createVNode(_component_router_link, {
                to: "/create",
                class: "rounded-xl border border-app-accent/40 bg-app-accent/10 px-5 py-2.5 text-sm font-semibold text-app-accent hover:bg-app-accent/20"
              }, {
                default: withCtx(() => [..._cache[0] || (_cache[0] = [
                  createTextVNode(" + New connection ", -1)
                ])]),
                _: 1
              })
            ])
          ])
        ]),
        createBaseVNode("main", _hoisted_9, [
          !unref(isElectron) ? (openBlock(), createElementBlock("div", _hoisted_10, [..._cache[2] || (_cache[2] = [
            createBaseVNode("p", { class: "text-amber-600 dark:text-amber-400" }, "This app must be run in CoreNode Desktop (Electron).", -1),
            createBaseVNode("p", { class: "mt-2 text-sm text-app-muted" }, [
              createTextVNode("Run "),
              createBaseVNode("code", { class: "rounded bg-app-panel px-1.5 py-0.5" }, "npm run dev"),
              createTextVNode(" from the electron-app folder to open the desktop app.")
            ], -1)
          ])])) : connections.value.length === 0 ? (openBlock(), createElementBlock("div", _hoisted_11, [
            _cache[4] || (_cache[4] = createBaseVNode("p", { class: "text-app-muted" }, "No connections yet. Add your first connection to get started.", -1)),
            createVNode(_component_router_link, {
              to: "/create",
              class: "mt-6 inline-block rounded-xl bg-app-accent/15 px-6 py-3 text-app-accent font-medium hover:bg-app-accent/25"
            }, {
              default: withCtx(() => [..._cache[3] || (_cache[3] = [
                createTextVNode(" Add connection ", -1)
              ])]),
              _: 1
            })
          ])) : connections.value.length > 0 ? (openBlock(), createElementBlock("div", _hoisted_12, [
            _cache[5] || (_cache[5] = createBaseVNode("h2", { class: "mb-4 text-sm font-semibold uppercase tracking-wider text-app-muted" }, "Your connections", -1)),
            createBaseVNode("div", _hoisted_13, [
              (openBlock(true), createElementBlock(Fragment, null, renderList(connections.value, (conn) => {
                return openBlock(), createElementBlock("div", {
                  key: conn.id,
                  class: "db-card group overflow-hidden p-6 transition-all hover:border-app-accent/30"
                }, [
                  createBaseVNode("button", {
                    type: "button",
                    class: "w-full text-left",
                    onClick: ($event) => openConnection(conn)
                  }, [
                    createBaseVNode("div", _hoisted_15, [
                      createBaseVNode("div", _hoisted_16, toDisplayString((conn.driver || "?").charAt(0).toUpperCase()), 1),
                      createBaseVNode("div", _hoisted_17, [
                        createBaseVNode("h3", _hoisted_18, toDisplayString(conn.name), 1),
                        createBaseVNode("p", _hoisted_19, toDisplayString(conn.driver) + " · " + toDisplayString(conn.host || "—") + " · " + toDisplayString(conn.database || "—"), 1)
                      ])
                    ])
                  ], 8, _hoisted_14),
                  createBaseVNode("div", _hoisted_20, [
                    createBaseVNode("button", {
                      type: "button",
                      class: "flex-1 text-sm font-medium text-app-accent hover:underline",
                      onClick: ($event) => editConnection(conn)
                    }, "Edit", 8, _hoisted_21),
                    createBaseVNode("button", {
                      type: "button",
                      class: "flex-1 text-sm font-medium text-app-danger/80 hover:underline",
                      onClick: ($event) => deleteConnection(conn)
                    }, "Delete", 8, _hoisted_22)
                  ])
                ]);
              }), 128))
            ])
          ])) : createCommentVNode("", true)
        ])
      ]);
    };
  }
};
export {
  _sfc_main as default
};
