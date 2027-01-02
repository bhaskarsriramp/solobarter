import React,{useEffect,useState} from "react";
import {useNavigate} from "react-router-dom";
import {HelpCircle} from "lucide-react";
import {PromoteGuide} from "./PromoteGuide";
import {ProAdmin,loadCheckout,priceOf,usePro} from "./Pro";
import {LinesSkeleton,OfferSkeleton,PromoteSkeleton} from "./skeletons";
import "./promote.css";

const usd=cents=>new Intl.NumberFormat("en-US",{style:"currency",currency:"USD"}).format(cents/100);
const cents=value=>Math.round(Number(value)*100);
export default function Promote({product,request,admin=false}){
  const domain=product?.domain;
  const path="/api/discovery/"+(admin?"admin/promotions":"ads");
  const [data,set]=useState(null),[error,warn]=useState(""),[busy,wait]=useState(false);
  const [guide,showGuide]=useState(null);
  const help=React.useRef(null);
  const [pro,,,noPro]=usePro(request,!admin),navigate=useNavigate();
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
  const status=!d?"":d.blocked?"Paused by admin":!d.enabled?"Promotions disabled":!d.active?"Paused":d.changed?"Review new price":d.balance<d.price&&!(d.credit?.left>=d.price)?"Balance too low":"Active";
  return <section className="ppc">
    <div className="ppc-line"><h2>{admin?"Promotions":"Promote "+product.name}</h2>
      <div className="promo-actions">
        {!admin&&<button ref={help} disabled={!d} aria-haspopup="dialog" onClick={()=>showGuide(true)}><HelpCircle size={16}/>How it works</button>}
        {admin&&<button disabled={busy} onClick={()=>reload(n=>n+1)}>Refresh</button>}
      </div>
    </div>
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
        <div className="ppc-line"><strong>{status}</strong><b>{usd(d.price)} per click</b></div>
        {d.credit?<div className="ppc-credit">
          <div><h3>Your Pro credit this month</h3><b>{usd(d.credit.left)} left</b></div>
          <progress max={d.credit.total} value={d.credit.left} aria-label="Credit left"/>
          <p>Your credit is spent first, then your wallet. It ends on {new Date(d.credit.until).toLocaleDateString([],{day:"numeric",month:"long"})}.</p>
        </div>:!pro&&!noPro?<OfferSkeleton/>:pro&&!pro.pro&&<div className="ppc-offer"><div><h3>{"Get "+usd(pro.credit).replace(".00","")+" of clicks every month FREE with Pro"}</h3><p>Plus {pro.monthly} requests a month, for {priceOf(pro)}.</p></div>
          <button type="button" onClick={()=>navigate("?"+new URLSearchParams({discover:domain,tab:"pricing"}))}>See Pro</button></div>}
        <div className="ppc-summary">{[["Wallet balance",usd(d.balance)],["Spent today",usd(d.spent)],["Paid clicks",d.clicks],["Total spend",usd(d.cost)]].map(([label,value])=><div key={label}>{label}<b>{value}</b></div>)}</div>
        <form onSubmit={checkout}><label>Add money to your wallet<select name="amount">{[1000,2500,5000,10000].map(n=><option key={n} value={n}>{usd(n)}</option>)}</select></label>
          <button disabled={!d.checkout}>Top up</button></form>
        <p>Unused wallet money is refunded after 30 days with no paid click or top-up.{d.credit&&" This doesn’t include your Pro credit."} <a href="/refunds/" target="_blank" rel="noreferrer" style={{textDecoration:"underline"}}>Refund policy</a></p>
        <form onSubmit={e=>{e.preventDefault();update({domain,price:d.price,active:true})}}>
          {(!d.active||d.changed)&&<button disabled={!d.enabled||d.blocked||(d.balance<d.price&&!(d.credit?.left>=d.price))}>Start campaign</button>}
          {d.active&&<button type="button" onClick={()=>update({domain,active:false})}>Pause</button>}
        </form>
      </>}
      <h3>Recent transactions</h3>
      {!d.history.length&&<p>No transactions yet.</p>}
      {d.history.map((r,i)=><div key={i} className="ppc-line"><div>{r.domain||(r.type==="refund"?"Refund of unused balance":"Wallet top-up")}<p>{admin&&r.email+" · "}{new Date(r.at).toLocaleString()}</p></div><b>{usd(r.cents)}</b></div>)}
    </fieldset>}
  </section>
}
