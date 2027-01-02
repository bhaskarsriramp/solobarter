import React, { useState } from "react";
import { Link, Navigate, useSearchParams } from "react-router-dom";
import {LogOut, Compass, Menu, MessageSquare, X, BarChart3, Megaphone, Shield} from "lucide-react";
import {useTimeSpent,useUnread,useNewVersion,BackToTop,LiveNotice} from "./founderActivity";
import LandingV2,{landingEvent} from "./LandingV2";
import {TITLE} from "../../seo/site.mjs";
import {AdminSkeleton,MenuSkeleton,PageSkeleton,ProductSkeleton} from "./skeletons";
const waiting={Feed:p=><PageSkeleton tab={p.tab}/>,Admin:()=><AdminSkeleton/>,ProductDetails:()=><ProductSkeleton/>};
/** Loaded after the landing page, see launch.jsx. */
function part(name){
  const Part=React.lazy(()=>import("./discoveryParts").then(m=>({default:m[name]})));
  return props=><React.Suspense fallback={waiting[name]?.(props)||null}><Part {...props}/></React.Suspense>;
}
const [AccountDialog,Feed,Admin,Claim,ProductDetails,NameDialog]=["AccountDialog","Feed","Admin","Claim","ProductDetails","NameDialog"].map(part);
/** Only a hint for the next visit's first screen. The server decides who is logged in. */
function remember(account){
  try{account?localStorage.setItem("solo.in","1"):localStorage.removeItem("solo.in")}catch{}
}
function wasLoggedIn(){
  try{return !!localStorage.getItem("solo.in")}catch{return false}
}
const key = "solo.preview.listings.v1";
const live = import.meta.env.MODE === "launch";
const api = "/api/discovery";
async function request(method,body,path=api){
  const response=await fetch(path,{method,headers:{"Content-Type":"application/json"},body:JSON.stringify(body),signal:AbortSignal.timeout(175000)});
  const data=await response.json().catch(()=>({error:"Service unavailable. Please try again."}));
  if(!response.ok) throw new Error(data.error);
  return data;
}
function AccountMenu({account,target,tab,logout,unread}){
  const [open,setOpen]=useState(false);
  const bubble=unread>0&&<span className="nav-bubble">{unread>99?"99+":unread}<span className="sr-only"> unread</span></span>;
  const root=React.useRef(null),trigger=React.useRef(null);
  React.useEffect(()=>{
    if(!open)return;
    function outside(e){if(!root.current.contains(e.target))setOpen(false)}
    function escape(e){
      if(e.key==="Escape"){setOpen(false);trigger.current.focus()}
    }
    document.addEventListener("pointerdown",outside);
    document.addEventListener("focusin",outside);
    document.addEventListener("keydown",escape);
    return ()=>{
      document.removeEventListener("pointerdown",outside);
      document.removeEventListener("focusin",outside);
      document.removeEventListener("keydown",escape);
    };
  },[open]);
  return <div className="account-menu" ref={root}>
    {target&&<Link className="nav-messages" aria-label={"Messages"+(unread?", "+unread+" unread":"")} to={"?"+new URLSearchParams({discover:target,tab:"messages"})}><MessageSquare size={22}/>{bubble}</Link>}
    <button className="account-trigger" aria-label="Account menu" aria-expanded={open} aria-controls="account-links"
      ref={trigger} onClick={()=>setOpen(!open)}>{open?<X/>:<Menu/>}</button>
    <div id="account-links" className={open?"is-open":""} onClick={()=>setOpen(false)}>
      {target&&[["useful","Discover",Compass],["messages","Messages",MessageSquare],["analytics","Analytics",BarChart3],["promote","Promote",Megaphone]].map(([id,label,Icon])=>
        <Link key={id} to={"?"+new URLSearchParams({discover:target,tab:id})} aria-current={(["demand","saved"].includes(tab)?"useful":tab)===id?"page":undefined}>
          <Icon size={17}/>{label}{id==="messages"&&bubble}
        </Link>)}
      {account.admin&&<a href="/?admin"><Shield size={17}/>Admin</a>}
      <button title="Log out" aria-label="Log out" onClick={logout}><LogOut size={19}/><span>Log out</span></button>
    </div>
  </div>;
}
export default function Discovery(){
  const [items,setItems] = useState(()=>{try{return live?[]:JSON.parse(localStorage.getItem(key)) || []}catch{return []}});
  const [account,setAccount]=useState(null);
  const [enabled,setEnabled]=useState(false);
  const [modal,show]=useState("");
  const [submitting,setSubmitting]=useState(false);
  const [busy,setBusy] = useState(false);
  const [error,warn] = useState("");
  const [url,type] = useState("");
  const [params,navigate]=useSearchParams();
  const domain=params.get("product");
  const claim=new URLSearchParams(window.location.hash.slice(1)).get("claim");
  const admin=params.has("admin");
  const [loading,setLoading]=useState(live);
  const [scanning,setScanning]=useState("");
  const feed=params.has("discover");
  const from=params.get("from");
  const tab=["saved","demand","messages","analytics","promote","pricing"].includes(params.get("tab"))?params.get("tab"):"useful";

  const requested=params.get("discover");
  useTimeSpent(account&&!admin&&!claim&&(feed?{useful:"tools",demand:"needs"}[tab]||tab:domain?"listing":null));
  const target=account?.domains.includes(requested)?requested:account?.domains[0];
  const unread=useUnread(!!target);useNewVersion(!!target,feed?tab:"");
  const adding=feed&&account&&!target;
  // Everyone gives their name once, before they use Discover. Pages that open their own window wait for it.
  const nameless=feed&&!loading&&!!account&&!account.name,hold=nameless&&(params.has("view")||tab==="promote");
  const connected=account?.domains.includes(domain);
  const back=from&&account?.domains.includes(from)?"?"+new URLSearchParams({discover:from,tab}):
    target&&!connected?"?"+new URLSearchParams({discover:target}):null;
  React.useEffect(()=>{
    if(!live)return;
    let current=true;
    request("GET").then(async data=>{
      if(!current)return;
      remember(data.account);
      setAccount(data.account);setEnabled(data.signupEnabled);
      setItems(data.items);
      if(domain && !data.items.some(p=>p.domain===domain)){
        const row=await request("GET",undefined,api+"/profile?domain="+encodeURIComponent(domain)).catch(()=>null);
        if(current && row)setItems([row,...data.items]);
      }
    }).catch(()=>{if(current)warn("Unable to load listings. Please refresh.")})
      .finally(()=>{if(current)setLoading(false)});
    return ()=>{current=false};
  },[]);
  async function connect(user){
    if(!user){show("signup");return}
    if(user.domains.length&&!user.domains.includes(domain)){
      window.location.replace("/?"+new URLSearchParams({discover:user.domains[0]}));
      return;
    }
    setSubmitting(true);warn("");
    try{
      if(!user.domains.includes(domain))setAccount(await request("POST",{domain},api+"/submit"));
      navigate({discover:domain});
    }catch(e){warn(e.message)}
    finally{setSubmitting(false)}
  }
  async function signedIn(user){
    if(admin||claim||domain){
      setAccount(user);show("");
      if(domain&&!admin&&!claim)await connect(user);
      return;
    }
    const next=user.domains.includes(requested)?requested:user.domains[0]||"";
    // Keep the product an email link pointed to.
    const keep=["view","section","chat"].filter(k=>feed&&params.has(k)).map(k=>[k,params.get(k)]);
    const destination={discover:next,...(feed?{tab}:{}),...Object.fromEntries(keep)};
    try{
      const data=await request("GET");
      setItems(data.items);
      setAccount(user);show("");
      navigate(destination,{replace:true});
    }catch{
      window.location.replace("/?"+new URLSearchParams(destination));
    }
  }
  async function logout(){
    try{await request("POST",{},api+"/auth/logout");remember(null);if(claim)window.location.reload();else window.location.assign("/")}
    catch(e){warn(e.message)}
  }
  const dialog=modal&&<AccountDialog initial={modal} enabled={enabled} product={!admin&&!claim&&domain} close={()=>show("")} request={request} done={signedIn}/>;
  const session=!account&&<button disabled={loading} onClick={()=>show("login")}>Log in</button>;
  const product = domain ? items.find(p=>p.domain===domain) : null;
  function save(p){
    const next = [p,...items.filter(t=>t.domain!==p.domain)];
    if(!live)localStorage.setItem(key,JSON.stringify(next));
    setItems(next);
  }
  async function scan(host,refresh=false){
    if(busy)return;
    warn("");setBusy(true);setScanning(host);
    try{
      const p=await request("POST",{url:host,refresh},live?api:"/preview/scan");
      save(p);
      if(!feed&&!domain)landingEvent('scan_complete');
      type("");
    }catch(err){warn(err.name==="TypeError"?"Check your website address and scanner connection.":err.message)}
    finally{setBusy(false)}
  }
  function submit(e){
    e.preventDefault();
    try{
      const address=new URL(/^https?:\/\//i.test(url.trim())?url.trim():"https://"+url.trim());
      const host=address.hostname.replace(/^www\./,"");
      if(!host.includes(".")||address.username||address.password||address.port)throw new Error();
      navigate({product:host});
      if(!items.some(p=>p.domain===host && p.scannedAt))scan(host);
    }catch{warn("Enter a public product website, like yourproduct.com.")}
  }
  React.useEffect(()=>{
    window.scrollTo({top:0,behavior:"instant"});show("");warn("");
  },[domain,feed,target]);
  React.useEffect(()=>{
    document.title=(unread?"("+unread+") ":"")+(feed ? "Discovery | SoloSaaS" : domain ? (product?.name || domain)+" · SoloSaaS" : TITLE);
  },[domain,product,feed,unread]);
  React.useEffect(()=>{
    if(domain && (!target||connected) && product && !product.scannedAt && !busy && !error)scan(domain);
  },[domain,product,busy,error,feed,target,connected]);
  if(admin || claim)return <div className={admin && (loading||account?.admin) && !claim?"":"ds"}>{dialog}
    {loading?claim?<main className="oa-gate"/>:<AdminSkeleton/>:claim?
      <Claim code={claim} account={account} request={request} login={show} logout={logout}/>:
      <Admin account={account} request={request} login={show} logout={logout}/>}
    {error&&<p role="alert">{error}</p>}
  </div>;
  const opening=loading&&!feed&&!domain&&wasLoggedIn();
  if(!feed&&!domain&&!opening){
    if(account)return <Navigate replace to={"?"+new URLSearchParams({discover:target||""})}/>;
  }
  if(feed || domain || opening) return <div className={feed||opening?"ds detail open-feed":"ds detail"}>
    {dialog}{nameless&&<NameDialog request={request} done={setAccount}/>}
    <header><nav className="ds-width"><a href="/" className="ds-logo"><img src="/logo-128.png" alt=""/>SoloSaaS</a>
      {loading?!account&&<MenuSkeleton/>:session}
      {!feed&&!loading&&(back?<a className="ds-library" href={back}>Discovery</a>:
       product?.scannedAt?<button className="ds-btn" disabled={submitting||busy} onClick={()=>connect(account)}>{connected?"Go to Discovery":"Submit Product"}</button>:<button onClick={()=>navigate({})}>Back home</button>)}
      {account&&<AccountMenu unread={unread} account={account} target={target} tab={feed?tab:null} logout={logout}/>}
    </nav></header>
    <main className="ds-width">
      {feed&&!loading&&(adding?<section className="reading discovery-add">
        <h2>Welcome to Discovery</h2>
        <p>Enter your product website to find relevant tools and potential customers.</p>
        <form onSubmit={submit}><input aria-label="Product website" placeholder="yourproduct.com" required maxLength={500} inputMode="url" value={url} onChange={e=>type(e.target.value)}/>
          <button className="ds-btn" disabled={busy}>Scan website</button></form>
      </section>:hold?<PageSkeleton tab={tab}/>:account?<Feed key={target+tab} tab={tab} account={account} product={items.find(p=>p.domain===target)} request={request} navigate={navigate}/>:
        <section className="reading"><h2>Personalized discovery</h2><p>Log in to see recommendations for your products.</p><button className="ds-btn" onClick={()=>show("login")}>Log in</button></section>)}
      {loading?feed||opening?<PageSkeleton tab={tab} chat={params.has("chat")}/>:<ProductSkeleton/>:busy&&scanning===domain&&<><section className="reading is-scan" role="status"><h2>Reading {domain}</h2><p>Checking product details, features, pricing and social profiles…</p></section>{!product&&<ProductSkeleton/>}</>}
      {error && <p role="alert">{error}</p>}
      {domain && !busy && !loading && !product && <section className="reading"><h2>{domain}</h2><p>This listing isn’t available in this browser.</p>{(!target||connected)&&<button className="ds-btn" onClick={()=>scan(domain)}>Scan website</button>}</section>}
      {domain && product && <><ProductDetails product={product}/>
        {!back&&<section className="submit-strip"><div><strong>{connected?"Your product is saved":"Your product is listed"}</strong>
        <p>{connected?"Explore your personalized recommendations.":"Submit it to save it to your account and personalize Discovery."}</p></div>
        <button className="ds-btn" disabled={busy||submitting||!product.scannedAt} onClick={()=>connect(account)}>{connected?"Go to Discovery":"Submit Product"}</button></section>}
      </>}
    </main>{feed&&<BackToTop/>}{target&&<LiveNotice target={target} tab={feed?tab:""}/>}</div>;
  return <LandingV2 {...{session,dialog,submit,url,type,busy,error}}/>;
}
