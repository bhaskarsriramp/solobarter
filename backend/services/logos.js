import http from "node:http";
import https from "node:https";
import {createHash} from "node:crypto";
import {isAllowedUrl,safeLookup} from "./netGuard.js";
import {cacheReady,getJSON,setJSON} from "./cache.js";

const maxBytes=600*1024;
const week=7*86400;

/** Trust the bytes, not the header a third-party site sends. */
export function imageType(b){
  const text=(from,to)=>b.toString("latin1",from,to);
  if(b.length<12)return null;
  if(b[0]===0x89&&text(1,4)==="PNG")return "image/png";
  if(b[0]===0xff&&b[1]===0xd8&&b[2]===0xff)return "image/jpeg";
  if(/^GIF8[79]a/.test(text(0,6)))return "image/gif";
  if(text(0,4)==="RIFF"&&text(8,12)==="WEBP")return "image/webp";
  if(text(4,8)==="ftyp"&&/avif|avis/.test(text(8,32)))return "image/avif";
  if(b.readUInt32BE(0)===0x00000100)return "image/x-icon";
  if(/^\uFEFF?\s*(<\?xml[^>]*>\s*)?(<!--[\s\S]*?-->\s*)*(<!DOCTYPE svg[^>]*>\s*)?<svg[\s>]/i.test(b.toString("utf8",0,2000)))return "image/svg+xml";
  return null;
}
function download(url,hops=3){
  return new Promise((resolve,reject)=>{
    if(!isAllowedUrl(url))return reject(new Error("Blocked address"));
    const req=(url.startsWith("https:")?https:http).get(url,{lookup:safeLookup,signal:AbortSignal.timeout(6000),
      headers:{"User-Agent":"Mozilla/5.0 (compatible; SoloSaaS)",Accept:"image/*"}},res=>{
      if([301,302,303,307,308].includes(res.statusCode)&&res.headers.location&&hops){
        res.resume();
        let next;
        try{next=new URL(res.headers.location,url).href}catch{return reject(new Error("Bad redirect"))}
        return download(next,hops-1).then(resolve,reject);
      }
      if(res.statusCode!==200||Number(res.headers["content-length"])>maxBytes){res.destroy();return reject(new Error("Unavailable"))}
      const parts=[];let size=0;
      res.on("data",part=>{size+=part.length;if(size>maxBytes)res.destroy(new Error("Too large"));else parts.push(part)});
      res.on("end",()=>resolve(Buffer.concat(parts)));
      res.on("error",reject);
    });
    req.on("error",reject);
  });
}

export function installLogos(app,{listings,wrap,fetchImage=download}){
  const pending=new Map();
  async function load(key,url){
    if(pending.size>=8)return null;
    const work=(async()=>{
      const body=await fetchImage(url).catch(()=>null);
      const type=body&&imageType(body);
      const logo=type?{type,data:body.toString("base64")}:{missing:true};
      await setJSON(key,logo,type?week:3600);
      return logo;
    })().finally(()=>pending.delete(key));
    pending.set(key,work);
    return work;
  }
  // Registered before the session middleware: a cacheable image must never carry a cookie.
  app.get("/api/discovery/logo",wrap(async(req,res)=>{
    const domain=String(req.query.domain||"");
    if(!domain||domain.length>253)return res.sendStatus(404);
    let url=await getJSON("logo-url:"+domain);
    if(!url){
      url=(await listings().findOne({domain,scannedAt:{$exists:true}},{projection:{logoUrl:1}}))?.logoUrl;
      if(!url||!isAllowedUrl(url))return res.sendStatus(404);
      await setJSON("logo-url:"+domain,url,600);
    }
    const key="logo:"+createHash("sha256").update(url).digest("hex");
    const logo=await getJSON(key)||(cacheReady()?await(pending.get(key)||load(key,url)):null);
    if(!logo?.data)return res.set({"Cache-Control":"public, max-age=600","Referrer-Policy":"no-referrer"}).redirect(302,url);
    res.set({"Content-Type":logo.type,"Cache-Control":"public, max-age=604800","X-Content-Type-Options":"nosniff",
      // An SVG opened directly must not run scripts on our domain.
      "Content-Security-Policy":"default-src 'none'; style-src 'unsafe-inline'; sandbox"});
    res.send(Buffer.from(logo.data,"base64"));
  }));
}
