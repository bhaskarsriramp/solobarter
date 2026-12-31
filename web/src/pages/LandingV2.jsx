import React,{useRef} from "react";
import {ArrowRight,ChartNoAxesColumn,Check,CreditCard,Globe2,LifeBuoy,LoaderCircle,Mail,Plus} from "lucide-react";
import {COMPARE_LINKS,COMPANY_LINKS,ORG} from "../../seo/site.mjs";
import "./landingV2.css";

const steps=[
  ["Paste your URL","We read your public site to see what you offer and use."],
  ["Check your needs","Review the needs our scan suggests. It’s a starting point, not a verdict."],
  ["See your matches","Get relevant tools, and see which of your needs each one fits."]
];
const tools=[["Payments",CreditCard],["Email marketing",Mail],["Analytics",ChartNoAxesColumn],["Customer support",LifeBuoy]];
const compare=[
  ["Same list for everyone","Matches based on your product"],
  ["Focus on backlinks and DR","Focus on relevance"],
  ["Launch-day attention","Matches based on ongoing needs"]
];
const faq=[
  ["Is it free?","Yes, scanning and listing are free."],
  ["Do you sell backlinks or DR?","No. We match products by relevance."],
  ["How do you know what I need?","We scan your public site and suggest needs from what we find. Private tools don’t show up in a scan."],
  ["Do you guarantee users?","No. We show relevant matches, and founders choose what to try."]
];

const shots=[
  <span className="shot-url"><Globe2 size={17}/>yourproduct.com</span>,
  <><span><Check size={15}/>Analytics</span><span className="need"><Plus size={15}/>Lead generation</span><span className="need"><Plus size={15}/>Payments</span></>,
  <span className="shot-match"><i>I</i><span><strong>IntentPilotAI</strong>Matches Lead generation</span></span>
];

function Chart(){
  return <figure className="v2-chart">
    <svg viewBox="0 0 560 348" role="img" aria-label="Illustration: Domain Rating climbs while customers stay flat">
      <defs><linearGradient id="v2-fade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#8b90a0" stopOpacity=".16"/><stop offset="1" stopColor="#8b90a0" stopOpacity="0"/></linearGradient></defs>
      {[60,130,200,270].map(y=><path key={y} className="grid" d={`M0 ${y}H560`}/>)}
      <path className="axis" d="M0 340H560"/>
      <path fill="url(#v2-fade)" d="M0 306C90 300 130 262 205 236S330 172 400 122S490 74 548 62V340H0Z"/>
      <path className="dr" pathLength="1" d="M0 306C90 300 130 262 205 236S330 172 400 122S490 74 548 62"/>
      <path className="customers" pathLength="1" d="M0 326C120 324 210 327 320 324S470 325 548 323"/>
      <circle className="dr-dot" cx="548" cy="62" r="6"/><circle className="customers-dot" cx="548" cy="323" r="6"/>
      <text x="532" y="42" textAnchor="end">Domain Rating</text>
      <text className="blue" x="532" y="304" textAnchor="end">Customers</text>
    </svg>
  </figure>;
}

export function landingEvent(event){
  if(import.meta.env.MODE!=="launch")return;
  fetch("/api/discovery/landing-event",{method:"POST",keepalive:true,headers:{"Content-Type":"application/json"},body:JSON.stringify({event})}).catch(()=>{});
}

