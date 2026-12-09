import { defineConfig } from "tsup";

export default defineConfig([
  {
    entry: { module: "src/module.ts" },
    format: ["esm", "cjs"],
    dts: true,
    sourcemap: true,
    clean: true,
    target: "es2020",
    external: ["@nuxt/kit", "@nuxt/schema", "nuxt"],
  },
  {
    // The plugin and the component run inside the Nuxt app, which bundles
    // them itself; they only need to be plain JavaScript next to the module.
    entry: { "runtime/plugin": "src/runtime/plugin.ts", "runtime/inline": "src/runtime/inline.ts" },
    format: ["esm"],
    sourcemap: true,
    target: "es2020",
    external: ["#app", "nuxt/app", "@goya24/vue", "@goya24/messenger", "vue"],
  },
]);
