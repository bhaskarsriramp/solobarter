import React,{useEffect,useRef,useState} from "react";
import {useLocation,useNavigate,useSearchParams} from "react-router-dom";
import {Logo,OverviewAndFacts,visitUrl,trackProduct} from "./ProductDetails";
import {useCommunity,CommunityTabs,CommunityPanel} from "./Community";
import ProductAnalytics from "./ProductAnalytics";
import Promote from "./Promote";
import {ArrowUpRight,BadgeCheck,Bookmark,Tag,LoaderCircle,Mail,Search,X} from "lucide-react";

export function AccountDialog({initial,enabled,product,close,request,done}){
  const dialog=useRef(null);
  const [mode,setMode]=useState(initial);
  const [email,setEmail]=useState("");
  const [password,setPassword]=useState("");
  const [code,setCode]=useState("");
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const [wait,setWait]=useState(0);
  // Start in the first field. Otherwise the browser focuses, and outlines, the close button.
  useEffect(()=>{const d=dialog.current;d.showModal();d.querySelector("input").focus();return ()=>d.close()},[]);
  useEffect(()=>{
    if(!wait)return;
    const timer=setTimeout(()=>setWait(wait-1),1000);
    return ()=>clearTimeout(timer);
  },[wait]);
  const verify=mode==="verify", signup=mode==="signup";
  async function send(action){
    setBusy(true);setError("");
    try{
      const data=await request("POST",action==="verify"?{email,code}:{email,password},"/api/discovery/auth/"+action);
      if(action==="signup"){setCode("");setMode("verify");setWait(60)}
      else await done(data);
    }catch(e){setError(e.message)}
    finally{setBusy(false)}
  }
  return <dialog className="founder-dialog" ref={dialog} aria-labelledby="account-title" onCancel={e=>{e.preventDefault();if(!busy)close()}}>
    <button className="close-auth" disabled={busy} aria-label="Close" onClick={close}><X size={20}/></button>
    {verify?<Mail color="#343aff"/>:<img src="/logo-128.png" width="40" alt=""/>}
    <h2 id="account-title">{verify?"Check your email":signup?"Create your account":"Welcome back"}</h2>
    <p>{verify?"Enter the six-digit code sent to "+email+". It expires in 10 minutes.":"Save your product and discover tools picked for your startup."}</p>
    <form onSubmit={e=>{e.preventDefault();send(mode)}}>
      {verify?<label>Verification code<input key="code" autoFocus inputMode="numeric" autoComplete="one-time-code" maxLength={6} pattern="[0-9]{6}" value={code} onChange={e=>setCode(e.target.value.replace(/\D/g,""))} required/></label>:<>
        <label>Email<input type="email" required autoComplete="email" placeholder={"you@"+(product||"company.com")} value={email} onChange={e=>setEmail(e.target.value)}/>
          {signup&&product&&<small>Use an email at {product} and we’ll confirm you own it in the same step.</small>}</label>
        <label>Password<input type="password" required minLength={10} maxLength={128} autoComplete={signup?"new-password":"current-password"} placeholder="At least 10 characters" value={password} onChange={e=>setPassword(e.target.value)}/></label>
      </>}
      {signup&&!enabled&&<p role="status">Your product is listed. Email verification is temporarily unavailable. Please return once signups open.</p>}
      {error&&<p role="alert">{error}</p>}
      <button className="ds-btn" disabled={busy||(signup&&!enabled)}>{busy?<LoaderCircle className="animate-spin"/>:verify?"Verify email":signup?"Send verification code":"Log in"}</button>
    </form>
    {signup&&<p style={{fontSize:13}}>By creating an account you agree to our <a href="/terms/" target="_blank" rel="noreferrer" style={{textDecoration:"underline"}}>Terms</a> and <a href="/privacy/" target="_blank" rel="noreferrer" style={{textDecoration:"underline"}}>Privacy Policy</a>.</p>}
    {verify&&<button disabled={busy||wait>0} onClick={()=>send("signup")}>{wait?"Resend in "+wait+"s":"Resend code"}</button>}
    <button disabled={busy} onClick={()=>{setMode(signup?"login":"signup");setError("")}}>{verify?"Change email":signup?"Already registered? Log in":"Create an account"}</button>
  </dialog>
}

