import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { homeHead, publicFiles } from "./seo/render.mjs";
import { landingHtml } from "./seo/prerender.mjs";
import { TITLE } from "./seo/site.mjs";

/** The first thing a logged-in founder sees: the header and grey rows, before any script has loaded. Styles: src/pages/skeletons.css. */
const BOOT = `<div class="boot" aria-hidden="true"><header><div class="boot-in"><b><img src="/logo-128.png" alt="">SoloSaaS</b></div></header><div class="boot-in boot-list"><div class="boot-tabs"><span>Tools for you</span><span>Who needs you</span><span>Saved</span></div>`
  + [[92, 62], [128, 78], [104, 54], [146, 70], [88, 84], [118, 58]].map(([a, b]) => `<div class="boot-row"><span class="sk"></span><div><span class="sk-bar" style="width:${a}px"></span><br><span class="sk-bar" style="width:min(${b}%,${b * 4}px)"></span><br><span class="sk-bar" style="width:${a + 60}px"></span></div></div>`).join("") + "</div></div>";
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
<script>try{if(/[?&](product|admin|discover)\\b/.test(location.search)||/claim=/.test(location.hash)||localStorage.getItem("solo.in"))document.documentElement.className=/[?&](product|admin)\\b|tab=(m|a|p)/.test(location.search)||/claim=/.test(location.hash)?"app":"app is-feed"}catch(e){}</script></head>`)
        .replace('<div id="root">', await landingHtml().then(page => () => BOOT + '<div id="root">' + page))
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
