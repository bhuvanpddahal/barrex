import { defineConfig } from "tsup";

export default defineConfig({
    entry: {
        index: "src/index.ts",
        "core/core": "src/core.ts",
        "react/react": "src/react.ts",
        "react-compat/react-compat": "src/react-compat.ts",
        "internal/internal": "src/internal.ts"
    },
    format: ["cjs", "esm"], // Generate both CommonJS and ES Modules
    dts: true,              // Automatically generate .d.ts type files
    splitting: false,
    sourcemap: true,
    clean: true,            // Clean the dist folder before every build
    minify: true,           // Minify production output
    treeshake: true,
    external: [
        "react",
        "use-sync-external-store/shim/with-selector",
        "barrex/core",
        "barrex/react",
        "barrex/react-compat",
        "#internal"
    ] // Keep them external to avoid bundling
});