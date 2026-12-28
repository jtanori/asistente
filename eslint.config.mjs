import { defineConfig, globalIgnores } from "eslint/config";
import nextCoreWebVitals from "eslint-config-next/core-web-vitals";

export default defineConfig([
  // Keep the starter on the flat config export that actually runs under the pinned ESLint/Next toolchain.
  ...nextCoreWebVitals,
  {
    // Installed ACME-UI sidebar primitive is kept byte-for-byte from the
    // registry; its controlled-mobile-close effect predates our React 19 lint
    // rules and is not a Wasistant consumer source file.
    files: ["apps/dashboard/components/ui/sidebar.tsx"],
    rules: { "react-hooks/set-state-in-effect": "off" },
  },
  globalIgnores(["**/.next/**", ".next/**", "out/**", "build/**", "next-env.d.ts", "**/tsconfig.tsbuildinfo"]),
]);