/** Asks for an address on the product's domain and the code sent to it. */
export function OwnershipDialog({domain,close,request,done}){
  const dialog=useRef(null);
  const [email,setEmail]=useState(""),[code,setCode]=useState("");
  const [sent,setSent]=useState(false),[busy,setBusy]=useState(false);
  const [error,setError]=useState(""),[wait,setWait]=useState(0);
  // Start in the first field. Otherwise the browser focuses, and outlines, the close button.
  useEffect(()=>{const d=dialog.current;d.showModal();d.querySelector("input").focus();return ()=>d.close()},[]);
  useEffect(()=>{
    if(!wait)return;
    const timer=setTimeout(()=>setWait(wait-1),1000);
    return ()=>clearTimeout(timer);
  },[wait]);
  async function run(action){
    setBusy(true);setError("");
    try{
      const data=await request("POST",action==="send"?{domain,email}:{domain,code},"/api/discovery/ownership/"+action);
      if(action==="send"){setCode("");setSent(true);setWait(60)}
      else await done(data);
    }catch(e){setError(e.message)}
    finally{setBusy(false)}
  }
  return <dialog className="founder-dialog" ref={dialog} aria-labelledby="own-title" onCancel={e=>{e.preventDefault();if(!busy)close()}}>
    <button className="close-auth" disabled={busy} aria-label="Close" onClick={close}><X size={20}/></button>
    {sent?<Mail color="#343aff"/>:<BadgeCheck size={30} color="#343aff"/>}
    <h2 id="own-title">{sent?"Check your email":"Confirm you own "+domain}</h2>
    <p>{sent?"Enter the six-digit code sent to "+email+". It expires in 10 minutes.":"SoloSaaS is for founders, so we check that each product is added by someone who runs it. We’ll send a code to an email address on your domain."}</p>
    <form onSubmit={e=>{e.preventDefault();run(sent?"confirm":"send")}}>
      {sent?<label>Confirmation code<input key="code" autoFocus inputMode="numeric" autoComplete="one-time-code" maxLength={6} pattern="[0-9]{6}" value={code} onChange={e=>setCode(e.target.value.replace(/\D/g,""))} required/></label>:
        <label>Email at {domain}<input key="email" autoFocus type="email" required autoComplete="off" placeholder={"you@"+domain} value={email} onChange={e=>setEmail(e.target.value.trim())}/></label>}
      {error&&<p role="alert">{error}</p>}
      <button className="ds-btn" disabled={busy}>{busy?<LoaderCircle className="animate-spin"/>:sent?"Confirm ownership":"Send code"}</button>
    </form>
    {sent?<><button disabled={busy||wait>0} onClick={()=>run("send")}>{wait?"Resend in "+wait+"s":"Resend code"}</button>
      <button disabled={busy} onClick={()=>{setSent(false);setError("")}}>Use another address</button></>:
      <p className="own-help">You still log in with your usual email. No email on this domain? Write to <a href="mailto:hi@solosaas.co">hi@solosaas.co</a>.</p>}
  </dialog>
}

// Reopening a product in the same visit is instant.
const seen=new Map();
function ProfileDialog({row,start,request,close,onSave,pending,saveError}){
  const ref=useRef(null),panel=useRef(null);
  const [profile,setProfile]=useState(()=>seen.get(row.domain)||null);
  const [error,setError]=useState("");
  const [retry,setRetry]=useState(0);
  const [section,setSection]=useState(["reviews","comments"].includes(start)?start:"overview");
  const community=useCommunity(row.domain,request);
  React.useLayoutEffect(()=>{
    const dialog=ref.current;
    const trigger=document.activeElement;
    dialog.showModal();
    // Otherwise the browser focuses, and outlines, the close button.
    panel.current.focus({preventScroll:true});
    return ()=>{dialog.close();trigger?.focus({preventScroll:true})};
  },[]);
  useEffect(()=>{
    let current=true;
    setError("");
    request("GET",undefined,"/api/discovery/profile?domain="+encodeURIComponent(row.domain))
      .then(p=>{seen.set(row.domain,p);if(current)setProfile(p)})
      .catch(e=>{if(current)setError(e.message)});
    return ()=>{current=false};
  },[request,row.domain,retry]);
  const saved=row.saved??profile?.saved;
  // The list already holds the name, logo and pitch, so show them while the rest loads.
  const shown=profile||(row.name?row:null);
  return <dialog ref={ref} className="listing-dialog" aria-label={(row.name||row.domain)+" product details"}
    onCancel={e=>{e.preventDefault();close()}} onClick={e=>{if(e.target===e.currentTarget)close()}}>
    <div className="listing-panel" ref={panel} tabIndex={-1}>
      <div className="listing-bar"><button type="button" aria-label="Close product details" onClick={close}><X size={22}/></button></div>
      {shown&&<OverviewAndFacts product={shown} go={row.go} saved={!!saved} pending={pending} error={saveError} onSave={()=>onSave({...row,saved:!!saved})}
        tabs={<CommunityTabs tab={section} select={setSection} data={community.data}/>}
        panel={section!=="overview"&&<CommunityPanel tab={section} community={community} name={shown.name||row.domain}/>}/>}
      {!profile&&section==="overview"&&(error?<p role="alert">{error} <button onClick={()=>setRetry(n=>n+1)}>Try again</button></p>:
        <p role="status">{shown?"Loading more details…":"Loading "+row.domain+"…"}</p>)}
    </div>
  </dialog>
}

