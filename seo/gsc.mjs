#!/usr/bin/env node
/**
 * Search Console report for solosaas.co. Read-only, no npm packages, Node 18+.
 *   node seo/gsc.mjs [--days 28]
 * Writes seo/reports/gsc-YYYY-MM-DD.md (for people) and seo/reports/gsc-latest.json (all rows, not in git).
 * Login: gcloud application-default credentials with the webmasters.readonly scope, the same as HeyClipo's run.
 */
import {execSync} from "node:child_process";
import {mkdirSync,writeFileSync} from "node:fs";
import {fileURLToPath} from "node:url";
import {publicFiles} from "../web/seo/render.mjs";
import {SITE} from "../web/seo/site.mjs";

const PROPERTY=SITE+"/",QUOTA="project-8f1196fc-02da-4cd7-bf2";
const LOGIN="gcloud auth application-default login --scopes=https://www.googleapis.com/auth/webmasters.readonly,https://www.googleapis.com/auth/cloud-platform";
const days=Math.min(240,Math.max(1,parseInt(process.argv[process.argv.indexOf("--days")+1],10)||28));
const stop=(...lines)=>{console.error(["Setup needed:",...lines].join("\n"));process.exit(1)};

let token;
try{token=execSync("gcloud auth application-default print-access-token",{encoding:"utf8",timeout:60000,stdio:["ignore","pipe","pipe"]}).trim()}
catch{stop("The Google login has expired or is missing. Run this once and sign in with the account that owns solosaas.co in Search Console:",LOGIN)}

async function api(url,body){
  const r=await fetch(url,{method:"POST",signal:AbortSignal.timeout(45000),body:JSON.stringify(body),
    headers:{Authorization:"Bearer "+token,"x-goog-user-project":QUOTA,"Content-Type":"application/json"}});
  const data=await r.json().catch(()=>({}));
  if(!r.ok)throw new Error(`${r.status} ${data.error?.message||"no message"}`);
  return data;
}
const iso=t=>new Date(t).toISOString().slice(0,10),DAY=86400000;
const now=new Date(),today=[now.getFullYear(),now.getMonth()+1,now.getDate()].map(n=>String(n).padStart(2,"0")).join("-");
const end=Date.parse(today)-3*DAY; // Final data is about three days behind.
const current=[iso(end-(days-1)*DAY),iso(end)],previous=[iso(end-(2*days-1)*DAY),iso(end-days*DAY)];

async function rows([startDate,endDate],dimensions){
  const all=[];
  for(let startRow=0;;startRow+=5000){
    const {rows:got=[]}=await api(`https://www.googleapis.com/webmasters/v3/sites/${encodeURIComponent(PROPERTY)}/searchAnalytics/query`,{startDate,endDate,dimensions,rowLimit:5000,startRow,dataState:"final"});
    all.push(...got);
    if(got.length<5000)return all;
  }
}
const inspect=async path=>{
  try{
    const {inspectionResult:{indexStatusResult:s={}}}=await api("https://searchconsole.googleapis.com/v1/urlInspection/index:inspect",{inspectionUrl:SITE+path,siteUrl:PROPERTY});
    return {path,indexed:s.verdict==="PASS",state:s.coverageState||"Unknown",crawled:s.lastCrawlTime?.slice(0,10)||"never"};
  }catch(e){return {path,indexed:null,state:"Couldn't check: "+e.message,crawled:"?"}}
};
const paths=[...publicFiles().get("sitemap.xml").matchAll(/<loc>([^<]+)/g)].map(m=>m[1].slice(SITE.length));

let total,before,pages,queries,oldQueries,index;
try{
  [total,before,pages,queries,oldQueries,index]=await Promise.all([rows(current,[]),rows(previous,[]),rows(current,["page"]),rows(current,["query","page"]),rows(previous,["query","page"]),Promise.all(paths.map(inspect))]);
}catch(e){stop(`Search Console answered: ${e.message}`,"If this is a login problem, run:",LOGIN)}

const flat=r=>({query:r.keys[0],path:(r.keys[1]||r.keys[0]).replace(SITE,""),clicks:r.clicks,impressions:r.impressions,ctr:r.ctr,position:r.position});
const cell=v=>String(v).replace(/\|/g,"\\|").replace(/\s+/g," ");
const table=(head,body)=>body.length?[head,head.map(()=>"---"),...body].map(r=>`| ${r.map(cell).join(" | ")} |`).join("\n"):"None.";
const n1=n=>n.toFixed(1),pct=n=>(n*100).toFixed(1)+"%";
const sum=r=>r[0]?[r[0].clicks,r[0].impressions,pct(r[0].ctr),n1(r[0].position)]:[0,0,"–","–"];
const old=new Map(oldQueries.map(flat).map(r=>[r.query+r.path,r]));
const list=queries.map(flat).sort((a,b)=>b.impressions-a.impressions);
const byPage=new Map(pages.map(flat).map(r=>[r.path,r]));
const line=r=>[r.query,r.path,r.impressions,r.clicks,pct(r.ctr),n1(r.position),old.has(r.query+r.path)?n1(old.get(r.query+r.path).position):"new"];
const head=["Search","Page","Impressions","Clicks","CTR","Position","Before"];
const report=`# Search Console, ${today}

${current.join(" to ")}, compared with ${previous.join(" to ")}. Google hides rare searches, so the lists don't add up to the totals.

## Totals

${table(["","Clicks","Impressions","CTR","Position"],[["Now",...sum(total)],["Before",...sum(before)]])}

## Our pages

${table(["Page","In Google","Google says","Last crawl","Impressions","Clicks","Position"],index.map(i=>{const p=byPage.get(i.path);return [i.path,i.indexed===null?"?":i.indexed?"yes":"no",i.state,i.crawled,p?.impressions||0,p?.clicks||0,p?n1(p.position):"–"]}))}

## Other addresses that Google shows

${table(["Page","Impressions","Clicks"],[...byPage.values()].filter(p=>!paths.includes(p.path)).map(p=>[p.path,p.impressions,p.clicks]))}

## Within reach (position 8 to 30, 10 or more impressions)

${table(head,list.filter(r=>r.position>=8&&r.position<=30&&r.impressions>=10).slice(0,30).map(line))}

## Seen but rarely clicked (top 10, 30 or more impressions, CTR under 1%)

${table(head,list.filter(r=>r.position<=10&&r.impressions>=30&&r.ctr<.01).slice(0,20).map(line))}

## Top searches

${table(head,list.slice(0,40).map(line))}
`;
const out=fileURLToPath(new URL("./reports/",import.meta.url));
mkdirSync(out,{recursive:true});
writeFileSync(out+`gsc-${today}.md`,report);
writeFileSync(out+"gsc-latest.json",JSON.stringify({current,previous,total,before,index,pages:pages.map(flat),queries:list,oldQueries:[...old.values()]},null,1));
console.log(report);
