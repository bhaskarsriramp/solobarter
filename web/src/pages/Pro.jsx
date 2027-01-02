import React,{useCallback,useEffect,useRef,useState} from "react";
import {useLocation,useNavigate,useSearchParams} from "react-router-dom";
import {Check,LoaderCircle} from "lucide-react";
import {Sheet} from "./Messages";
import {LinesSkeleton,PlanSkeleton,PricingSkeleton} from "./skeletons";
import "./pro.css";

const root="/api/discovery/pro";
const dollars=cents=>"$"+(cents%100?(cents/100).toFixed(2):cents/100);
const priceOf=p=>p.currency==="INR"?"₹"+(p.price/100).toLocaleString("en-IN"):dollars(p.price);
const longDate=d=>new Date(d).toLocaleDateString([],{day:"numeric",month:"long",year:"numeric"});

export function loadCheckout(){
  if(window.Razorpay)return Promise.resolve();
  return new Promise((resolve,reject)=>{
    const script=document.createElement("script");
    script.src="https://checkout.razorpay.com/v1/checkout.js";
    script.onload=resolve;
    script.onerror=()=>reject(new Error("Could not load checkout."));
    document.head.append(script);
  });
}
export {priceOf};
/** The founder's plan, and whether Pro can be bought now. */
export function usePro(request,on=true){
  const [pro,set]=useState(null),[error,warn]=useState("");
  const load=useCallback(()=>request("GET",undefined,root).then(p=>{set(p);warn("");return p}).catch(e=>{warn(e.message)}),[request]);
  useEffect(()=>{if(on)load()},[on,load]);
  return [pro,set,load,error];
}
const Ticks=({items})=><ul className="pro-ticks">{items.map(([text,strong])=><li key={text}><Check size={18}/>{strong?<b>{text}</b>:<span>{text}</span>}</li>)}</ul>;
const gains=p=>[[p.monthly+" requests every month",1],[dollars(p.credit)+" of Promote clicks every month",1],["Cancel anytime"]];

/** One button for both stages: pay when Pro is open, leave your interest while it isn't. */
function ProButton({pro,busy,upgrade,want}){
  if(!pro.open&&pro.wanted)return <p className="pro-noted" role="status"><Check size={18}/>Noted. We’ll email you when Pro opens.</p>;
  return <button className="ds-btn" disabled={busy} onClick={pro.open?upgrade:want}>{busy?<LoaderCircle className="animate-spin"/>:pro.open?"Upgrade to Pro":"Tell me when Pro is ready"}</button>;
}
/** Shown in place of the request form when the free requests are used. */
export function UpgradeSheet({name,product,request,close}){
  const [pro,set,load,failed]=usePro(request),[busy,wait]=useState(false),[error,warn]=useState("");
  const navigate=useNavigate();
  const want=async()=>{wait(true);warn("");try{set(await request("POST",{},root+"/want"))}catch(e){warn(e.message)}finally{wait(false)}};
  return <Sheet title="You’ve used your free requests" close={close} busy={busy}>
    {!pro?failed?<p role="alert">{failed}</p>:<PlanSkeleton/>:<>
      <p>{pro.open?"Upgrade to send your request to "+name+" and reach more founders.":"Pro is coming soon."}</p>
      <div className="pro-box"><div><b>Pro</b><b>{priceOf(pro)} a month</b></div><Ticks items={gains(pro)}/></div>
      {(error||failed)&&<p role="alert">{error||failed}</p>}
      {/* The payment window can't open above this one, so the pricing page starts it. */}
      <ProButton pro={pro} busy={busy} want={want} upgrade={()=>navigate("?"+new URLSearchParams({discover:product.domain,tab:"pricing"}),{state:{upgrade:true}})}/>
      <p className="ms-small ms-center">You can still reply and chat for free.</p></>}
  </Sheet>;
}

