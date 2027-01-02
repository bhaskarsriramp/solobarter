import React,{useEffect,useRef,useState} from "react";
import {Check,MousePointer2,Pause,Play,RotateCcw} from "lucide-react";
import {Logo} from "./ProductDetails";
import "./promoteStory.css";

const usd=cents=>new Intl.NumberFormat("en-US",{style:"currency",currency:"USD"}).format(cents/100);
const list=n=>Array.from({length:n},(_,i)=>i);
const Letter=({l,tone})=><span className={"pg-face is-"+tone} aria-hidden="true">{l}</span>;
const calm=()=>window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * Plays a few scenes once and stops on the last. Every element's plain style is how it ends up, and animations only
 * lead there, so a skipped, paused or motion-free scene still reads correctly.
 */
function Story({label,scenes,stage}){
  const [at,setAt]=useState(0),[playing,play]=useState(false),[run,again]=useState(0),[held,hold]=useState(true);
  const box=useRef(null),last=scenes.length-1;
  // Starts when it can be seen: on phones it is below the heading.
  useEffect(()=>{
    if(calm())return;
    const seen=new IntersectionObserver(([e])=>{if(e.isIntersecting){play(true);hold(false);seen.disconnect()}},{threshold:.3});
    seen.observe(box.current);
    return ()=>seen.disconnect();
  },[]);
  useEffect(()=>{
    if(!playing)return;
    const t=setTimeout(()=>at<last?setAt(at+1):play(false),scenes[at].time);
    return ()=>clearTimeout(t);
  },[playing,at,run,last,scenes]);
  // A chosen step still moves. Only Pause freezes it.
  const show=i=>{again(n=>n+1);setAt(i);play(false);hold(false)};
  const ended=!playing&&at===last;
  const toggle=()=>{if(ended){again(n=>n+1);setAt(0);play(true);hold(false)}else{play(!playing);hold(playing)}};
  const Icon=ended?RotateCcw:playing?Pause:Play;
  return <figure className="ps" aria-label={label}>
    {/* A new key starts the scene's motion again. */}
    <div ref={box} className={"ps-stage at-"+at+(held?" is-held":"")} key={run} aria-hidden="true">{stage(at)}</div>
    <figcaption><div className="ps-say"><b>{at+1}. {scenes[at].title}</b><p>{scenes[at].text}</p></div>
      <div className="ps-bar">{scenes.map((s,i)=><button type="button" key={s.title} className={i<at?"is-done":""} aria-current={i===at?"step":undefined} aria-label={"Step "+(i+1)+": "+s.title} onClick={()=>show(i)}><i style={{animationDuration:s.time+"ms"}} className={playing&&i===at?"is-filling":""}/></button>)}
        <button type="button" className="ps-play" aria-label={ended?"Play again":playing?"Pause":"Play"} onClick={toggle}><Icon size={18}/></button></div>
    </figcaption>
  </figure>;
}

/** A number that changes during its scene: the old one stays until the new one comes in. */
const Num=({old,now})=><span className="ps-num" key={now}>{old!==now&&<i>{old}</i>}<b>{now}</b></span>;
const Row=({name,note,face,className,children})=><div className={"ps-row "+className}>{face}<div><b>{name}</b><small>{note}</small></div>{children}</div>;

