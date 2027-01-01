/** The public page of one product, as plain HTML. The backend calls this for every visit, so it shows the current listing.
 *  It never shows suggested needs, detected technology or the contact email: those can reveal weaknesses or attract spam. */
import {readFileSync} from "node:fs";
import {shell,SITE_ORG} from "./render.mjs";
import {SITE,EMAIL} from "./site.mjs";

const css=readFileSync(new URL("./product.css",import.meta.url),"utf8").replace(/\s*\n\s*/g,"");
// Listings come from other people's websites, so every value goes through one of these three.
const text=v=>typeof v==="string"&&v!=="null"?v.trim():"";
const esc=v=>text(v).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#39;");
const link=v=>{try{const u=new URL(text(v));return u.protocol==="https:"?esc(u.href):""}catch{return ""}};
const list=v=>(Array.isArray(v)?v:[]).map(esc).filter(Boolean);
const short=(s,max)=>s.length<=max?s:s.slice(0,max-1).replace(/\s+\S*$/,"").replace(/[\s,.;:–-]+$/,"")+"…";
const networks={twitter:"X",linkedin:"LinkedIn",github:"GitHub",youtube:"YouTube",instagram:"Instagram",tiktok:"TikTok",facebook:"Facebook",medium:"Medium",discord:"Discord",product_hunt:"Product Hunt"};
const section=(title,html)=>html?`<section><h2>${title}</h2>${html}</section>`:"";
const aside=(title,html)=>html?`<div><h2>${title}</h2>${html}</div>`:"";
export const productPath=domain=>"/products/"+domain;

const script=domain=>`<script>(function(){var d=${JSON.stringify(domain).replace(/</g,"\\u003c")},c=document.getElementById("copy");
function t(a){fetch("/api/discovery/activity",{method:"POST",keepalive:true,headers:{"Content-Type":"application/json"},body:JSON.stringify({domain:d,action:a})}).catch(function(){})}
t("view");document.querySelectorAll("[data-visit]").forEach(function(a){a.addEventListener("click",function(){t("visit")})});
c.hidden=!navigator.clipboard;c.addEventListener("click",function(){navigator.clipboard.writeText(${JSON.stringify(SITE)}+"/products/"+d).then(function(){c.textContent="Copied";setTimeout(function(){c.textContent="Copy link"},2000)}).catch(function(){})})})()</script>`;

