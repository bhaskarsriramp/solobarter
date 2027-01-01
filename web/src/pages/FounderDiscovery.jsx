import React,{useEffect,useRef,useState} from "react";
import {useLocation,useNavigate,useSearchParams} from "react-router-dom";
import {Logo,OverviewAndFacts,visitUrl,trackProduct} from "./ProductDetails";
import {useCommunity,CommunityTabs,CommunityPanel} from "./Community";
import ProductAnalytics from "./ProductAnalytics";
import Promote from "./Promote";
import Messages,{RequestSheet,LeadActions,wantLine} from "./Messages";
import {useLive} from "./founderActivity";
import {ArrowUpRight,BadgeCheck,CircleAlert,Bookmark,Tag,LoaderCircle,Mail,Search,X} from "lucide-react";

/** True for an address on the product's domain, or on the main domain of a product like app.example.com. */
const domainsOf=product=>product.split(".").slice(0,-1).map((_,i)=>product.split(".").slice(i).join("."));
const hostOf=email=>email.trim().toLowerCase().split("@")[1]||"";
/** Shows while typing whether the address fits the product, before the password. The server checks it again. */
function EmailHint({email,domain,left}){
  const host=hostOf(email),hosts=domainsOf(domain),match=hosts.includes(host);
  // While typing, wait until the address can no longer become a match.
  const wrong=!match&&(left?email.trim()!=="":/\.[a-z]{2,}$/.test(host)&&!hosts.some(h=>h.startsWith(host)));
  return <small aria-live="polite" className={"email-hint"+(match?" is-match":wrong?" is-wrong":"")}>
    {match?<BadgeCheck size={16} aria-hidden="true"/>:wrong&&<CircleAlert size={16} aria-hidden="true"/>}
    <span>{match?"Matches "+domain+". We’ll send your code here.":wrong?<>This email doesn’t match your product. Use your email at <b>{domain}</b>.</>:"Use your email at "+domain+"."}</span></small>;
}

