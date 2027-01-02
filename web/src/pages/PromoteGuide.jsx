import React from "react";
import {ArrowRight,ArrowUpRight,Bookmark,Check,Eye,FileText,X} from "lucide-react";
import {Logo} from "./ProductDetails";
import {AdvertiseStory,DistributionStory} from "./PromoteStory";
import {priceOf} from "./Pro";

const usd=cents=>new Intl.NumberFormat("en-US",{style:"currency",currency:"USD"}).format(cents/100);
const Letter=({l,tone})=><span className={"pg-face is-"+tone} aria-hidden="true">{l}</span>;
// Made-up products, always shown as an example.
const others=[["Adbloom","Ad copy for small teams","Marketing","a"],["Kitebase","Help desk for SaaS","Customer support","k"],["Docbase","Docs for developer tools","Docs","d"]];

function Guide({title,onDismiss,children}){
  const ref=React.useRef(null),body=React.useRef(null);
  React.useLayoutEffect(()=>{
    const dialog=ref.current;
    dialog.showModal();
    // Otherwise the browser focuses, and outlines, the close button.
    body.current.focus({preventScroll:true});
    return ()=>dialog.close();
  },[]);
  return <dialog className="promo-guide" ref={ref} aria-labelledby="guide-title" onCancel={e=>{e.preventDefault();onDismiss()}}>
    <div className="guide-bar"><span>{title}</span><button aria-label="Close guide" onClick={onDismiss}><X size={21}/></button></div>
    <div className="guide-body" ref={body} tabIndex={-1}>{children}</div>
  </dialog>;
}

/** How Distribution works: one moving picture that ends on the plans. */
export function DistributionGuide({product,pro,onDismiss,onUpgrade,onSee}){
  return <Guide title="How Distribution works" onDismiss={onDismiss}>
    <section className="pg-row"><div><h2 id="guide-title" className="pg-title">Write to users who need you</h2>
      <p>{pro.pro?"Your Pro plan gives you "+pro.monthly+" requests every month.":"Your first "+pro.free+" requests are free."}</p>
      <div className="guide-acts"><button className="guide-done" onClick={onSee}>See who needs you <ArrowRight size={17}/></button>
        {!pro.pro&&pro.open&&<button className="guide-done is-plain" onClick={onUpgrade}>Upgrade to Pro</button>}</div></div>
      <DistributionStory product={product} pro={pro} price={priceOf(pro)}/></section>
  </Guide>;
}

/** How Promote works, in pictures, with the founder's own product in them. */
export function PromoteGuide({product,data,onDismiss}){
  const budget=[1000,2500,5000,10000].find(n=>n>=data.price)||10000;
  const clicks=Math.floor(budget/data.price),dots=Math.min(40,clicks),used=Math.round(dots*.3);
  const offer=product.offers?.[0]||"";
  const face=<Logo product={product} className="pg-face" fallback={<Letter l={product.name[0].toUpperCase()} tone="b"/>}/>;
  const go=<button className="guide-done" onClick={onDismiss}>Go to Promote <ArrowRight size={17}/></button>;
  return <Guide title="How Advertise works" onDismiss={onDismiss}>
      <section className="pg-row">
        <div><h2 id="guide-title" className="pg-title">Be the first tool they see</h2><p>Promote puts {product.name} in the top spots of Tools for you, for users who need {offer?<b>{offer}</b>:"what you offer"}.</p>{go}</div>
        <AdvertiseStory product={product} price={data.price}/>
      </section>
      <section className="pg-row is-flipped">
        <div><em>1. Match</em><h2>Only shown to users who need you</h2><p>We read both websites. If what you offer fits what they need, you can appear.</p></div>
        <div className="pg-match"><div>{face}<b>{product.name}</b><small>Offers</small><span>{offer||"Your service"}</span></div><div className="pg-link"><Check size={18}/></div><div><Letter l="B" tone="b"/><b>BillNest</b><small>Needs</small><span>{offer||"Your service"}</span></div></div>
      </section>
      <section className="pg-row">
        <div><em>2. Top spots</em><h2>Top 3 of every 15 products</h2><p>Promoted products that match take turns in these spots.</p></div>
        <div className="pg-card pg-slots"><div className="is-me">{face}<b>{product.name}</b><small>Spot 1</small></div>
          {others.slice(0,2).map(([n,,,c],i)=><div key={n}><Letter l={n[0]} tone={c}/><b>{n}</b><small>Spot {i+2}</small></div>)}
          <p>12 free listings</p>{Array.from({length:12},(_,i)=><i key={i}/>)}</div>
      </section>
      <section className="pg-row is-flipped">
        <div><em>3. Pay per click</em><h2>Pay only when they visit your website</h2><p>If the same user clicks again that day, it’s free.</p></div>
        <ul className="pg-card pg-pay"><li><Eye size={21}/>They see your product<b>Free</b></li><li><FileText size={21}/>They open your details<b>Free</b></li><li><Bookmark size={21}/>They save it<b>Free</b></li><li><ArrowUpRight size={21}/>They click Visit<b>{usd(data.price)}</b></li></ul>
      </section>
      <section className="pg-row">
        <div><em>4. Your budget</em><h2>Spend only what you add</h2><p>Pause anytime. If your wallet runs out, your free listing stays.</p></div>
        <figure><div className="pg-card pg-budget"><div><span><b>{usd(budget).replace(".00","")}</b><small>in your wallet</small></span><ArrowRight size={30}/><span><b>{clicks} {clicks===1?"click":"clicks"}</b><small>at {usd(data.price)} each</small></span></div>
          <div className="pg-dots" aria-hidden="true">{Array.from({length:dots},(_,i)=><i key={i} className={i<used?"is-used":""}/>)}</div></div>
          {dots===clicks&&used>0&&<figcaption>Example: {used} clicks used, {usd(budget-used*data.price)} left</figcaption>}</figure>
      </section>
      <section className="pg-end"><h2>Ready to show up first?</h2>{go}<p>Clicks depend on how many matching users are on SoloSaaS.</p>
        {!data.checkout?<p>Wallet top-ups are currently unavailable.</p>:data.mode==="test"&&<p>Test mode · No real charges</p>}</section>
  </Guide>;
}
