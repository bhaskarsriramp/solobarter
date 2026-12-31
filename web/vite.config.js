import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { homeFallback, homeHead, publicFiles } from "./seo/render.mjs";
import { TITLE } from "./seo/site.mjs";

export default defineConfig(({ mode }) => ({
  plugins: [react(), ["launch","discovery"].includes(mode) && {
    name: "local-discovery",
    transformIndexHtml(html) {
      return html.replace(/<!-- Google Analytics[\s\S]*?<meta charset/, "<meta charset")
        .replace(/<title>.*?<\/title>/, `<title>${TITLE}</title>`)
        .replace(/<meta [^>]*(?:twitter:|og:|name="description")[^>]*>/g,"")
        .replace("</head>", homeHead() + "</head>")
        .replace('<div id="root">', homeFallback() + '<div id="root">');
    },
    // Policy and compare pages, plus the sitemap, as plain HTML files.
    generateBundle() {
      for (const [fileName, source] of publicFiles()) this.emitFile({ type: "asset", fileName, source });
    },
  }],
  server: {
    port: 5173,
    proxy: {
      ...(mode === "discovery" && { "/preview/scan": "http://127.0.0.1:5016" }),
      "/api": {
        target: "http://localhost:5000",
        changeOrigin: true,
      },
    },
  },
}));
