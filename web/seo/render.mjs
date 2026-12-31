/** Turns page data into plain HTML files at build time, so nothing needs JavaScript to be read. */
import {readFileSync} from "node:fs";
import {SITE,ORG,EMAIL,TITLE,DESCRIPTION,CARD,CARD_ALT,COMPARE_LINKS,COMPANY_LINKS} from "./site.mjs";
import {LEGAL_PAGES,LEGAL_UPDATED} from "./legal.mjs";
import {COMPARE_PAGES,COMPARE_UPDATED} from "./compare.mjs";

const css=readFileSync(new URL("./pages.css",import.meta.url),"utf8").replace(/\s*\n\s*/g,"");
const attr=s=>s.replace(/&(?!amp;)/g,"&amp;").replace(/"/g,"&quot;").replace(/</g,"&lt;");
const plain=s=>s.replace(/<[^>]+>/g,"");
const json=data=>`<script type="application/ld+json">${JSON.stringify(data).replace(/</g,"\\u003c")}</script>`;
const slug=s=>plain(s).toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"");
const day=iso=>new Date(iso+"T00:00:00Z").toLocaleDateString("en-GB",{day:"numeric",month:"long",year:"numeric",timeZone:"UTC"});
const organization={"@type":"Organization","@id":SITE+"/#org",name:"SoloSaaS",legalName:ORG,url:SITE+"/",logo:SITE+"/logo-512.png",email:EMAIL};

export function meta({title,description,path}){
  const url=SITE+path;
  return `<meta name="description" content="${attr(description)}">
<meta property="og:type" content="website"><meta property="og:site_name" content="SoloSaaS"><meta property="og:url" content="${url}">
<meta property="og:title" content="${attr(title)}"><meta property="og:description" content="${attr(description)}">
<meta property="og:image" content="${CARD}"><meta property="og:image:type" content="image/png"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:image:alt" content="${attr(CARD_ALT)}">
<meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${attr(title)}"><meta name="twitter:description" content="${attr(description)}"><meta name="twitter:image" content="${CARD}"><meta name="twitter:image:alt" content="${attr(CARD_ALT)}">`;
}
export const homeHead=()=>meta({title:TITLE,description:DESCRIPTION,path:"/"})+json({"@context":"https://schema.org","@graph":[organization,
  {"@type":"WebSite","@id":SITE+"/#site",name:"SoloSaaS",url:SITE+"/",description:DESCRIPTION,publisher:{"@id":SITE+"/#org"}}]});
const links=(items,here)=>items.map(([to,label])=>`<a href="${to}"${to===here?' aria-current="page"':""}>${label}</a>`).join("");
/** What a reader without JavaScript sees on the home page. */
export const homeFallback=()=>`<noscript><h1>A higher DR isn’t a customer</h1><p>SoloSaaS matches SaaS founders with tools their product needs, and shows makers which founders may need theirs. Paste your product’s URL to start. Listing is free. Please turn on JavaScript to scan your product.</p><nav>${links([...COMPARE_LINKS,...COMPANY_LINKS])}</nav></noscript>`;

