import React from "react";
import { ArrowUpRight, Bookmark, Check, CheckCircle2, Globe2, Layers, Link2, Users } from "lucide-react";

export function visitUrl(domain){
  const url=new URL("https://"+domain);
  url.searchParams.set("ref","solosaas");
  url.searchParams.set("utm_source","solosaas");
  return url.href;
}

export function trackProduct(domain,action){
  fetch("/api/discovery/activity",{method:"POST",keepalive:true,headers:{"Content-Type":"application/json"},
    body:JSON.stringify({domain,action})}).catch(()=>{});
}
/** Our cached copy first, then the original address, then `fallback`. */
export function Logo({product:p,fallback=null,...rest}){
  const [failed,fail]=React.useState(0),[ready,arrive]=React.useState("");
  React.useEffect(()=>fail(0),[p.domain,p.logoUrl]);
  if(!p.logoUrl||failed>1)return fallback;
  const src=failed?p.logoUrl:"/api/discovery/logo?"+new URLSearchParams({domain:p.domain,v:Date.parse(p.updatedAt)||0});
  return <img key={src} src={src} alt="" referrerPolicy="no-referrer" className={ready===src?undefined:"sk"} onLoad={()=>arrive(src)} onError={()=>fail(n=>n+1)} {...rest}/>;
}
function useProductView(domain){
  React.useEffect(()=>{if(domain)trackProduct(domain,"view")},[domain]);
}
/** Counts a visit for a normal click and for the middle mouse button, which opens a new tab. */
export const countVisit=domain=>({onClick:()=>trackProduct(domain,"visit"),onAuxClick:e=>{if(e.button===1)trackProduct(domain,"visit")}});
function Link({url,children,visit}){
  if(!/^https?:\/\//i.test(url || "")) return null;
  return <a href={url} {...(visit?countVisit(visit):{})} target="_blank" rel="noopener noreferrer">{children}<ArrowUpRight size={15}/></a>;
}
function Tags({label,values}){
  if(!values?.length)return null;
  return <div className="facts"><strong>{label}</strong><div>{values.map(v=><span key={v}>{v}</span>)}</div></div>;
}
const networks={twitter:"X",linkedin:"LinkedIn",github:"GitHub",product_hunt:"Product Hunt",youtube:"YouTube",tiktok:"TikTok"};
export function OverviewAndFacts({product:p,saved,onSave,pending,error,go,tabs,panel,reach}){
  useProductView(p.domain);
  const tags=[...new Set([p.category,...(p.offers||[])].filter(Boolean))];
  const integrations=p.integrations?.join(", ");
  const socials=Object.entries(p.socials||{}).filter(([,url])=>url);
  return <>
    <section className="identity">
      <Logo product={p}/>
      <div><h1>{p.name||p.domain}</h1><p>{p.tagline||p.category}</p></div>
      <div className="profile-actions">
        <button disabled={pending} aria-pressed={saved} onClick={onSave}><Bookmark size={17} fill={saved?"currentColor":"none"}/>{saved?"Saved":"Save"}</button>
        {reach}
        {go?<a href={go} target="_blank" rel="sponsored noopener">Visit <ArrowUpRight size={15}/></a>:<Link url={visitUrl(p.domain)} visit={p.domain}>Visit</Link>}
      </div>
    </section>
    {error&&<p role="alert">{error}</p>}
    {tabs}
    {panel||<>
    <div className="overview-grid">
      <section>
        <h2>Overview</h2><p>{p.description||p.problem||p.tagline}</p>
        {!!p.features?.length&&<><h2>Key features</h2>{p.features.map(f=><div className="feature" key={f}><CheckCircle2 size={17}/>{f}</div>)}</>}
        {!!tags.length&&<div className="overview-tags">{tags.map(t=><span key={t}>{t}</span>)}</div>}
      </section>
      <aside>
        {(p.audience||p.icp?.length>0)&&<div><small>Built for</small>{p.audience||p.icp.join(", ")}</div>}
        {integrations&&<div><small>Works with</small>{integrations}</div>}
        {!!p.needs?.length&&<div><small>Suggested needs</small>{p.needs.join(", ")}</div>}
        {socials.length>0&&<div><small>Links</small>
          {socials.map(([name,url])=><Link key={name} url={url}>{networks[name]||name}</Link>)}
        </div>}
      </aside>
    </div>
    {p.screenshots?.map(src=><img key={src} loading="lazy" alt={p.name+" product preview"} src={src} referrerPolicy="no-referrer" onError={e=>e.target.hidden=true}/>)}
    {!!p.howItWorks?.length&&<details><summary>How it works</summary>{p.howItWorks.map((s,i)=><p key={i}><strong>{i+1}. {s.title} </strong>{s.description}</p>)}</details>}
    </>}
  </>;
}
export default function ProductDetails({product:p}){
  useProductView(p.scannedAt&&p.domain);
  const socials=Object.entries(p.socials || {}).filter(([,v])=>v);
  return <>
    <section className="identity">
      <Logo product={p}/>
      <div><small>{p.category || p.domain}</small><h1>{p.name}</h1>
      {p.tagline && <p>{p.tagline}</p>}</div>
      <Link url={visitUrl(p.domain)} visit={p.domain}>Visit</Link>
    </section>
    <div className="profile-layout">
      <div>
        <section><h3><Globe2/>Product overview</h3><p>{p.description}</p>
          {p.problem && <><h4>Problem it solves</h4><p>{p.problem}</p></>}
          {p.features?.length>0 && <><h4>Key features</h4>{p.features.map(f=><div className="feature" key={f}><Check size={17}/>{f}</div>)}</>}
          {!!p.howItWorks?.length && <><h4>How it works</h4>{p.howItWorks.map((s,i)=><p key={i}><strong>{i+1}. {s.title} </strong>{s.description}</p>)}</>}
          {p.screenshots?.map(src=><img key={src} loading="lazy" alt={p.name+" product preview"} src={src} referrerPolicy="no-referrer" onError={e=>e.target.hidden=true}/>)}
        </section>
      </div>
      <aside>
        <section><h3><Link2/>Links</h3>
          <Link url={visitUrl(p.domain)} visit={p.domain}>{p.domain}</Link>
          {socials.map(([name,url])=><Link key={name} url={url}>{networks[name] || name[0].toUpperCase()+name.slice(1)}</Link>)}
          {!socials.length && <p>No social profiles found.</p>}
        </section>
        <section><h3><Users/>Audience & fit</h3><p>{p.audience}</p>
          <Tags label="Ideal customers" values={p.icp}/>
          <Tags label="Product offers" values={p.offers}/>
          <Tags label="Suggested needs" values={p.needs}/>
        </section>
        {(p.integrations?.length>0 || p.stack?.length>0) && <section><h3><Layers/>Technology</h3>
          <Tags label="Integrations" values={p.integrations}/>
          <Tags label="Detected stack" values={p.stack?.map(t=>t.name)}/>
        </section>}
      </aside>
    </div>
  </>;
}