export function Pricing({product,request}){
  const [pro,set,load,failed]=usePro(request),[busy,wait]=useState(false),[error,warn]=useState("");
  const [late,setLate]=useState(false),[asking,ask]=useState(false);
  const location=useLocation(),navigate=useNavigate(),[params]=useSearchParams(),started=useRef(false),alive=useRef(true);
  useEffect(()=>{alive.current=true;return ()=>{alive.current=false}},[]);
  async function run(work){
    wait(true);warn("");
    try{await work()}catch(e){if(alive.current)warn(e.message)}finally{if(alive.current)wait(false)}
  }
  /** Razorpay can take some seconds to confirm a first payment. */
  async function confirm(answer){
    let now=await request("POST",answer,root+"/verify").catch(()=>pro);
    for(let i=0;i<10&&!now.pro&&alive.current;i++){await new Promise(r=>setTimeout(r,3000));now=await request("GET",undefined,root).catch(()=>now)}
    if(!alive.current)return;
    set(now);setLate(!now.pro);
  }
  const upgrade=()=>run(async()=>{
    await loadCheckout();
    const order=await request("POST",{},root+"/subscribe");
    await new Promise((resolve,reject)=>new window.Razorpay({...order,name:"SoloSaaS",description:"SoloSaaS Pro, monthly",image:window.location.origin+"/logo-128.png",
      theme:{color:"#343aff"},modal:{ondismiss:resolve},
      handler:answer=>confirm(answer).then(resolve,()=>reject(new Error("Your payment went through, but we couldn’t confirm it yet. Don’t pay again. Refresh this page in a minute.")))}).open());
  });
  useEffect(()=>{
    if(!pro||!location.state?.upgrade||started.current)return;
    started.current=true;
    navigate("?"+params,{replace:true,state:null});
    if(pro.open&&!pro.pro)upgrade();
  },[pro]);
  if(!pro)return failed?<section className="reading" role="alert"><p>{failed}</p><button className="ds-btn" onClick={load}>Try again</button></section>:<PricingSkeleton/>;
  const clicks=pro.credit;
  return <section className="pro-page">
    <div className="pro-top"><h1>{pro.pro?"You’re on Pro":"Start free. Upgrade when it works."}</h1><p>{pro.pro?(pro.cancelling?"Pro ends on ":"Your next payment is on ")+longDate(pro.until)+".":"Replying to founders is always free."}</p>
      {pro.retrying&&<p role="alert">Your last payment didn’t go through. Razorpay will try again and email you how to fix it.</p>}
      {late&&<p role="status">Your payment is being confirmed. Don’t pay again. Refresh this page in a minute.</p>}
      {(error||failed)&&<p role="alert">{error||failed}</p>}
      {pro.test&&pro.open&&<p>Test mode · No real charges</p>}</div>
    <div className="tiers">
      <div className="tier"><h2>Free</h2><div className="tier-price">$0</div><p>See who needs your product.</p>
        <Ticks items={[["List your product"],["See tools picked for your product"],["See founders who may need you"],[pro.free+" requests in total",1],["Receive requests, reply and chat"]]}/>
        {!pro.pro&&<div className="tier-now">Your current plan</div>}</div>
      <div className="tier is-pro"><h2>Pro</h2><div className="tier-price">{priceOf(pro)} <small>a month</small></div><p>Reach new founders every month.</p>
        <Ticks items={[["Everything in Free"],...gains(pro)]}/>
        {!pro.pro?<ProButton pro={pro} busy={busy||late} upgrade={upgrade} want={()=>run(async()=>set(await request("POST",{},root+"/want")))}/>:
          <><button className="ds-btn" onClick={()=>navigate("?"+new URLSearchParams({discover:product.domain,tab:"promote"}))}>Use your {dollars(clicks)} of clicks</button><div className="tier-now is-below">Your current plan</div>{!pro.cancelling&&<button className="tier-cancel" disabled={busy} onClick={()=>ask(true)}>Cancel Pro</button>}</>}</div>
    </div>
    <div className="pro-faq"><h2>Questions</h2>
      {[["Do unused requests carry over?","No. You get "+pro.monthly+" new requests each month."],
        ["What happens to the "+dollars(clicks)+" if I don’t use it?","It ends with the month. It only pays for clicks and can’t be withdrawn."],
        ["What if I cancel?","You keep Pro until the end of the month you paid for. Your listing and chats stay."],
        ["Do I pay to reply?","Never. Receiving requests, replying and chatting are free on both plans."]].map(([q,a])=><div key={q}><h3>{q}</h3><p>{a}</p></div>)}</div>
    {asking&&<Sheet title="Cancel Pro?" close={()=>ask(false)} busy={busy}>
      <p>You keep Pro until {longDate(pro.until)}. After that you won’t be charged again.</p>{error&&<p role="alert">{error}</p>}
      <button className="ds-btn" disabled={busy} onClick={()=>run(async()=>{set(await request("POST",{},root+"/cancel"));ask(false)})}>{busy?"Cancelling…":"Cancel Pro"}</button>
      <p className="ms-center"><button className="pro-keep" disabled={busy} onClick={()=>ask(false)}>Keep Pro</button></p>
    </Sheet>}
  </section>;
}
export function ProAdmin({request}){
  const [data,set]=useState(null),[off,fail]=useState(false);
  useEffect(()=>{request("GET",undefined,"/api/discovery/admin/pro").then(set).catch(()=>fail(true))},[request]);
  if(!data)return off?null:<><h3>Pro</h3><LinesSkeleton n={2}/></>;
  return <><h3>Pro</h3><p>Outside India: {data.open.USD?"open":"closed"} · India: {data.open.INR?"open":"closed"}</p>
    {!data.members.length&&<p>No Pro members yet.</p>}
    {data.members.map(m=><div className="ppc-line" key={m.email}><div><b>{m.email}</b><p>{m.cancelling?"Ends":"Renews"} {longDate(m.until)} · {m.currency} · {m.status}</p></div></div>)}
    <h3>Want Pro ({data.wanted.length})</h3>
    {!data.wanted.length&&<p>Nobody has asked yet.</p>}
    {data.wanted.map(w=><div className="ppc-line" key={w.email}><div><b>{w.domain||w.email}</b><p>{w.email} · {longDate(w.at)}</p></div></div>)}</>;
}