function shell(page,body,data){
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${attr(page.title)}</title><link rel="canonical" href="${SITE+page.path}">
${meta(page)}
<meta name="theme-color" content="#ffffff"><link rel="icon" href="/favicon.ico" sizes="any"><link rel="icon" type="image/svg+xml" href="/favicon.svg"><link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link href="https://fonts.googleapis.com/css2?family=Geist:wght@400;500;600;700&display=swap" rel="stylesheet">
<style>${css}</style>${json({"@context":"https://schema.org","@graph":data})}</head>
<body><a class="skip" href="#main">Skip to content</a>
<header><div class="w"><a class="logo" href="/"><img src="/logo.svg" alt="" width="36" height="36">SoloSaaS</a><a class="btn small" href="/">Scan my product</a></div></header>
<main id="main">${body}</main>
<footer><div class="w"><div><a class="logo" href="/"><img src="/logo.svg" alt="" width="30" height="30">SoloSaaS</a><p>Customers before Domain Rating.</p></div>
<nav aria-label="Compare"><b>Compare</b>${links(COMPARE_LINKS,page.path)}</nav><nav aria-label="Company"><b>Company</b>${links(COMPANY_LINKS,page.path)}</nav></div>
<div class="w base">© 2026 ${ORG}</div></footer></body></html>`;
}
function legal(page){
  const dated=!["/about/","/contact/"].includes(page.path),long=page.sections.length>6;
  const body=`<div class="w doc${long?" long":""}"><div class="top"><h1>${page.h1}</h1><p class="lede">${page.lede}</p>${dated?`<p class="date">Last updated ${day(LEGAL_UPDATED)}</p>`:""}</div>
${long?`<nav class="toc" aria-label="On this page"><b>On this page</b>${page.sections.map(([t])=>`<a href="#${slug(t)}">${t}</a>`).join("")}</nav>`:""}
<div class="text">${page.sections.map(([t,html])=>`<section id="${slug(t)}"><h2>${t}</h2>${html}</section>`).join("")}</div></div>`;
  return shell(page,body,[organization,{"@type":page.path==="/about/"?"AboutPage":page.path==="/contact/"?"ContactPage":"WebPage",name:page.h1,url:SITE+page.path,description:page.description,dateModified:LEGAL_UPDATED,publisher:{"@id":SITE+"/#org"}}]);
}
function compare(page){
  const head=page.head||["",page.name,"SoloSaaS"],ours=page.guide?-1:2;
  const cell=(v,i)=>i?`<td data-label="${attr(head[i])}"${i===ours?' class="ours"':""}>${v}</td>`:`<th scope="row">${v}</th>`;
  const names=Object.fromEntries(COMPARE_LINKS);
  const body=`<article class="w cmp"><div class="top"><nav class="crumb" aria-label="Breadcrumb"><a href="/">SoloSaaS</a> / ${page.hub?"Compare":`<a href="/compare/">Compare</a> / ${names[page.path]}`}</nav>
<h1>${page.h1}</h1><p class="lede">${page.lede}</p></div>
<section class="table"><h2>${page.tableTitle||page.name+" and SoloSaaS at a glance"}</h2><table class="c${head.length}"><thead><tr>${head.map((h,i)=>h?`<th scope="col"${i===ours?' class="ours"':""}>${h}</th>`:"<td></td>").join("")}</tr></thead>
<tbody>${page.rows.map(r=>`<tr>${r.map(cell).join("")}</tr>`).join("")}</tbody></table></section>
${page.pick?`<div class="pick">${page.pick.map(([t,items])=>`<section><h2>${t}</h2><ul>${items.map(i=>`<li>${i}</li>`).join("")}</ul></section>`).join("")}</div>`:""}
<div class="text">${page.sections.map(([t,html])=>`<section><h2>${t}</h2>${html}</section>`).join("")}
<section class="faq"><h2>Questions</h2>${page.faq.map(([q,a])=>`<details><summary>${q}</summary><p>${a}</p></details>`).join("")}</section>
<p class="date">Facts read on ${page.seen} from public pages: ${page.sources.map(([u,l])=>`<a href="${u}" rel="nofollow noopener">${l}</a>`).join(", ")}. Prices and rules change, so check before you decide.${page.guide?"":` ${page.name} is a trademark of its owner and isn’t connected with SoloSaaS.`}</p></div>
<section class="end"><h2>See which founders may need your SaaS</h2><p>Paste your URL. Listing is free and needs no card.</p><a class="btn" href="/">Scan my product</a></section>
<nav class="more" aria-label="Related"><h2>Read next</h2>${links(page.related.map(r=>[r,names[r]]))}</nav></article>`;
  return shell(page,body,[organization,{"@type":"Article",headline:page.h1,description:page.description,url:SITE+page.path,image:CARD,dateModified:COMPARE_UPDATED,datePublished:COMPARE_UPDATED,author:{"@id":SITE+"/#org"},publisher:{"@id":SITE+"/#org"}},
    {"@type":"BreadcrumbList",itemListElement:[["SoloSaaS","/"],["Compare","/compare/"],...(page.hub?[]:[[names[page.path],page.path]])].map(([name,p],i)=>({"@type":"ListItem",position:i+1,name,item:SITE+p}))},
    {"@type":"FAQPage",mainEntity:page.faq.map(([q,a])=>({"@type":"Question",name:q,acceptedAnswer:{"@type":"Answer",text:plain(a)}}))}]);
}
/** Every file the build adds. It fails on a broken internal link or an over-long title, so mistakes never ship. */
export function publicFiles(){
  const files=new Map();
  const pages=[...COMPARE_PAGES.map(p=>[p,compare(p),COMPARE_UPDATED]),...LEGAL_PAGES.map(p=>[p,legal(p),LEGAL_UPDATED])];
  const known=new Set(["/",...pages.map(([p])=>p.path)]);
  for(const [p,html] of pages){
    if(p.title.length>60)throw new Error(`Title over 60 characters: ${p.path} (${p.title.length})`);
    if(p.description.length>160)throw new Error(`Description over 160 characters: ${p.path} (${p.description.length})`);
    for(const [,to] of html.matchAll(/href="(\/[a-z-]+\/)"/g))if(!known.has(to))throw new Error(`Broken link on ${p.path}: ${to}`);
    files.set(p.path.slice(1)+"index.html",html);
  }
  for(const [to] of [...COMPARE_LINKS,...COMPANY_LINKS])if(!known.has(to))throw new Error("Broken footer link: "+to);
  const latest=[LEGAL_UPDATED,COMPARE_UPDATED].sort().at(-1);
  files.set("sitemap.xml",`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${[["/",latest],...pages.map(([p,,d])=>[p.path,d])].map(([p,d])=>`  <url><loc>${SITE+p}</loc><lastmod>${d}</lastmod></url>`).join("\n")}\n</urlset>\n`);
  return files;
}
