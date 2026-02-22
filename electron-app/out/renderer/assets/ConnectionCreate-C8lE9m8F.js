import { j as watch, c as createElementBlock, a as createBaseVNode, b as createVNode, w as withCtx, k as withModifiers, l as withDirectives, v as vModelText, m as vModelSelect, F as Fragment, t as toDisplayString, e as createCommentVNode, g as resolveComponent, f as ref, h as useRouter, i as openBlock, d as createTextVNode } from "./index-w4M7t-2D.js";
import { a as api } from "./api-CU9gvHEa.js";
const _hoisted_1 = { class: "min-h-screen" };
const _hoisted_2 = { class: "border-b border-app-border bg-app-card/95 px-6 py-4" };
const _hoisted_3 = { class: "flex items-center gap-4" };
const _hoisted_4 = { class: "mx-auto max-w-2xl px-6 py-10" };
const _hoisted_5 = { class: "grid grid-cols-2 gap-4" };
const _hoisted_6 = { class: "grid grid-cols-2 gap-4" };
const _hoisted_7 = { key: 1 };
const _hoisted_8 = {
  key: 2,
  class: "text-sm text-app-danger"
};
const _hoisted_9 = { class: "flex gap-3" };
const _hoisted_10 = ["disabled"];
const _sfc_main = {
  __name: "ConnectionCreate",
  setup(__props) {
    const router = useRouter();
    const form = ref({
      name: "",
      driver: "mysql",
      host: "127.0.0.1",
      port: 3306,
      database: "",
      username: "",
      password: ""
    });
    const defaultPorts = { mysql: 3306, pgsql: 5432, sqlsrv: 1433 };
    watch(() => form.value.driver, (d) => {
      if (defaultPorts[d] != null) form.value.port = defaultPorts[d];
    });
    const saving = ref(false);
    const error = ref("");
    async function submit() {
      error.value = "";
      saving.value = true;
      try {
        const list = await api.connections.list() || [];
        const id = "conn-" + Math.random().toString(36).slice(2, 10);
        const entry = {
          id,
          name: form.value.name,
          driver: form.value.driver,
          host: form.value.driver === "sqlite" ? null : form.value.host || "127.0.0.1",
          port: form.value.driver === "sqlite" ? null : form.value.port || defaultPorts[form.value.driver],
          database: form.value.database || "",
          username: form.value.driver === "sqlite" ? "" : form.value.username || "",
          password: form.value.password || "",
          options: {},
          updated_at: (/* @__PURE__ */ new Date()).toISOString()
        };
        await api.connections.save([...list, entry]);
        router.push({ name: "connection-show", params: { id } });
      } catch (e) {
        error.value = e.message || "Failed to create";
      } finally {
        saving.value = false;
      }
    }
    return (_ctx, _cache) => {
      const _component_router_link = resolveComponent("router-link");
      return openBlock(), createElementBlock("div", _hoisted_1, [
        createBaseVNode("header", _hoisted_2, [
          createBaseVNode("div", _hoisted_3, [
            createVNode(_component_router_link, {
              to: "/",
              class: "db-btn-ghost"
            }, {
              default: withCtx(() => [..._cache[8] || (_cache[8] = [
                createTextVNode("← Back", -1)
              ])]),
              _: 1
            }),
            _cache[9] || (_cache[9] = createBaseVNode("h1", { class: "text-2xl font-bold text-app-text" }, "New connection", -1))
          ])
        ]),
        createBaseVNode("main", _hoisted_4, [
          createBaseVNode("form", {
            class: "db-card space-y-6 p-8",
            onSubmit: withModifiers(submit, ["prevent"])
          }, [
            createBaseVNode("div", null, [
              _cache[10] || (_cache[10] = createBaseVNode("label", { class: "block text-sm font-medium text-app-text" }, "Name", -1)),
              withDirectives(createBaseVNode("input", {
                "onUpdate:modelValue": _cache[0] || (_cache[0] = ($event) => form.value.name = $event),
                type: "text",
                class: "db-input mt-2",
                required: "",
                placeholder: "My Database"
              }, null, 512), [
                [vModelText, form.value.name]
              ])
            ]),
            createBaseVNode("div", null, [
              _cache[12] || (_cache[12] = createBaseVNode("label", { class: "block text-sm font-medium text-app-text" }, "Driver", -1)),
              withDirectives(createBaseVNode("select", {
                "onUpdate:modelValue": _cache[1] || (_cache[1] = ($event) => form.value.driver = $event),
                class: "db-input mt-2"
              }, [..._cache[11] || (_cache[11] = [
                createBaseVNode("option", { value: "mysql" }, "MySQL", -1),
                createBaseVNode("option", { value: "pgsql" }, "PostgreSQL", -1),
                createBaseVNode("option", { value: "sqlite" }, "SQLite", -1),
                createBaseVNode("option", { value: "sqlsrv" }, "SQL Server", -1)
              ])], 512), [
                [vModelSelect, form.value.driver]
              ])
            ]),
            form.value.driver !== "sqlite" ? (openBlock(), createElementBlock(Fragment, { key: 0 }, [
              createBaseVNode("div", _hoisted_5, [
                createBaseVNode("div", null, [
                  _cache[13] || (_cache[13] = createBaseVNode("label", { class: "block text-sm font-medium text-app-text" }, "Host", -1)),
                  withDirectives(createBaseVNode("input", {
                    "onUpdate:modelValue": _cache[2] || (_cache[2] = ($event) => form.value.host = $event),
                    type: "text",
                    class: "db-input mt-2",
                    placeholder: "127.0.0.1"
                  }, null, 512), [
                    [vModelText, form.value.host]
                  ])
                ]),
                createBaseVNode("div", null, [
                  _cache[14] || (_cache[14] = createBaseVNode("label", { class: "block text-sm font-medium text-app-text" }, "Port", -1)),
                  withDirectives(createBaseVNode("input", {
                    "onUpdate:modelValue": _cache[3] || (_cache[3] = ($event) => form.value.port = $event),
                    type: "number",
                    class: "db-input mt-2"
                  }, null, 512), [
                    [
                      vModelText,
                      form.value.port,
                      void 0,
                      { number: true }
                    ]
                  ])
                ])
              ]),
              createBaseVNode("div", null, [
                _cache[15] || (_cache[15] = createBaseVNode("label", { class: "block text-sm font-medium text-app-text" }, "Database", -1)),
                withDirectives(createBaseVNode("input", {
                  "onUpdate:modelValue": _cache[4] || (_cache[4] = ($event) => form.value.database = $event),
                  type: "text",
                  class: "db-input mt-2"
                }, null, 512), [
                  [vModelText, form.value.database]
                ])
              ]),
              createBaseVNode("div", _hoisted_6, [
                createBaseVNode("div", null, [
                  _cache[16] || (_cache[16] = createBaseVNode("label", { class: "block text-sm font-medium text-app-text" }, "Username", -1)),
                  withDirectives(createBaseVNode("input", {
                    "onUpdate:modelValue": _cache[5] || (_cache[5] = ($event) => form.value.username = $event),
                    type: "text",
                    class: "db-input mt-2"
                  }, null, 512), [
                    [vModelText, form.value.username]
                  ])
                ]),
                createBaseVNode("div", null, [
                  _cache[17] || (_cache[17] = createBaseVNode("label", { class: "block text-sm font-medium text-app-text" }, "Password", -1)),
                  withDirectives(createBaseVNode("input", {
                    "onUpdate:modelValue": _cache[6] || (_cache[6] = ($event) => form.value.password = $event),
                    type: "password",
                    class: "db-input mt-2",
                    autocomplete: "new-password"
                  }, null, 512), [
                    [vModelText, form.value.password]
                  ])
                ])
              ])
            ], 64)) : (openBlock(), createElementBlock("div", _hoisted_7, [
              _cache[18] || (_cache[18] = createBaseVNode("label", { class: "block text-sm font-medium text-app-text" }, "Database path", -1)),
              withDirectives(createBaseVNode("input", {
                "onUpdate:modelValue": _cache[7] || (_cache[7] = ($event) => form.value.database = $event),
                type: "text",
                class: "db-input mt-2",
                placeholder: "/path/to/database.sqlite"
              }, null, 512), [
                [vModelText, form.value.database]
              ])
            ])),
            error.value ? (openBlock(), createElementBlock("p", _hoisted_8, toDisplayString(error.value), 1)) : createCommentVNode("", true),
            createBaseVNode("div", _hoisted_9, [
              createBaseVNode("button", {
                type: "submit",
                class: "rounded-xl bg-app-accent px-5 py-2.5 text-sm font-semibold text-white hover:bg-app-accent/90",
                disabled: saving.value
              }, toDisplayString(saving.value ? "Creating…" : "Create"), 9, _hoisted_10),
              createVNode(_component_router_link, {
                to: "/",
                class: "db-btn-ghost inline-flex"
              }, {
                default: withCtx(() => [..._cache[19] || (_cache[19] = [
                  createTextVNode("Cancel", -1)
                ])]),
                _: 1
              })
            ])
          ], 32)
        ])
      ]);
    };
  }
};
export {
  _sfc_main as default
};
