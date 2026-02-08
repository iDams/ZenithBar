import path from "path"
import { createRequire } from "node:module"
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

const require = createRequire(import.meta.url)
const pkg = require("./package.json")
const repoUrl =
  typeof pkg.repository === "string"
    ? pkg.repository
    : pkg.repository?.url ?? ""
const supportEmail = pkg.bugs?.email ?? ""

// https://vite.dev/config/
export default defineConfig({
  base: './',
  plugins: [react()],
  define: {
    __APP_NAME__: JSON.stringify(pkg.name),
    __APP_PRODUCT_NAME__: JSON.stringify(pkg.productName ?? ""),
    __APP_VERSION__: JSON.stringify(pkg.version),
    __APP_AUTHOR__: JSON.stringify(pkg.author ?? ""),
    __APP_DESCRIPTION__: JSON.stringify(pkg.description ?? ""),
    __APP_REPO__: JSON.stringify(repoUrl),
    __APP_HOMEPAGE__: JSON.stringify(pkg.homepage ?? ""),
    __APP_SUPPORT_EMAIL__: JSON.stringify(supportEmail),
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
})
