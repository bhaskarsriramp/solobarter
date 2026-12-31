import React,{useRef} from "react";
import {ArrowUpRight,AudioLines,ChartNoAxesColumn,Check,Globe2,Layers,LoaderCircle,Mail,Plus,Radar,Users,Video} from "lucide-react";
import "./discoveryLanding.css";

function Orbit() {
  return <div className="ds-orbit" aria-hidden="true">
    <svg viewBox="0 0 1280 550" preserveAspectRatio="none" fill="none">
      <path d="M-30 82C140 6 268 170 143 238S22 139 112 202Q218 279 199 360T-30 469M1310 95Q1054 19 1091 179C1122 316 1273 219 1185 184S1007 360 1123 426Q1210 478 1320 421" stroke="#abb2cc" strokeWidth="1.6" strokeDasharray="6 7"/>
    </svg>
    {[Video,ChartNoAxesColumn,Mail,AudioLines].map((Icon,i)=><i key={i}><Icon size="53%" strokeWidth={2.25}/></i>)}
  </div>;
}
const steps=[
  ["Paste your URL","We read your public site to see what you offer and use."],
  ["Check your needs","Review the tools and needs suggested by the scan."],
  ["See your matches","Explore relevant tools and see which needs they match."]
];
const faq=[
  ["Is it free?","Yes, scanning and listing are free."],
  ["Do you sell backlinks or DR?","No. We match products by relevance."],
  ["How do you know what I need?","We use your public site to suggest what might help. Private tools don’t show up in a scan."],
  ["Do you guarantee users?","No. We show relevant matches, and founders choose what to try."]
];

export function landingEvent(event){
  if(import.meta.env.MODE!=="launch")return;
  fetch("/api/discovery/landing-event",{method:"POST",keepalive:true,headers:{"Content-Type":"application/json"},body:JSON.stringify({event})}).catch(()=>{});
}

export default function DiscoveryLanding({session,dialog,submit,url,type,busy,error,items}){
  const field=useRef(null);
  function focus(event){
    landingEvent(event);
    field.current.focus({preventScroll:true});
    field.current.scrollIntoView({block:"center"});
  }
  return <div className="ds solo-home" id="top">{dialog}
    <header><nav className="ds-width"><a href="#top" className="ds-logo"><img src="/logo-128.png" alt=""/>SoloSaaS</a>
      <a href="#how">How it works</a><a href="#makers">For SaaS makers</a>
      {session}
      <a className="ds-library" href={items.length?"?product="+encodeURIComponent(items[0].domain):"#matches"}><Layers size={17}/>{items.length?"My products":"View example"}</a>
    </nav></header>
    <main>
      <section className="ds-hero"><Orbit/>
        <div className="ds-tag"><Radar size={16}/>Founder discovery</div>
        <h1>A higher DR<br/><span>isn’t a customer.</span></h1>
        <p>Backlinks can raise your Domain Rating. Paste your URL to find founders who may need your SaaS and tools that fit your product.</p>
        <form onSubmit={submit}><Globe2 size={21}/><input ref={field} aria-label="Product website" placeholder="https://yourproduct.com" required maxLength={500} inputMode="url" value={url} onChange={e=>type(e.target.value)}/>
          <button disabled={busy} className="ds-btn" onClick={()=>landingEvent("scan_click")}>{busy?<><LoaderCircle className="animate-spin" size={19}/>Scanning…</>:<>Scan my product <ArrowUpRight size={19}/></>}</button>
        </form>
        <small role="status">{error||"Free to scan. Free to list."}</small>
      </section>
      <div className="ds-width">
        <section className="ds-board home-example" id="matches">
          <div><span className="ds-tag">Example</span><h2>Matches with a reason, not a random list</h2></div>
          <article>
            <div className="home-need"><Radar size={19}/>Need · Lead generation</div>
            <h3>IntentPilotAI</h3>
            <p>If your buyers ask for recommendations on Reddit, IntentPilotAI finds those conversations, scores buying intent and drafts replies for you to review.</p>
          </article>
        </section>
        <section className="home-section" id="how">
          <h2>How it works</h2>
          <ol>{steps.map(([title,body],i)=><li key={title}><b>{i+1}</b><h3>{title}</h3><p>{body}</p></li>)}</ol>
        </section>
        <section className="home-pair">
          <article><span><Layers size={18}/>For your product</span><h2>Tools for you</h2><p>Find payments, email, analytics, support and other tools that fit what you're building.</p></article>
          <article><span><Users size={18}/>For your growth</span><h2>Who needs you</h2><p>See founders whose products may need what you make.</p></article>
        </section>
        <section className="home-section home-compare">
          <div><h2>What makes SoloSaaS different?</h2><p>Many directories sell backlinks and a day of attention. We focus on whether the person seeing your product has a reason to need it.</p></div>
          <table><thead><tr><th>Typical launch directory</th><th>SoloSaaS</th></tr></thead>
            <tbody>{[["Same list for everyone","Matches based on your product"],["Focus on backlinks and DR","Focus on relevance"],["Launch-day attention","Matches based on ongoing needs"]].map(([a,b])=><tr key={a}><td>{a}</td><td>{b}</td></tr>)}</tbody>
          </table>
        </section>
        <section className="home-promise"><h2>Our promise</h2>
          <ul>{["Listing is free.","Free matches are ranked by relevance.","If we find no direct match, you can still explore other products."].map(x=><li key={x}><Check size={18}/>{x}</li>)}</ul>
        </section>
        <section className="home-section home-makers" id="makers"><div><h2>Get in front of founders who need what you built</h2><p>List your product for free and see who it may fit.</p></div>
          <button className="ds-btn" onClick={()=>focus("list_click")}>List my SaaS <ArrowUpRight size={18}/></button>
        </section>
        <section className="home-section home-faq"><h2>Frequently asked questions</h2><div>{faq.map(([q,a])=><details key={q}><summary>{q}<Plus size={19}/></summary><p>{a}</p></details>)}</div></section>
        <section className="ds-board home-end"><h2>Find out what your product is missing</h2>
          <button className="ds-btn" onClick={()=>focus("scan_cta")}>Scan my product <ArrowUpRight size={18}/></button>
        </section>
      </div>
    </main>
    <footer className="ds-width">SoloSaaS<a href="#top">Back to top ↑</a></footer>
  </div>;
}
