import js from "@eslint/js";
import jsxA11y from "eslint-plugin-jsx-a11y";
import reactHooks from "eslint-plugin-react-hooks";
import globals from "globals";
import tseslint from "typescript-eslint";

export default tseslint.config(
  { ignores: ["**/*.json"] },
  {
    ignores: [
      "dist",
      "coverage",
      "playwright-report",
      "test-results",
      "src/api/schema.d.ts",
      "src/routeTree.gen.ts",
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ["**/*.{ts,tsx}"],
    plugins: { "react-hooks": reactHooks, "jsx-a11y": jsxA11y },
    languageOptions: { globals: globals.browser },
    rules: {
      ...reactHooks.configs.recommended.rules,
      ...jsxA11y.configs.recommended.rules,
      // React Hook Form and TanStack Table return functions the compiler cannot memoize.
      "react-hooks/incompatible-library": "off",
      // A scrollable region must be reachable with the keyboard.
      "jsx-a11y/no-noninteractive-tabindex": ["error", { roles: ["tabpanel", "region"] }],
      "@typescript-eslint/no-unused-vars": ["error", { varsIgnorePattern: "^_", ignoreRestSiblings: true }],
      "no-restricted-syntax": [
        "error",
        {
          selector: "JSXAttribute[name.name='dangerouslySetInnerHTML']",
          message: "Raw HTML is not allowed.",
        },
      ],
    },
  },
  {
    files: ["scripts/**", "e2e/**", "*.config.*", "public/**"],
    languageOptions: { globals: { ...globals.node, ...globals.browser } },
    // Playwright fixtures have a function called "use", which is not a React hook.
    rules: { "react-hooks/rules-of-hooks": "off" },
  },
);