export default function LandingV2({session,dialog,submit,url,type,busy,error}){
  const field=useRef(null);
  function focus(event){
    landingEvent(event);
    field.current.focus({preventScroll:true});
    field.current.scrollIntoView({block:"center"});
  }
  return <div className="v2" id="top">
    {dialog&&<div className="ds v2-dialog">{dialog}</div>}
    <header><div className="v2-width">
      <a href="#top" className="v2-logo"><img src="/logo.svg" alt="" width="36" height="36"/>SoloSaaS</a>
      {session}
    </div></header>
    <main>
      <section className="v2-width v2-hero">
        <div>
          <h1>A higher DR <span>isn’t a customer</span></h1>
          <p>Backlinks can raise your Domain Rating. Paste your URL to find founders who may need your SaaS, and tools that fit your product.</p>
          <form onSubmit={submit}><Globe2 size={20} aria-hidden="true"/>
            <input ref={field} aria-label="Product website" placeholder="https://yourproduct.com" required maxLength={500} inputMode="url" autoCapitalize="none" value={url} onChange={e=>type(e.target.value)}/>
            <button className="v2-btn" disabled={busy} onClick={()=>landingEvent("scan_click")}>{busy?<><LoaderCircle className="animate-spin" size={18}/>Scanning…</>:<>Scan my product<ArrowRight size={18}/></>}</button>
          </form>
          <small role="status">{error||"Free to list. No card required."}</small>
        </div>
        <Chart/>
      </section>

      <section className="v2-soft v2-tint" id="match"><div className="v2-width v2-split">
        <div><h2>Matches with a reason, not a random list</h2><p>You see which need a tool fits, so you can skip what doesn’t apply.</p></div>
        <article className="v2-card">
          <div className="v2-tool"><img src="https://intentpilotai.com/logo.png" alt="" width="48" height="48" referrerPolicy="no-referrer" onError={e=>{e.currentTarget.hidden=true}}/>
            <div><h3>IntentPilotAI</h3><p>Get high-intent SaaS users from Reddit</p></div><span>Example</span></div>
          <dl>
            <div><dt>Need</dt><dd><b>Lead generation</b></dd></div>
            <div><dt>Why it fits</dt><dd>If your buyers ask for recommendations on Reddit, it finds those conversations, scores buying intent and drafts replies for you to review.</dd></div>
            <div><dt>Price</dt><dd>Credit packs, no subscription</dd></div>
          </dl>
        </article>
      </div></section>

      <section className="v2-width v2-pad" id="how"><h2>How it works</h2>
        <ol>{steps.map(([title,body],i)=><li key={title}><div className="v2-shot" aria-hidden="true">{shots[i]}</div><h3><b>{i+1}</b>{title}</h3><p>{body}</p></li>)}</ol>
      </section>

      <section className="v2-width v2-sides">
        <article><h2>Tools for you</h2><p>Find payments, email, analytics, support and other tools that fit what you’re building.</p>
          <ul>{tools.map(([name,Icon])=><li key={name}><Icon size={18} aria-hidden="true"/>{name}</li>)}</ul></article>
        <article><h2>Who needs you</h2><p>See founders whose products may need what you make.</p>
          <div className="v2-flow"><span><small>You offer</small>Lead generation</span><ArrowRight size={20} aria-hidden="true"/><span><small>You see</small>Products that need it</span></div></article>
      </section>

      <section className="v2-soft"><div className="v2-width v2-split">
        <div><h2>Why not another directory?</h2><p>Many directories sell backlinks and a day of attention. We focus on whether the person seeing your product has a reason to need it.</p></div>
        <table><thead><tr><th scope="col">Typical launch directory</th><th scope="col">SoloSaaS</th></tr></thead>
          <tbody>{compare.map(([a,b])=><tr key={a}><td data-label="Typical launch directory">{a}</td><td data-label="SoloSaaS"><Check size={17} aria-hidden="true"/>{b}</td></tr>)}</tbody></table>
      </div></section>

      <section className="v2-width v2-makers" id="makers">
        <div><h2>Get in front of founders who need what you built</h2><p>List your product for free and see who it may fit.</p></div>
        <button className="v2-btn" onClick={()=>focus("list_click")}>List my SaaS<ArrowRight size={18}/></button>
      </section>

      <section className="v2-width v2-split v2-faq"><h2>Frequently asked questions</h2>
        <div>{faq.map(([q,a])=><details key={q}><summary>{q}<Plus size={20} aria-hidden="true"/></summary><p>{a}</p></details>)}</div></section>

      <section className="v2-width v2-end"><div><h2>Find out what your product is missing</h2>
        <button className="v2-btn" onClick={()=>focus("scan_cta")}>Scan my product<ArrowRight size={18}/></button></div></section>
    </main>
    <footer><div className="v2-width v2-foot">
      <div><a href="#top" className="v2-logo"><img src="/logo.svg" alt="" width="30" height="30"/>SoloSaaS</a><p>Customers before Domain Rating.</p></div>
      {[["Compare",COMPARE_LINKS],["Company",COMPANY_LINKS]].map(([title,links])=><nav key={title} aria-label={title}><b>{title}</b>{links.map(([to,label])=><a key={to} href={to}>{label}</a>)}</nav>)}
    </div><div className="v2-width v2-base">© 2026 {ORG}</div></footer>
  </div>;
}
