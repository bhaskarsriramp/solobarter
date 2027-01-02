import React,{useEffect,useState} from "react";
import {useNavigate,useSearchParams} from "react-router-dom";
import {HelpCircle} from "lucide-react";
import {DistributionGuide,PromoteGuide} from "./PromoteGuide";
import {ProAdmin,loadCheckout,priceOf,usePro} from "./Pro";
import {Bar,DistributionSkeleton,LinesSkeleton,PromoteSkeleton} from "./skeletons";
import "./promote.css";

const usd=cents=>new Intl.NumberFormat("en-US",{style:"currency",currency:"USD"}).format(cents/100);
const short=cents=>usd(cents).replace(".00","");
const clicksFor=(cents,price)=>{const n=Math.floor(cents/price);return n+(n===1?" click":" clicks")};
const cents=value=>Math.round(Number(value)*100);
const date=d=>new Date(d).toLocaleDateString([],{day:"numeric",month:"long"});
export const parts={advertise:["Advertise","Bring users to your website"],distribution:["Distribution","Contact users yourself"]};

/** Requests: how many are left, and the plan that gives more. */
function Distribution({product,request,pro,failed,retry,go}){
  const [quota,set]=useState(null),[guide,showGuide]=useState(false),help=React.useRef(null);
  const close=()=>{showGuide(false);setTimeout(()=>help.current?.focus({preventScroll:true}))};
  useEffect(()=>{request("GET",undefined,"/api/discovery/messages").then(set).catch(()=>set({}))},[request]);
  if(!pro)return failed?<div role="alert"><p>{failed}</p><button onClick={retry}>Try again</button></div>:<DistributionSkeleton/>;
  const {left,total}=quota||{};
  return <>
    {guide&&<DistributionGuide product={product} pro={pro} onDismiss={close} onSee={()=>go({tab:"demand"})} onUpgrade={()=>go({tab:"pricing"},true)}/>}
    <section className="promo-card">
      <div className="promo-head"><div><h3>{left===0&&!pro.pro?"You’ve used your free requests":"Write to users who may need you"}</h3><p>A request is your first message to someone. If they reply, you can chat.</p>
        <button ref={help} type="button" className="promo-link promo-help" aria-haspopup="dialog" onClick={()=>showGuide(true)}><HelpCircle size={16}/>How it works</button></div>
        {(!quota||total>0)&&<div className="promo-balance"><small>{pro.pro?"Left this month":"Free requests left"}</small><b>{quota?left+" of "+total:<Bar w={64}/>}</b></div>}</div>
      <div className="promo-act"><button type="button" className={pro.pro?"":"is-plain"} onClick={()=>go({tab:"demand"})}>See who needs you</button></div>
    </section>
    {pro.pro?<section className="promo-card is-pro"><h3>Your plan: Pro</h3><p>{pro.cancelling?"Pro ends on ":"Renews on "}{date(pro.until)}. You get {pro.monthly} requests and {short(pro.credit)} of clicks every month.</p>
      <button type="button" className="promo-link" onClick={()=>go({tab:"pricing"})}>Manage plan</button></section>:
    <section className="promo-card is-pro">
      <h3>Contact {pro.monthly} users every month with Pro</h3>
      <table className="promo-plans"><thead><tr><td/><th scope="col">Free<small><span className="promo-mine">Your plan</span></small></th><th scope="col">Pro<small>{priceOf(pro)} a month</small></th></tr></thead>
        <tbody><tr><th scope="row">Requests</th><td>{pro.free} in total</td><td><b>{pro.monthly} every month</b></td></tr>
          <tr><th scope="row">Free clicks</th><td>None</td><td><b>{short(pro.credit)} every month</b></td></tr></tbody></table>
      <div className="promo-act">{pro.open&&<button type="button" onClick={()=>go({tab:"pricing"},true)}>Upgrade to Pro</button>}
        <button type="button" className="promo-link" onClick={()=>go({tab:"pricing"})}>{pro.open?"Compare plans":"See Pro"}</button></div>
    </section>}
  </>;
}
export default function Promote({product,request,admin=false}){
  const domain=product?.domain;
  const path="/api/discovery/"+(admin?"admin/promotions":"ads");
  const [data,set]=useState(null),[error,warn]=useState(""),[busy,wait]=useState(false);
  const [guide,showGuide]=useState(null),[amount,choose]=useState(1000),[late,setLate]=useState("");
  const help=React.useRef(null),top=React.useRef(null),paid=React.useRef(false);
  const [pro,,retry,noPro]=usePro(request,!admin),navigate=useNavigate(),[params]=useSearchParams();
  const part=!admin&&params.get("section")==="distribution"?"distribution":"advertise",ads=part==="advertise";
  const go=(where,pay)=>navigate("?"+new URLSearchParams({discover:domain,...where}),pay?{state:{upgrade:true}}:undefined);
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
  // After a top-up, the next step is at the top of the page.
  const shown=React.useRef();
  useEffect(()=>{shown.current?.scrollIntoView({block:"center"})},[late]);
  useEffect(()=>{if(paid.current&&data){paid.current=false;top.current?.scrollIntoView({block:"center"})}},[data]);
  async function run(fn){
    wait(true);warn("");
    try{await fn();reload(n=>n+1)}catch(e){warn(e.message)}
    finally{wait(false)}
  }
  const update=body=>run(()=>request("POST",body,admin?path:path+"/campaign"));
  function checkout(e){
    e.preventDefault();
    run(async()=>{
      await loadCheckout();
      const order=await request("POST",{domain,cents:amount},path+"/order");
      await new Promise((resolve,reject)=>{
        new window.Razorpay({...order,name:"SoloSaaS",description:"Prepaid promotion balance",
          modal:{ondismiss:resolve},handler:result=>request("POST",result,path+"/verify").then(r=>{if(r.paid)paid.current=true;else setLate("Your payment is being confirmed.");resolve()},
            ()=>{setLate("Your payment went through, but we couldn’t confirm it yet.");resolve()})}).open();
      });
    });
  }
  const d=data;
  const funded=!!d&&(d.balance>=d.price||d.credit?.left>=d.price),running=!!d&&d.active&&d.enabled&&!d.blocked&&!d.changed&&funded;
  const more="Add money below";
  const [status,next]=!d?[]:d.blocked?["Paused by admin","Contact us if you have a question."]:!d.enabled?["Promotions are off","You can’t start a campaign right now."]:
    d.active&&d.changed?["Review new price","The price per click changed. Start again to accept it."]:
    !funded?[d.active||d.clicks?"Out of clicks":"Get more users to your website",more+(d.active||d.clicks?" to continue.":". You pay only when a user visits.")]:
    d.active?["Active","You pay only when a user visits your website."]:[d.clicks?"Paused":"Ready to start","You pay only when a user visits your website."];
  return <section className="ppc">
    <div className="ppc-line"><h2>{admin?"Promotions":"Promote "+product.name}</h2>
      <div className="promo-actions">
        {admin&&<button disabled={busy} onClick={()=>reload(n=>n+1)}>Refresh</button>}
      </div>
    </div>
    {!admin&&<div className="promo-parts" role="group" aria-label="Promote">{Object.entries(parts).map(([id,[name,text]])=><button key={id} aria-pressed={id===part} onClick={()=>go({tab:"promote",...(id==="advertise"?{}:{section:id})})}><b>{name}</b><small>{text}</small></button>)}</div>}
    {!admin&&<p className="promo-about" aria-hidden="true">{parts[part][1]}</p>}
    {!ads&&<Distribution product={product} request={request} pro={pro} failed={noPro} retry={retry} go={go}/>}
    {ads&&<>
    {!admin&&d&&(guide??!d.guideSeen)&&<PromoteGuide product={product} data={d} onDismiss={dismiss}/>}
    {d&&(!d.checkout||d.mode==="test")&&<p>{!d.checkout?"Wallet top-ups are currently unavailable.":"Test mode · No real charges"}</p>}
    {error&&<p role="alert">{error}</p>}
    {!d&&!error&&(admin?<LinesSkeleton/>:<PromoteSkeleton/>)}
    {admin&&<ProAdmin request={request}/>}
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
        <div ref={top} className={"promo-run"+(running?" is-on":!funded&&!d.active&&!d.clicks?" is-new":"")}>
          <div><strong className="promo-status">{status}</strong><p>{next}</p>
            <button ref={help} type="button" className="promo-link promo-help" aria-haspopup="dialog" onClick={()=>showGuide(true)}><HelpCircle size={16}/>How it works</button></div>
          <form onSubmit={e=>{e.preventDefault();update({domain,price:d.price,active:true})}}>
            <span>{usd(d.price)} per click</span>
            {/* Shown only when it works. Until then, the cards below are the way forward. */}
            {(!d.active||d.changed)&&d.enabled&&!d.blocked&&funded&&<button>Start campaign</button>}
            {d.active&&<button type="button" onClick={()=>update({domain,active:false})}>Pause</button>}
          </form>
        </div>
        {d.credit&&<section className="promo-card is-pro">
          <div className="promo-head"><div><h3>Your Pro clicks</h3><p>Used first, until {date(d.credit.until)}.</p></div><div className="promo-balance"><small>{clicksFor(d.credit.left,d.price)}</small><b>{usd(d.credit.left)} left</b></div></div>
          <progress max={d.credit.total} value={d.credit.left} aria-label="Pro clicks left"/>
        </section>}
        <form className="promo-card promo-wallet" onSubmit={checkout}>
          <div className="promo-head"><div><h3>{d.credit?"Want more clicks?":"Add money to your wallet"}</h3><p>{d.credit?"Your wallet is used after your Pro clicks.":"One payment. It isn’t a subscription."}</p></div>
            <div className="promo-balance"><small>Wallet balance</small><b>{usd(d.balance)}</b></div></div>
          <fieldset className="promo-amounts"><legend>Choose an amount</legend>{[1000,2500,5000,10000].map(n=><label key={n}>
            <input type="radio" name="amount" value={n} checked={amount===n} onChange={()=>choose(n)}/><b>{short(n)}</b><small>{clicksFor(n,d.price)}</small></label>)}</fieldset>
          <button disabled={!d.checkout}>Add {short(amount)}</button>
          {late&&<p ref={shown} role="status" className="promo-late">{late} Don’t pay again. Refresh this page in a few minutes.</p>}
          <p>Unused wallet money is refunded after 30 days with no paid click or top-up.{d.credit&&" This doesn’t include your Pro clicks."} <a href="/refunds/" target="_blank" rel="noreferrer">Refund policy</a></p>
        </form>
        {pro&&!pro.pro&&<p className="promo-tip">Get {short(pro.credit)} of clicks every month FREE with Pro. <button type="button" onClick={()=>go({tab:"promote",section:"distribution"})}>See Pro</button></p>}
        <h3>Results</h3>
        <div className="ppc-summary">{[["Paid clicks",d.clicks],["Spent today",usd(d.spent)],["Total spend",usd(d.cost)]].map(([label,value])=><div key={label}>{label}<b>{value}</b></div>)}</div>
      </>}
      <h3>Recent transactions</h3>
      {!d.history.length&&<p>No transactions yet.</p>}
      {d.history.map((r,i)=><div key={i} className="ppc-line"><div>{r.domain||(r.type==="refund"?"Refund of unused balance":"Wallet top-up")}<p>{admin&&r.email+" · "}{new Date(r.at).toLocaleString()}</p></div><b>{usd(r.cents)}</b></div>)}
    </fieldset>}</>}
  </section>
}
