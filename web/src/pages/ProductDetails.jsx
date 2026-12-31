import React from "react";
import { ArrowUpRight, Bookmark, Check, CheckCircle2, Globe2, Layers, Link2, Wallet, Users } from "lucide-react";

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
function useProductView(domain){
  React.useEffect(()=>{if(domain)trackProduct(domain,"view")},[domain]);
}
function Link({url,children,visit}){
  if(!/^https?:\/\//i.test(url || "")) return null;
  return <a href={url} onClick={visit?()=>trackProduct(visit,"visit"):undefined} target="_blank" rel="noopener noreferrer">{children}<ArrowUpRight size={15}/></a>;
}
function Tags({label,values}){
  if(!values?.length)return null;
  return <div className="facts"><strong>{label}</strong><div>{values.map(v=><span key={v}>{v}</span>)}</div></div>;
}
const networks={twitter:"X",linkedin:"LinkedIn",github:"GitHub",product_hunt:"Product Hunt",youtube:"YouTube",tiktok:"TikTok"};
export function OverviewAndFacts({product:p,saved,onSave,pending,error,go}){
  useProductView(p.domain);
  const pricing=p.sourcePages?.find(s=>s.kind==="pricing");
  const model=p.pricingModel==="one-time"?"One-time purchase":p.pricingModel;
  const terms=[p.hasFreePlan&&"Free plan",model!=="null"&&model,p.freeTrialDays>0&&p.freeTrialDays+"-day trial"].filter(Boolean);
  const tags=[...new Set([p.category,...(p.offers||[])].filter(Boolean))];
  const integrations=p.integrations?.join(", ");
  const socials=Object.entries(p.socials||{}).filter(([,url])=>url);
  return <>
    <section className="identity">
      {p.logoUrl&&<img src={p.logoUrl} alt="" referrerPolicy="no-referrer" onError={e=>e.target.hidden=true}/>}
      <div><h1>{p.name||p.domain}{go&&<small className="ad-label">Sponsored</small>}</h1><p>{p.tagline||p.category}</p></div>
      <div className="profile-actions">
        <button disabled={pending} aria-pressed={saved} onClick={onSave}><Bookmark size={17} fill={saved?"currentColor":"none"}/>{saved?"Saved":"Save"}</button>
        {go?<a href={go} target="_blank" rel="sponsored noopener">Visit website <ArrowUpRight size={15}/></a>:<Link url={visitUrl(p.domain)} visit={p.domain}>Visit website</Link>}
      </div>
    </section>
    {error&&<p role="alert">{error}</p>}
    <div className="overview-grid">
      <section>
        <h2>Overview</h2><p>{p.description||p.problem||p.tagline}</p>
        {!!p.features?.length&&<><h2>Key features</h2>{p.features.map(f=><div className="feature" key={f}><CheckCircle2 size={17}/>{f}</div>)}</>}
        {!!tags.length&&<div className="overview-tags">{tags.map(t=><span key={t}>{t}</span>)}</div>}
      </section>
      <aside>
        {(p.audience||p.icp?.length>0)&&<div><small>Built for</small>{p.audience||p.icp.join(", ")}</div>}
        <div><small>Pricing</small>{terms.join(" · ")||p.pricingNote||"See website for pricing"}
          {p.plans?.map((plan,i)=><p key={i}>{plan.name} {plan.price} {plan.period!=="null"&&plan.period}</p>)}
          {pricing&&<Link url={pricing.url}>See pricing</Link>}
        </div>
        {integrations&&<div><small>Works with</small>{integrations}</div>}
        {!!p.needs?.length&&<div><small>Suggested needs</small>{p.needs.join(", ")}</div>}
        {(socials.length>0||p.contactEmail)&&<div><small>Links & contact</small>
          {socials.map(([name,url])=><Link key={name} url={url}>{networks[name]||name}</Link>)}
          {p.contactEmail&&<a href={"mailto:"+p.contactEmail}>{p.contactEmail}</a>}
        </div>}
      </aside>
    </div>
    {p.screenshots?.map(src=><img key={src} loading="lazy" alt={p.name+" product preview"} src={src} referrerPolicy="no-referrer" onError={e=>e.target.hidden=true}/>)}
    {!!p.howItWorks?.length&&<details><summary>How it works</summary>{p.howItWorks.map((s,i)=><p key={i}><strong>{i+1}. {s.title} </strong>{s.description}</p>)}</details>}
  </>;
}
export default function ProductDetails({product:p}){
  useProductView(p.scannedAt&&p.domain);
  const socials=Object.entries(p.socials || {}).filter(([,v])=>v);
  const pricing=p.sourcePages?.find(s=>s.kind==="pricing");
  return <>
    <section className="identity">
      {p.logoUrl && <img src={p.logoUrl} alt="" referrerPolicy="no-referrer" onError={e=>e.target.hidden=true}/>}
      <div><small>{p.category || p.domain}</small><h1>{p.name}</h1>
      {p.tagline && <p>{p.tagline}</p>}</div>
      <Link url={visitUrl(p.domain)} visit={p.domain}>Visit website</Link>
    </section>
    <div className="profile-layout">
      <div>
        <section><h3><Globe2/>Product overview</h3><p>{p.description}</p>
          {p.problem && <><h4>Problem it solves</h4><p>{p.problem}</p></>}
          {p.features?.length>0 && <><h4>Key features</h4>{p.features.map(f=><div className="feature" key={f}><Check size={17}/>{f}</div>)}</>}
          {!!p.howItWorks?.length && <><h4>How it works</h4>{p.howItWorks.map((s,i)=><p key={i}><strong>{i+1}. {s.title} </strong>{s.description}</p>)}</>}
          {p.screenshots?.map(src=><img key={src} loading="lazy" alt={p.name+" product preview"} src={src} referrerPolicy="no-referrer" onError={e=>e.target.hidden=true}/>)}
        </section>
        <section id="pricing"><h3><Wallet/>Pricing</h3>
          <div className="terms">
            {p.pricingModel && p.pricingModel!=="null" && <b>{p.pricingModel}</b>}
            {p.hasFreePlan===true && <b>Free plan</b>}
            {!!p.freeTrialDays && <b>{p.freeTrialDays}-day trial</b>}
          </div>
          {p.pricingNote && <p>{p.pricingNote}</p>}
          {p.plans?.length?p.plans.map((plan,i)=><div className="plan" key={i}>
            <div><strong>{plan.name}</strong><strong>{plan.price} {plan.period && plan.period!=="null" && <small>· {plan.period}</small>}</strong></div>
            {plan.features.map(f=><p key={f}>{f}</p>)}
          </div>):<p>{p.pricingRead===false?"Pricing analysis was unavailable. Try rescanning.":"No plan prices were found on the pages scanned."}</p>}
          {pricing && <Link url={pricing.url}>See original pricing</Link>}
        </section>
      </div>
      <aside>
        <section><h3><Link2/>Links & contact</h3>
          <Link url={visitUrl(p.domain)} visit={p.domain}>{p.domain}</Link>
          {socials.map(([name,url])=><Link key={name} url={url}>{networks[name] || name[0].toUpperCase()+name.slice(1)}</Link>)}
          {!socials.length && <p>No social profiles found.</p>}
          {p.contactEmail && <a href={"mailto:"+p.contactEmail}>{p.contactEmail}</a>}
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
