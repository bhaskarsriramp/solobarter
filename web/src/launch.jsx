import React from "react";
import {flushSync} from "react-dom";
import {createRoot,hydrateRoot} from "react-dom/client";
import {BrowserRouter} from "react-router-dom";
import Discovery from "./pages/Discovery.jsx";
import "./index.css";
import "./fonts.css";

/** The live site. index.html already holds the landing page (vite.config.js); the old marketplace app isn't loaded. */
const root=document.getElementById("root"),page=document.documentElement,boot=document.querySelector(".boot");
const app=<React.StrictMode><BrowserRouter><Discovery/></BrowserRouter></React.StrictMode>;
const parts=()=>import("./pages/discoveryParts.jsx");
if(page.classList.contains("app")){
  // Logged-in founders and product links skip the landing page. Wait for the styles behind the first skeleton (.boot), so nothing flashes.
  parts().catch(()=>{}).then(()=>{root.textContent="";flushSync(()=>createRoot(root).render(app));page.classList.remove("app");boot?.remove()});
}else{
  boot?.remove();
  hydrateRoot(root,app);
  // The login dialog and product pages, ready before anyone clicks.
  const later=()=>setTimeout(()=>parts().catch(()=>{}),1500);
  document.readyState==="complete"?later():addEventListener("load",later,{once:true});
}