function ProductRow({row,tab,onOpen,onSave,pending}){
  const element=useRef(null);
  useEffect(()=>{
    if(!window.IntersectionObserver)return;
    let visible=false,timer,done=false;
    function schedule(){
      clearTimeout(timer);
      if(!done&&visible&&!document.hidden&&!document.querySelector("dialog[open]")){
        timer=setTimeout(()=>{
          if(document.hidden||document.querySelector("dialog[open]"))return;
          done=true;
          trackProduct(row.domain,"impression");
        },1000);
      }
    }
    const observer=new IntersectionObserver(([entry])=>{
      visible=entry.intersectionRatio>=0.5;
      if(!visible)done=false;
      schedule();
    },{threshold:0.5});
    observer.observe(element.current);
    document.addEventListener("visibilitychange",schedule);
    document.addEventListener("toggle",schedule,true);
    return ()=>{observer.disconnect();clearTimeout(timer);document.removeEventListener("visibilitychange",schedule);document.removeEventListener("toggle",schedule,true)};
  },[row.domain]);
  const name=row.name||row.domain;
  const reasons=row[tab] instanceof Array?row[tab]:[];
  const tags=[...new Set([row.category,...(row.tags||[])].filter(Boolean))].slice(0,3);
  return <article className="open-row" ref={element}>
    <button type="button" aria-haspopup="dialog" className="row-profile" onClick={()=>onOpen(row)}>
      <Logo product={row} loading="lazy" fallback={<span className="row-letter" aria-hidden="true">{name[0].toUpperCase()}</span>}/>
      <span>
        <strong>{name}</strong>{row.go&&<small className="ad-label">Sponsored</small>}
        <span className="row-pitch">{row.tagline||row.description}</span>
        <span className="row-tags"><Tag size={14} aria-hidden="true"/>
          {!!reasons.length&&<span className="row-match">{tab==="useful"?"Matches":"Needs"} {reasons.join(", ")}</span>}
          {(tags.length?tags:[row.domain]).filter(t=>!reasons.includes(t)).map(t=><span key={t}>{t}</span>)}
        </span>
      </span>
    </button>
    <div className="row-actions">
      <button disabled={pending} aria-label={(row.saved?"Unsave ":"Save ")+name} aria-pressed={row.saved} onClick={()=>onSave(row)}>
        <Bookmark size={18} fill={row.saved?"currentColor":"none"}/>{row.saved?"Saved":"Save"}
      </button>
      <a href={row.go||visitUrl(row.domain)} onClick={row.go?undefined:()=>trackProduct(row.domain,"visit")} target="_blank" rel={row.go?"sponsored noopener":"noopener noreferrer"} aria-label={"Visit "+name+" website"}><ArrowUpRight size={19}/>Visit</a>
    </div>
  </article>
}

