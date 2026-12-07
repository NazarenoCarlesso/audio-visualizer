import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import glsl from "vite-plugin-glsl";

const __dirname = dirname(fileURLToPath(import.meta.url));

function readAppVersion() {
  for (const relPath of ["../tauri.conf.json", "./package.json"]) {
    try {
      const content = JSON.parse(readFileSync(resolve(__dirname, relPath), "utf8"));
      if (typeof content.version === "string" && content.version.trim()) {
        return content.version.trim();
      }
    } catch {
      // Fallback to next candidate
    }
  }
  return "0.0.0";
}

export default defineConfig({
  base: process.env.VITE_BASE_PATH || "/",
  define: {
    __APP_VERSION__: JSON.stringify(readAppVersion()),
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes("node_modules/three/examples") || id.includes("node_modules/three/addons")) {
            return "three-postprocessing";
          }
          if (id.includes("node_modules/three")) {
            return "three-core";
          }
        },
      },
    },
  },
  plugins: [glsl()],
});
