import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";
import metadataRules from "./eslint-rules/no-theme-color-in-metadata.mjs";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    plugins: { metadata: metadataRules },
    rules: { "metadata/no-theme-color-in-metadata": "error" },
  },
  {
    files: ["src/components/marketing/KernLanyardPass.jsx"],
    // This imperative canvas renderer intentionally refreshes refs for its animation loop and JSX canvas targets.
    rules: { "react-hooks/refs": "off" },
  },
  {
    files: ["src/components/marketing/neural-brain/**"],
    // Vendored Framer export (published minified bundle), not our source.
    // It ships @ts-nocheck and refreshes refs inside its own render path by design,
    // so the project's strict rules cannot be satisfied without rewriting vendor code.
    // Treat it as a third-party artifact: never edit it to chase lint output.
    rules: {
      "@typescript-eslint/ban-ts-comment": "off",
      "react-hooks/refs": "off",
      "@typescript-eslint/no-unused-vars": "off",
    },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    ".cloudflare/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    "test-results/**",
    "playwright-report/**",
  ]),
]);

export default eslintConfig;