export function Feed({account,product,request,navigate,tab,prove}){
  const [data,setData]=useState(null);
  const [offset,setOffset]=useState(0);
  const [busy,setBusy]=useState(true);
  const [retry,setRetry]=useState(0);
  const [error,setError]=useState("");
  const [saving,setSaving]=useState("");
  const [saveError,setSaveError]=useState("");
  // The open product lives in the address (…&view=dinghy.chat), so it can be shared, tracked and closed with Back.
  const [params,setParams]=useSearchParams();
  const location=useLocation(),go=useNavigate();
  const [picked,pick]=useState(null);
  const view=params.get("view");
  function open(row){
    pick(row);
    setParams(prev=>{const next=new URLSearchParams(prev);next.delete("view");next.delete("section");next.append("view",row.domain);return next},{state:{fromFeed:true}});
  }
  function close(){
    if(location.state?.fromFeed)go(-1);
    else setParams(prev=>{const next=new URLSearchParams(prev);next.delete("view");next.delete("section");return next},{replace:true});
  }
  useEffect(()=>{
    if(tab==="analytics"||tab==="promote"){setBusy(false);return}
    let current=true;
    setBusy(true);setError("");
    if(product) request("GET",undefined,"/api/discovery/feed?"+new URLSearchParams({domain:product.domain,tab,offset}))
      .then(r=>{if(current)setData(prev=>offset?{...r,rows:[...new Map([...prev.rows,...r.rows].map(row=>[row.domain,row])).values()]}:r)})
      .catch(e=>{if(current)setError(e.message)})
      .finally(()=>{if(current)setBusy(false)});
    return ()=>{current=false};
  },[product,tab,offset,request,retry]);
  async function toggle(row){
    setSaving(row.domain);setSaveError("");
    try{
      const {saved}=await request("POST",{domain:row.domain,saved:!row.saved},"/api/discovery/bookmark");
      if(view===row.domain)pick({...row,saved});
      if(seen.has(row.domain))seen.set(row.domain,{...seen.get(row.domain),saved});
      setData(prev=>{
        if(tab==="saved"&&saved&&!prev.rows.some(p=>p.domain===row.domain)){
          return {...prev,rows:[{...row,saved},...prev.rows],nextOffset:prev.nextOffset==null?null:prev.nextOffset+1};
        }
        if(tab==="saved"&&!saved){
          const rows=prev.rows.filter(p=>p.domain!==row.domain);
          return {...prev,rows,nextOffset:prev.nextOffset==null?null:prev.nextOffset-1};
        }
        return {...prev,rows:prev.rows.map(p=>p.domain===row.domain?{...p,saved}:p)};
      });
    }catch(e){setSaveError(e.message)}
    finally{setSaving("")}
  }
  if(!product)return <section className="reading"><h2>Product unavailable</h2><button className="ds-btn" onClick={()=>window.location.reload()}>Try again</button></section>;
  const rows=data?.rows||[];
  const unproven=account.confirmed&&!account.confirmed.includes(product.domain);
  const exploring=["useful","demand","saved"].includes(tab);
  const opened=exploring&&view?rows.find(r=>r.domain===view)||(picked?.domain===view?picked:{domain:view}):null;
  return <section className="personal" aria-label="Discovery">
    {exploring&&<div className="feed-tabs">
      {Object.entries({useful:"Tools for you",demand:"Who needs you",saved:"Saved"}).map(([t,label])=>
        <button key={t} disabled={!!saving} aria-pressed={t===tab} onClick={()=>navigate({discover:product.domain,tab:t})}>{label}</button>)}
      <span>Exploring for <a href={"?product="+encodeURIComponent(product.domain)}>{product.name}</a></span>
    </div>}
    {account.domains.length>1&&<div className="personal-products">{account.domains.map(d=><button key={d} aria-pressed={d===product.domain} onClick={()=>navigate({discover:d,tab})}>{d}</button>)}</div>}
    {unproven&&<section className="own-strip"><BadgeCheck size={22} aria-hidden="true"/><div><strong>Confirm you own {product.domain}</strong>
      <p>{tab==="analytics"?"Statistics are only shown to the founder who runs the product.":"This unlocks your statistics, promotion, the Maker badge and emails about new comments and reviews."}</p></div>
      <button className="ds-btn" onClick={prove}>Confirm ownership</button></section>}
    {tab==="analytics"&&!unproven&&<ProductAnalytics request={request} product={product}/>}
    {tab==="promote"&&<Promote request={request} product={product}/>}
    {saveError&&<p role="alert">{saveError}</p>}
    {data&&!rows.length&&data.nextOffset==null&&<div className="reading"><Search/><h3>{tab==="saved"?"No saved products yet":"No other products yet"}</h3><p>{tab==="saved"?"Open a product and choose Save to find it here.":"Check back as more products join SoloSaaS."}</p></div>}
    {rows.map((r,i)=><React.Fragment key={r.domain}>
      {tab!=="saved"&&!r.score&&(i?rows[i-1].score>0:tab==="demand")&&<p className="more-label">{i?"Other products to explore":"No direct matches yet. Explore other products below."}</p>}
      <ProductRow row={r} onOpen={open} tab={tab} onSave={toggle} pending={!!saving||busy}/>
    </React.Fragment>)}
    {opened&&<ProfileDialog key={opened.domain} row={opened} start={params.get("section")} request={request} close={close} onSave={toggle} pending={!!saving||busy} saveError={saveError}/>}
    {error&&<p role="alert">{error} <button onClick={()=>setRetry(n=>n+1)}>Try again</button></p>}
    {busy?<LoaderCircle className="animate-spin"/>:!error&&data?.nextOffset!=null&&<button className="ds-btn" disabled={!!saving} onClick={()=>data.nextOffset===offset?setRetry(n=>n+1):setOffset(data.nextOffset)}>Show more products</button>}
  </section>
}