/** Advertise: to the top, clicked, visited, paid. */
export function AdvertiseStory({product,price}){
  const offer=product.offers?.[0],face=<Logo product={product} className="pg-face" fallback={<Letter l={product.name[0].toUpperCase()} tone="b"/>}/>;
  const scenes=React.useMemo(()=>[
    {title:"Get a top spot",text:"Users who need you can see you in the top 3.",time:3600},
    {title:"They click Visit",text:"Being seen is free.",time:3000},
    {title:"Your website opens",text:"They go straight to your website.",time:3000},
    {title:"You pay for that visit",text:usd(price)+" from your wallet. That’s all.",time:3600}],[price]);
  const start=1000;
  return <Story label="How Advertise works" scenes={scenes} stage={at=><>
    <div className="ps-screen"><strong>Tools for you</strong>
      <Row className="is-me" name={product.name} note={offer?"Matches: "+offer:product.domain} face={face}><span className="ps-visit">Visit</span></Row>
      {[["Adbloom","Ad copy for small teams","a"],["Kitebase","Help desk for SaaS","k"],["Docbase","Docs for developer tools","d"]].map(([n,t,c],i)=><Row key={n} className={"n"+(i+1)} name={n} note={t} face={<Letter l={n[0]} tone={c}/>}><span className="ps-visit">Visit</span></Row>)}
      {at>=2&&<div className="ps-site"><div className="ps-url"><i/><i/><i/><span>{product.domain}</span></div><div className="ps-page">{face}<b>{product.name}</b><small>{product.tagline||"Your website"}</small><em/></div></div>}
      {at<3&&<MousePointer2 className="ps-mouse" size={26}/>}
    </div>
    <div className="ps-foot"><span>Your wallet<small>Example</small></span>{at===3&&<em>−{usd(price)}</em>}<Num old={usd(start)} now={usd(at===3?start-price:start)}/></div>
  </>}/>;
}

/** Distribution: who needs you, a request, a reply, then what each plan gives. */
export function DistributionStory({product,pro,price}){
  const offer=product.offers?.[0]||"Your service",total=pro.pro?pro.monthly:pro.free;
  const gift="$"+pro.credit/100;
  const scenes=React.useMemo(()=>[
    {title:"See who needs you",text:"We match what you offer with what they need.",time:3200},
    {title:"Send a request",text:"One short message. It uses 1 request.",time:3800},
    {title:"If they reply, you can chat",text:"Chatting doesn’t use any more requests.",time:3800},
    pro.pro?{title:"Your Pro plan",text:pro.monthly+" new requests and "+gift+" of clicks every month.",time:4200}:
      {title:"Free or Pro",text:"Start free. Choose Pro to contact more users.",time:4200}],[pro.pro,pro.monthly,gift]);
  const me=<Logo product={product} className="pg-face" fallback={<Letter l={product.name[0].toUpperCase()} tone="b"/>}/>;
  const left=at=>at===0?total:total-1;
  return <Story label="How Distribution works" scenes={scenes} stage={at=>at===3?
    <div className="ps-plans">{[["Free","",pro.free,"requests in total"],["Pro",price+" a month",pro.monthly,"requests every month"]].map(([n,cost,dots,t],i)=><div key={n} className={i?"is-pro":""}>
      <strong>{n}</strong><small>{cost||"$0"}</small><div className="ps-dots">{list(dots).map(k=><i key={k} style={{animationDelay:(i?700:200)+k*45+"ms"}}/>)}</div>
      <b>{dots}</b><span>{t}</span>{i?<em><Check size={15}/>{gift} of clicks every month</em>:null}</div>)}</div>:<>
    <div className="ps-screen is-list"><strong>Who needs you</strong>
      {[["BillNest","b"],["Kitebase","k"],["Docbase","d"],["Adbloom","a"]].map(([n,c],i)=><Row key={n} className={"r"+i} name={n} note={"Needs: "+offer} face={<Letter l={n[0]} tone={c}/>}/>)}
      {at>=1&&<div className="ps-chat"><div className="ps-to"><Letter l="B" tone="b"/><b>BillNest</b></div>
        <div className="ps-mine"><p>Hi! {product.name} can help you with this. Want to see how?</p>{me}</div>
        {at===1?<span className="ps-send">Send request</span>:<><div className="ps-typing"><i/><i/><i/></div><div className="ps-theirs"><Letter l="B" tone="b"/><p>Yes, tell me more!</p></div></>}</div>}
    </div>
    <div className="ps-foot"><span>Requests left<small>Example</small></span>{at===1&&<em>−1</em>}<Num old={left(at===1?0:at)+" of "+total} now={left(at)+" of "+total}/></div></>}/>;
}