export function AccountDialog({initial,enabled,product,close,request,done}){
  const dialog=useRef(null);
  const [mode,setMode]=useState(initial);
  const [email,setEmail]=useState(""),[left,setLeft]=useState(false);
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
    <form onSubmit={e=>{
      e.preventDefault();
      if(signup&&product&&!domainsOf(product).includes(hostOf(email))){dialog.current.querySelector("input").focus();setLeft(true);return}
      send(mode);
    }}>
      {verify?<label>Verification code<input key="code" autoFocus inputMode="numeric" autoComplete="one-time-code" maxLength={6} pattern="[0-9]{6}" value={code} onChange={e=>setCode(e.target.value.replace(/\D/g,""))} required/></label>:<>
        <label>Email<input type="email" required autoComplete="email" placeholder={"you@"+(product||"company.com")} value={email} onChange={e=>setEmail(e.target.value)} onFocus={()=>setLeft(false)} onBlur={()=>setLeft(true)}/>
          {signup&&product&&<EmailHint email={email} domain={product} left={left}/>}</label>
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

function ProductRow({row,tab,onOpen,onSave,pending,lead}){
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
  if(lead)return <article className="lead" ref={element}>
    <div className="open-row"><button type="button" aria-haspopup="dialog" className="row-profile" onClick={()=>onOpen(row)}>
        <Logo product={row} loading="lazy" fallback={<span className="row-letter" aria-hidden="true">{name[0].toUpperCase()}</span>}/>
        <span><strong>{name}</strong><span className="row-pitch">{row.tagline||row.description}</span></span>
      </button>
      <div className="lead-more"><span className="ms-why">{wantLine(row)}</span></div></div>
    <LeadActions row={row} onOpen={onOpen} {...lead}/>
  </article>;
  return <article className="open-row" ref={element}>
    <button type="button" aria-haspopup="dialog" className="row-profile" onClick={()=>onOpen(row)}>
      <Logo product={row} loading="lazy" fallback={<span className="row-letter" aria-hidden="true">{name[0].toUpperCase()}</span>}/>
      <span>
        <strong>{name}</strong>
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

/** The founder's own public page, ready to share. */
function PublicPage({product}){
  const [copied,setCopied]=useState(false);
  const path="/products/"+product.domain;
  async function copy(){
    try{await navigator.clipboard.writeText("https://solosaas.co"+path);setCopied(true);setTimeout(()=>setCopied(false),2000)}catch{}
  }
  return <section className="public-page">
    <div><strong>Your public page</strong><p>solosaas.co{path}</p></div>
    <button onClick={copy} aria-live="polite">{copied?"Copied":"Copy link"}</button>
    <a href={path} target="_blank" rel="noopener">Open page</a>
  </section>;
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
  const [asking,ask]=useState(null);
  // An answer changes the button beside that founder at once.
  useLive(e=>{if(e.state)setData(prev=>prev?.rows.some(r=>r.talk?.id===e.id)?{...prev,rows:prev.rows.map(r=>r.talk?.id===e.id?{...r,talk:{...r.talk,state:e.state}}:r)}:prev)});
  function open(row){
    pick(row);
    setParams(prev=>{const next=new URLSearchParams(prev);next.delete("view");next.delete("section");next.append("view",row.domain);return next},{state:{fromFeed:true}});
  }
  function close(){
    if(location.state?.fromFeed)go(-1);
    else setParams(prev=>{const next=new URLSearchParams(prev);next.delete("view");next.delete("section");return next},{replace:true});
  }
  useEffect(()=>{
    if(["analytics","promote","messages"].includes(tab)){setBusy(false);return}
    let current=true;
    setBusy(true);setError("");
    // The first answer for "Tools for you" fixes the order, so nothing moves while scrolling. A new visit brings a new order.
    const order=tab==="useful"&&offset?data.order:null;
    if(product) request("GET",undefined,"/api/discovery/feed?"+new URLSearchParams({domain:product.domain,tab,...(order?{rows:order.slice(offset,offset+15)}:{offset})}))
      .then(r=>{
        const list=order||r.order;
        return list?{...r,order:list,nextOffset:offset+15<list.length?offset+15:null}:r;
      })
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
  const exploring=["useful","demand","saved"].includes(tab);
  const opened=exploring&&view?rows.find(r=>r.domain===view)||(picked?.domain===view?picked:{domain:view}):null;
  return <section className="personal" aria-label="Discovery">
    {exploring&&<div className="feed-tabs">
      {Object.entries({useful:"Tools for you",demand:"Who needs you",saved:"Saved"}).map(([t,label])=>
        <button key={t} disabled={!!saving} aria-pressed={t===tab} onClick={()=>navigate({discover:product.domain,tab:t})}>{label}</button>)}
      <span>Exploring for <a href={"?product="+encodeURIComponent(product.domain)}>{product.name}</a></span>
    </div>}
    {tab==="demand"&&data?.canRequest&&<p className="lead-left">{data.left} of 5 free requests left this month</p>}
    {account.domains.length>1&&tab!=="messages"&&<div className="personal-products">{account.domains.map(d=><button key={d} aria-pressed={d===product.domain} onClick={()=>navigate({discover:d,tab})}>{d}</button>)}</div>}
    {tab==="analytics"&&<PublicPage product={product}/>}
    {tab==="analytics"&&<ProductAnalytics request={request} product={product}/>}
    {tab==="messages"&&<Messages request={request} product={product}/>}
    {tab==="promote"&&<Promote request={request} product={product}/>}
    {saveError&&<p role="alert">{saveError}</p>}
    {data&&!rows.length&&data.nextOffset==null&&<div className="reading"><Search/><h3>{tab==="saved"?"No saved products yet":"No other products yet"}</h3><p>{tab==="saved"?"Open a product and choose Save to find it here.":"Check back as more products join SoloSaaS."}</p></div>}
    {rows.map((r,i)=><React.Fragment key={r.domain}>
      {tab!=="saved"&&!r.score&&(i?rows[i-1].score>0:tab==="demand")&&<p className="more-label">{i?"Other products to explore":"No direct matches yet. Explore other products below."}</p>}
      <ProductRow row={r} onOpen={open} tab={tab} onSave={toggle} pending={!!saving||busy}
        lead={tab==="demand"&&r.score>0&&{left:data.left,canRequest:data.canRequest,onRequest:ask,chat:id=>navigate({discover:product.domain,tab:"messages",chat:id})}}/>
    </React.Fragment>)}
    {asking&&<RequestSheet row={asking} product={product} left={data.left} request={request} close={()=>ask(null)} done={({id,left})=>{
      ask(null);setData(prev=>({...prev,left,rows:prev.rows.map(r=>r.domain===asking.domain?{...r,talk:{id,state:"waiting",incoming:false}}:r)}))}}/>}
    {opened&&<ProfileDialog key={opened.domain} row={opened} start={params.get("section")} request={request} close={close} onSave={toggle} pending={!!saving||busy} saveError={saveError}/>}
    {error&&<p role="alert">{error} <button onClick={()=>setRetry(n=>n+1)}>Try again</button></p>}
    {busy?<LoaderCircle className="animate-spin"/>:!error&&data?.nextOffset!=null&&<button className="ds-btn" disabled={!!saving} onClick={()=>data.nextOffset===offset?setRetry(n=>n+1):setOffset(data.nextOffset)}>Show more products</button>}
  </section>
}
