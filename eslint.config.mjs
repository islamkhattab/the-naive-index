import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    rules: {
      // Stubs and slot components keep their signatures; a leading underscore marks an intentionally unused name.
      "@typescript-eslint/no-unused-vars": ["warn", { argsIgnorePattern: "^_", varsIgnorePattern: "^_" }],
    },
  },
  globalIgnores([
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    "docs/**", // designs ship vendored runtime JS; guidance only (CLAUDE.md)
    ".specify/**",
    ".claude/**", // builder worktrees live in .claude/worktrees
    "factory/**",
    "playwright-report/**",
    "test-results/**",
  ]),
]);

export default eslintConfig;
