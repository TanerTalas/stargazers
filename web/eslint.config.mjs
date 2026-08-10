import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // three.js sahnesi bu projenin kodu değil, olduğu gibi taşınan bir
    // kopya. Kendi kurallarıyla yaşıyor, buradan denetlenmiyor.
    "public/scene/**",
  ]),
  {
    rules: {
      // Alt çizgiyle başlayan parametreler "şimdilik kullanılmıyor" demek.
      // lib/store.ts'te backend gelince dolacak imzalar var: parametreyi
      // silmek, o fonksiyonların gerçekte ne aldığını gizlerdi.
      "@typescript-eslint/no-unused-vars": [
        "warn",
        { argsIgnorePattern: "^_", varsIgnorePattern: "^_", caughtErrorsIgnorePattern: "^_" },
      ],
    },
  },
]);

export default eslintConfig;