/** `owned`: a founder confirmed this product is theirs. Only then may search engines show the page. */
export function productPage(p,{owned=false,more=[]}={}){
  const name=text(p.name)||p.domain,n=esc(name),path=productPath(p.domain),tagline=text(p.tagline)||text(p.category);
  // The tagline if it fits in a search result's title, or else the category.
  const title=[tagline,text(p.category)].filter(Boolean).map(t=>name+": "+t+" | SoloSaaS").find(t=>t.length<=60)||short(name,48)+" | SoloSaaS";
  const description=short(text(p.description)||text(p.problem)||tagline||name+" on SoloSaaS.",155);
  const visit=esc("https://"+p.domain+"/?ref=solosaas&utm_source=solosaas");
  const tags=[...new Set([esc(p.category),...list(p.offers)])].filter(Boolean);
  const steps=(p.howItWorks||[]).filter(s=>text(s?.title));
  const shots=(p.screenshots||[]).map(link).filter(Boolean).slice(0,4);
  const url=encodeURIComponent(SITE+path),read=p.scannedAt&&new Date(p.scannedAt).toLocaleDateString("en-GB",{day:"numeric",month:"long",year:"numeric",timeZone:"UTC"});
  const body=`<article class="w">
${owned?"":`<div class="p-note"><p>SoloSaaS listed ${n} from its public website. Its maker hasn’t confirmed this page.</p><a href="/?product=${encodeURIComponent(p.domain)}">Is this your product?</a></div>`}
<div class="p-head"><div class="p-logo" aria-hidden="true">${esc([...name][0].toUpperCase())}${text(p.logoUrl)?`<img src="/api/discovery/logo?domain=${encodeURIComponent(p.domain)}&amp;v=${Date.parse(p.updatedAt)||0}" alt="" width="88" height="88" onerror="this.remove()">`:""}</div>
<div><h1>${n}</h1>${tagline?`<p class="lede">${esc(tagline)}</p>`:""}</div>
<a class="btn" href="${visit}" target="_blank" rel="nofollow ugc noopener" data-visit>Visit website</a></div>
<div class="p-bar"><div class="p-tags">${tags.map(t=>`<span>${t}</span>`).join("")}</div>
<div class="p-share"><button id="copy" type="button" aria-live="polite" hidden>Copy link</button><a href="https://x.com/intent/post?text=${encodeURIComponent(name+" on SoloSaaS")}&amp;url=${url}" target="_blank" rel="noopener" aria-label="Share on X">X</a><a href="https://www.linkedin.com/sharing/share-offsite/?url=${url}" target="_blank" rel="noopener" aria-label="Share on LinkedIn">LinkedIn</a></div></div>
<div class="p-grid"><div class="p-main">
${section("What it does",text(p.description)?`<p>${esc(p.description)}</p>`:"")}
${section("The problem it solves",text(p.problem)?`<p>${esc(p.problem)}</p>`:"")}
${section("Key features",list(p.features).length?`<ul class="p-checks">${list(p.features).slice(0,12).map(f=>`<li>${f}</li>`).join("")}</ul>`:"")}
${section("How it works",steps.length?`<ol class="p-steps">${steps.map(s=>`<li><b>${esc(s.title)}</b>${text(s.description)?"<br>"+esc(s.description):""}</li>`).join("")}</ol>`:"")}
${shots.length?`<section data-shots><h2>Screenshots</h2><div class="p-shots">${shots.map(s=>`<img src="${s}" alt="${n} screenshot" loading="lazy" referrerpolicy="no-referrer" onerror="var s=this.closest('[data-shots]');this.remove();s.querySelector('img')||s.remove()">`).join("")}</div></section>`:""}
</div><aside class="p-side" aria-label="Product facts">
${aside("Built for",text(p.audience)||list(p.icp).length?`<p>${esc(p.audience)||list(p.icp).join(", ")}</p>`:"")}
${aside("Works with",list(p.integrations).length?`<p>${list(p.integrations).slice(0,12).join(", ")}</p>`:"")}
${aside("Links",`<p><a href="${visit}" target="_blank" rel="nofollow ugc noopener" data-visit>${esc(p.domain)}</a>${Object.entries(networks).map(([k,label])=>[link(p.socials?.[k]),label]).filter(([u])=>u).map(([u,label])=>`<a href="${u}" target="_blank" rel="nofollow ugc noopener">${label}</a>`).join("")}</p>`)}
<p class="date">${read?`Read from the product’s public website on ${read}. `:""}Details may have changed. <a href="mailto:${EMAIL}?subject=${encodeURIComponent("Listing: "+p.domain)}">Report a mistake</a></p>
</aside></div>
<section class="end"><h2>Find tools that fit your SaaS</h2><p>Paste your URL to see what your product may be missing. Free, no card needed.</p><a class="btn" href="/">Scan my product</a></section>
${more.length?`<nav class="more" aria-label="More products"><h2>More on SoloSaaS</h2>${more.map(m=>`<a href="${productPath(esc(m.domain))}">${esc(m.name)||esc(m.domain)}</a>`).join("")}</nav>`:""}
</article>${script(p.domain)}`;
  return shell({title,description,path,css,robots:owned?"index,follow":"noindex,follow",image:owned?text(p.ogImage)&&link(p.ogImage):"",imageAlt:name},body,
    [SITE_ORG,{"@type":"SoftwareApplication",name,description,url:"https://"+p.domain+"/",applicationCategory:text(p.category)||"BusinessApplication",operatingSystem:"Web"}]);
}
export const missingPage=()=>shell({title:"Product not found | SoloSaaS",description:"This product isn’t listed on SoloSaaS.",path:"/",robots:"noindex"},
  `<div class="w"><div class="top"><h1>This product isn’t listed</h1><p class="lede">It may have been removed, or the address has a typo.</p></div><p style="padding-bottom:72px"><a class="btn" href="/">Scan my product</a></p></div>`,[SITE_ORG]);
export const productSitemap=rows=>`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${rows.map(p=>`  <url><loc>${SITE+productPath(esc(p.domain))}</loc>${p.updatedAt?`<lastmod>${new Date(p.updatedAt).toISOString().slice(0,10)}</lastmod>`:""}</url>`).join("\n")}\n</urlset>\n`;
