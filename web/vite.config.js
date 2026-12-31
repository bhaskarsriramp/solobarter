import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig(({ mode }) => ({
  plugins: [react(), ["launch","discovery"].includes(mode) && {
    name: "local-discovery",
    transformIndexHtml(html) {
      return html.replace(/<!-- Google Analytics[\s\S]*?<meta charset/, "<meta charset")
        .replace(/<title>.*?<\/title>/, "<title>SoloSaaS | Find the tools your SaaS is missing</title>")
        .replace(/<meta [^>]*(?:twitter:|og:|name="description")[^>]*>/g,"")
        .replace("</head>", '<meta name="description" content="Paste your URL to find tools that fit your SaaS, and founders who may need yours. Matched by relevance, not DR."></head>');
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
