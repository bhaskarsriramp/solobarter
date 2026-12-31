/** Renders the landing page to HTML at build time, so visitors see it before any script loads. */
import {mkdirSync,writeFileSync} from "node:fs";
import {fileURLToPath,pathToFileURL} from "node:url";
import {build} from "esbuild";

const web=fileURLToPath(new URL("..",import.meta.url));
export async function landingHtml(){
  const {outputFiles:[file]}=await build({absWorkingDir:web,bundle:true,write:false,format:"esm",platform:"node",mainFields:["module","main"],jsx:"automatic",
    loader:{".css":"empty"},define:{"import.meta.env.MODE":'"build"'},external:["react","react/jsx-runtime","react-dom"],
    stdin:{resolveDir:web+"/src/pages",loader:"jsx",contents:`
      import {renderToString} from "react-dom/server";
      import LandingV2 from "./LandingV2";
      // The same first state as Discovery.jsx, so React can take over this HTML.
      export const html=renderToString(<LandingV2 session={<button disabled>Log in</button>} dialog="" url="" busy={false} error="" submit={()=>{}} type={()=>{}}/>);`}});
  const folder=web+"/node_modules/.solosaas";
  mkdirSync(folder,{recursive:true});
  writeFileSync(folder+"/landing.mjs",file.text);
  return (await import(pathToFileURL(folder+"/landing.mjs")+"?"+Date.now())).html;
}
