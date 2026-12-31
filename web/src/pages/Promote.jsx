import React,{useEffect,useState} from "react";
import {X,Megaphone,HelpCircle,MousePointerClick,Wallet,ArrowRight,Layers} from "lucide-react";
import "./promote.css";

const usd=cents=>new Intl.NumberFormat("en-US",{style:"currency",currency:"USD"}).format(cents/100);
const cents=value=>Math.round(Number(value)*100);
function loadCheckout(){
  if(window.Razorpay)return Promise.resolve();
  return new Promise((resolve,reject)=>{
    const script=document.createElement("script");
    script.src="https://checkout.razorpay.com/v1/checkout.js";
    script.onload=resolve;
    script.onerror=()=>reject(new Error("Could not load checkout."));
    document.head.append(script);
  });
}

function PromoteGuide({product,data,onDismiss}){
  const ref=React.useRef(null);
  const budget=[1000,2500,5000,10000].find(n=>n>=data.price);
  const clicks=Math.floor(budget/data.price);
  React.useLayoutEffect(()=>{
    const dialog=ref.current;
    dialog.showModal();
    return ()=>dialog.close();
  },[]);
  return <dialog className="promo-guide" ref={ref} aria-labelledby="guide-title"
    onCancel={e=>{e.preventDefault();onDismiss()}}>
    <div className="guide-bar"><span><Megaphone size={19}/> How Promote works</span>
      <button aria-label="Close guide" onClick={onDismiss}><X size={21}/></button>
    </div>
    <div className="guide-body">
      <h2 id="guide-title">Reach founders who need what you offer</h2>
      <p>Promote puts <strong>{product.name}</strong> ahead of free listings in <strong>Tools for you</strong> when your product matches a founder’s needs.</p>
      <div className="guide-layout">
        <div className="guide-steps">
          <div><Layers/><section><strong>Get matched by relevance</strong>
            <p>SoloSaaS compares what you offer with each product’s needs. Matching paid listings appear first and carry a Sponsored label.</p></section></div>
          <div><MousePointerClick/><section><strong>Pay only for Visit clicks</strong>
            <p>Each valid sponsored Visit click costs {usd(data.price)}. Impressions, profile views and saves are free. Repeat clicks from the same account on your product cost nothing extra that UTC day.</p></section></div>
          <div><Wallet/><section><strong>Stay in control of spending</strong>
            <p>Top up your wallet, set an optional daily limit and start your campaign. Pause anytime. If your budget runs out, your free listing stays visible.</p></section></div>
        </div>
        <aside>
          <small>Example budget</small>
          <div className="guide-math"><b>{usd(budget)}</b><ArrowRight/><b>{clicks} {clicks===1?"click":"clicks"}</b></div>
          <p>At {usd(data.price)} per click, this balance covers up to {clicks} paid {clicks===1?"click":"clicks"}. Actual visits depend on demand.</p>
          <div className="guide-example"><strong>{product.name}</strong><span className="ad-label">Sponsored</span></div>
          <p>Track paid clicks and spending in Promote.</p>
        </aside>
      </div>
      <button className="guide-done" onClick={onDismiss}>Go to Promote <ArrowRight size={17}/></button>
      {!data.checkout?<p>Wallet top-ups are currently unavailable.</p>:data.mode==="test"&&<p>Test mode · No real charges</p>}
    </div>
  </dialog>;
}

