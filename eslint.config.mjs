import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTypeScript from "eslint-config-next/typescript";

export default defineConfig([
  ...nextVitals,
  ...nextTypeScript,
  {
    rules: {
      // Installed BoardUI controls use state effects intentionally, and current
      // React Compiler lint rules report those established registry patterns.
      "react-hooks/set-state-in-effect": "off",
    },
  },
  {
    files: ["worker/**/*.ts"],
    rules: {
      // Baileys' auth-state factory is named useMultiFileAuthState; it is not a React hook.
      "react-hooks/rules-of-hooks": "off",
    },
  },
  globalIgnores([".next/**", "out/**", "build/**", "next-env.d.ts"]),
]);
