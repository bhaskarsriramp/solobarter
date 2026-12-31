import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { homeHead, publicFiles } from "./seo/render.mjs";
import { landingHtml } from "./seo/prerender.mjs";
import { TITLE } from "./seo/site.mjs";

export default defineConfig(({ mode }) => ({
  plugins: [react(), ["launch","discovery"].includes(mode) && {
    name: "local-discovery",
    config() { process.env.SOLO_LAUNCH = "1"; }, // tailwind.config.js then skips the old app
    transformIndexHtml: { order: "pre", async handler(html) {
      return html.replace(/<!-- Google Analytics[\s\S]*?<meta charset/, "<meta charset")
        .replace(/<title>.*?<\/title>/, `<title>${TITLE}</title>`)
        .replace(/<meta [^>]*(?:twitter:|og:|name="description")[^>]*>/g,"")
        .replace(/<link [^>]*fonts\.g[^>]*>\s*/g, "")
        .replace("</head>", () => homeHead() + `<link rel="preload" href="/fonts/geist-latin.woff2" as="font" type="font/woff2" crossorigin>
<script>try{if(/[?&](product|admin|discover)\\b/.test(location.search)||/claim=/.test(location.hash)||localStorage.getItem("solo.in"))document.documentElement.className="app"}catch(e){}</script></head>`)
        .replace('<div id="root">', await landingHtml().then(page => () => '<div id="root">' + page))
        .replace("/src/main.jsx", "/src/launch.jsx");
    } },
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
