import js from "@eslint/js";
import globals from "globals";

export default [
  { ignores: ["**/dist/**", "**/node_modules/**"] },
  js.configs.recommended,
  {
    files: ["frontend/**/*.js"],
    languageOptions: { globals: globals.browser },
  },
  {
    files: ["backend/**/*.js", "*.config.js", "frontend/*.config.js"],
    languageOptions: { globals: globals.node },
  },
];