export default function Promote({product,request,admin=false}){
  const domain=product?.domain;
  const path="/api/discovery/"+(admin?"admin/promotions":"ads");
  const [data,set]=useState(null),[error,warn]=useState(""),[busy,wait]=useState(false);
  const [guide,showGuide]=useState(null);
  const help=React.useRef(null);
  function dismiss(){
    showGuide(false);
    help.current?.focus();
    if(!data.guideSeen)request("POST",{},path+"/guide-seen")
      .then(()=>set(prev=>({...prev,guideSeen:true})))
      .catch(()=>warn("Couldn’t save your preference. The guide may appear again."));
  }
  const [revision,reload]=useState(0);
  useEffect(()=>{
    let current=true;
    request("GET",undefined,path+(admin?"":"?domain="+encodeURIComponent(domain)))
      .then(r=>{if(current){set(r);warn("")}}).catch(e=>{if(current)warn(e.message)});
    return ()=>{current=false};
  },[domain,path,admin,request,revision]);
  async function run(fn){
    wait(true);warn("");
    try{await fn();reload(n=>n+1)}catch(e){warn(e.message)}
    finally{wait(false)}
  }
  const update=body=>run(()=>request("POST",body,admin?path:path+"/campaign"));
  function checkout(e){
    e.preventDefault();
    const amount=Number(new FormData(e.currentTarget).get("amount"));
    run(async()=>{
      await loadCheckout();
      const order=await request("POST",{domain,cents:amount},path+"/order");
      await new Promise((resolve,reject)=>{
        new window.Razorpay({...order,name:"SoloSaaS",description:"Prepaid promotion balance",
          modal:{ondismiss:resolve},handler:result=>request("POST",result,path+"/verify").then(resolve,reject)}).open();
      });
    });
  }
  const d=data;
  const status=!d?"":d.blocked?"Paused by admin":!d.enabled?"Promotions disabled":!d.active?"Paused":d.changed?"Review new price":d.balance<d.price?"Balance too low":d.limit&&d.limit-d.spent<d.price?"Daily limit reached":"Active";
  return <section className="ppc">
    <div className="ppc-line"><h2>{admin?"Sponsored listings":"Promote "+product.name}</h2>
      <div className="promo-actions">
        {!admin&&<button ref={help} disabled={!d} aria-haspopup="dialog" onClick={()=>showGuide(true)}><HelpCircle size={16}/>How it works</button>}
        <button disabled={busy} onClick={()=>reload(n=>n+1)}>Refresh</button>
      </div>
    </div>
    {!admin&&d&&(guide??!d.guideSeen)&&<PromoteGuide product={product} data={d} onDismiss={dismiss}/>}
    {d&&<p>{!d.checkout?"Wallet top-ups are currently unavailable.":d.mode==="test"?"Test mode · No real charges":"Prepaid promotions · USD"}</p>}
    {error&&<p role="alert">{error}</p>}
    {!d&&!error&&<p>Loading…</p>}
    {d&&<fieldset disabled={busy} key={revision}>
      {admin?<><form onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);update({price:cents(f.get("price")),paused:f.has("paused")})}}>
        <label>Price per click (USD)<input type="number" name="price" min=".01" max="100" step=".01" required defaultValue={d.price/100}/></label>
        <label><input type="checkbox" name="paused" defaultChecked={d.paused}/> Pause all</label>
        <button>Save settings</button>
      </form>
      <p>{d.enabled?"Serving enabled on server.":"Serving disabled on server."} Price changes require founders to restart affected campaigns.</p>
      <h3>Campaigns</h3>
      {!d.campaigns.length&&<p>No campaigns yet.</p>}
      {d.campaigns.map(c=><div className="ppc-line" key={c.domain}><div><b>{c.domain}</b><p>{c.owner} · {c.active&&c.price===d.price?"Enabled":"Paused"} · {usd(c.spent)} spent today</p></div>
        <button onClick={()=>update({domain:c.domain,blocked:!c.blocked})}>{c.blocked?"Unblock":"Block"}</button></div>)}
      </>:<>
        <div className="ppc-line"><strong>{status}</strong><b>{usd(d.price)} per valid Visit click</b></div>
        <p>Relevant funded listings appear first in Tools for you. Profile views and saves are free. One click per account per product per UTC day can be charged.</p>
        <div className="ppc-summary">{[["Wallet balance",usd(d.balance)],["Spent today",usd(d.spent)],["Paid clicks",d.clicks],["Total spend",usd(d.cost)]].map(([label,value])=><div key={label}>{label}<b>{value}</b></div>)}</div>
        <form onSubmit={checkout}><label>Prepaid wallet<select name="amount">{[1000,2500,5000,10000].map(n=><option key={n} value={n}>{usd(n)}</option>)}</select></label>
          <button disabled={!d.checkout}>Top up</button></form>
        <form onSubmit={e=>{e.preventDefault();update({domain,price:d.price,active:true,limit:cents(new FormData(e.currentTarget).get("limit"))})}}>
          <label>Daily limit in USD (optional)<input name="limit" type="number" step=".01" min={d.price/100} max="10000" placeholder="No limit" defaultValue={d.limit?d.limit/100:""}/></label>
          <button disabled={!d.enabled||d.blocked||d.balance<d.price}>{d.active&&!d.changed?"Update campaign":"Start campaign"}</button>
          {d.active&&<button type="button" onClick={()=>update({domain,active:false})}>Pause</button>}
        </form>
      </>}
      <h3>Recent transactions</h3>
      {!d.history.length&&<p>No transactions yet.</p>}
      {d.history.map((r,i)=><div key={i} className="ppc-line"><div>{r.domain||"Wallet top-up"}<p>{admin&&r.email+" · "}{new Date(r.at).toLocaleString()}</p></div><b>{usd(r.cents)}</b></div>)}
    </fieldset>}
  </section>
}
