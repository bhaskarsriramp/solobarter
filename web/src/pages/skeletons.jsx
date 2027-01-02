/** Shown while data loads. They use the same class names as the real content, so nothing moves when it arrives. */
import React from "react";
import "./skeletons.css";

const list=n=>Array.from({length:n},(_,i)=>i);
/** A grey bar that takes the height of a line of text. */
export const Bar=({w="100%",className=""})=><span className={"sk-bar "+className} style={{width:typeof w==="number"?w+"px":w}}/>;
export const Box=({w,h,r=12})=><span className="sk sk-box" style={{width:w,height:h,borderRadius:r}}/>;
/** Screen readers hear "Loading…" once instead of empty boxes. */
export const Loading=({children,className})=><div className={className} aria-busy="true"><span className="sr-only" role="status">Loading…</span><div className="sk-same" aria-hidden="true">{children}</div></div>;
const Lines=({widths})=>widths.map((w,i)=><span className="sk-line" key={i}><Bar w={w}/></span>);

const names=[92,128,104,146,88,118],pitches=["min(62%,210px)","min(78%,300px)","min(54%,180px)","min(70%,260px)","min(84%,330px)","min(58%,200px)"],tags=[[84,96],[72,64,90],[110],[66,92],[88,70],[76,104]];
export const RowsSkeleton=({n=6})=><Loading>{list(n).map(i=><div className="open-row" key={i}>
  <div className="row-profile"><span className="row-letter sk"/><span className="sk-grow"><strong><Bar w={names[i%6]}/></strong><span className="row-pitch"><Bar w={pitches[i%6]}/></span>
    <span className="row-tags">{tags[i%6].map((w,k)=><span key={k}><Bar w={w}/></span>)}</span></span></div>
  <div className="row-actions"><span className="sk"/><span className="sk"/></div></div>)}</Loading>;

const feeds={useful:"Tools for you",demand:"Who needs you",saved:"Saved"};
const FeedSkeleton=({tab})=><><div className="feed-tabs" aria-hidden="true">{Object.entries(feeds).map(([id,label])=><button key={id} tabIndex={-1} aria-pressed={id===tab}>{label}</button>)}</div>
  {tab==="demand"&&<LeadSkeleton/>}<RowsSkeleton/></>;
export const LeadSkeleton=()=><p className="lead-left" aria-hidden="true"><Bar w={170}/> <button tabIndex={-1}><Bar w={50}/></button></p>;

/** The product details below the name and buttons. */
export const OverviewSkeleton=()=><Loading><div className="overview-grid"><section><h2><Bar w={110}/></h2><p><Lines widths={["100%","96%","64%"]}/></p>
  <h2><Bar w={130}/></h2>{["72%","84%","60%","76%"].map(w=><div className="feature" key={w}><Box w={17} h={17} r={9}/><Bar w={w}/></div>)}</section>
  <aside>{["80%","60%","72%"].map(w=><div key={w}><small><Bar w={74}/></small><Bar w={w}/></div>)}</aside></div></Loading>;
/** All of the product details, for a product opened from a link. */
export const ProfileSkeleton=({tab})=><><Loading><div className="identity"><span className="sk-logo sk"/><div className="sk-grow"><h1><Bar w={190}/></h1><p><Bar w="70%"/></p></div>
  <div className="profile-actions"><Box w={84} h={44} r={10}/><Box w={84} h={44} r={10}/></div></div>
  <div className="cm-tabs">{[70,66,84].map(w=><button tabIndex={-1} key={w}><Bar w={w}/></button>)}</div></Loading>{tab==="overview"?<OverviewSkeleton/>:<section className="cm"><PostsSkeleton tab={tab}/></section>}</>;
/** The product page a founder sees right after a scan. */
export const ProductSkeleton=()=><Loading><div className="identity"><span className="sk-logo sk"/><div className="sk-grow"><small><Bar w={90}/></small><h1><Bar w={220}/></h1><p><Bar w="60%"/></p></div></div>
  <div className="profile-layout"><div><section><h3><Bar w={170}/></h3><p><Lines widths={["100%","94%","58%"]}/></p><h4><Bar w={120}/></h4>{["70%","82%","64%","76%"].map(w=><div className="feature" key={w}><Box w={17} h={17} r={5}/><Bar w={w}/></div>)}</section></div>
    <aside>{[["60%","46%"],["90%","70%","52%"]].map((w,i)=><section key={i}><h3><Bar w={110}/></h3><p><Lines widths={w}/></p></section>)}</aside></div></Loading>;

const Talks=({n=6})=>list(n).map(i=><div className="ms-row" key={i}><span className="row-letter sk"/><span><span><strong><Bar w={names[i%6]}/></strong><time><Bar w={38}/></time></span><span><em><Bar w={pitches[i%6]}/></em></span></span></div>);
/** One conversation. `back` keeps the way out working on phones. */
export const ChatSkeleton=({back})=><><section className="ms-chat" aria-busy="true"><span className="sr-only" role="status">Loading…</span>
  <header>{back||<span className="ms-back"/>}<div className="ms-who" aria-hidden="true"><span className="row-letter sk"/><span className="sk-grow"><strong><Bar w={150}/></strong><small><Bar w="46%"/></small></span></div></header>
  <div className="ms-log" aria-hidden="true">{[["62%"],["48%",1],["70%"],["38%",1]].map(([w,mine],i)=><div key={i} className={"ms-message sk-bubble"+(mine?" is-mine":"")} style={{width:w}}><Box w="100%" h={i%2?44:66} r={16}/><small><Bar w={64}/></small></div>)}</div>
  <div className="ms-foot" aria-hidden="true"><Box w="100%" h={54} r={14}/></div></section>
  <aside className="ms-product" aria-hidden="true"><span className="row-letter sk"/><h2><Bar w={110}/></h2><p><Lines widths={["100%","70%"]}/></p></aside></>;
export const MessagesSkeleton=({chat})=><div className={"ms"+(chat?" has-chat":"")}><section className="ms-list"><h1>Messages</h1><Loading><div className="ms-pills">{[52,82,86].map(w=><Box key={w} w={w} h={36} r={18}/>)}</div><Talks/></Loading></section>
  {chat?<ChatSkeleton/>:<section className="ms-chat ms-blank"/>}</div>;

export const AnalyticsSkeleton=()=><Loading><div className="pa-cards">{[100,90,96].map((w,i)=><div key={w}><span><Bar w={w}/></span><strong><Bar w={64}/></strong><small><Bar w="74%"/>{i<2&&<span className="sk-phone"><Bar w="50%"/></span>}</small></div>)}</div>
  <div className="pa-chart"><div className="pa-row"><h3><Bar w={90}/></h3></div><span className="sk sk-box sk-chart"/></div><div className="pa-row"><h3><Bar w={160}/></h3></div>
  <div className="pa-table"><table><tbody>{list(4).map(i=><tr key={i}><td><Bar w={names[i]}/></td>{list(3).map(k=><td key={k}><Bar w={34}/></td>)}</tr>)}</tbody></table></div></Loading>;
const AnalyticsPage=()=><><div className="public-page" aria-hidden="true"><div><strong><Bar w={130}/></strong><p><Bar w={230}/></p></div><Box w={104} h={44} r={10}/><span className="sk sk-box sk-link"/></div>
  <section className="product-analytics"><div className="pa-row" aria-hidden="true"><h2><Bar w={180}/></h2><Box w={104} h={40} r={9}/></div><div className="pa-ranges" aria-hidden="true">{[70,88,96,84].map(w=><Box key={w} w={w} h={40} r={9}/>)}</div><AnalyticsSkeleton/></section></>;

export const LinesSkeleton=({n=3})=><Loading>{list(n).map(i=><div className="ppc-line" key={i}><div className="sk-grow"><Bar w={names[i%6]+30}/><p><Bar w={pitches[i%6]}/></p></div><Bar w={60}/></div>)}</Loading>;
const Offer=()=><section className="promo-card is-pro" aria-hidden="true"><h3><Bar w="min(440px,90%)"/><span className="sk-phone"><Bar w="40%"/></span></h3>
  <table className="promo-plans"><thead><tr><td/><th><Bar w={40}/><small><Bar w={60}/></small></th><th><Bar w={36}/><small><Bar w="70%"/></small></th></tr></thead>
    <tbody><tr><th><Bar w="70%"/></th><td><Bar w="50%"/></td><td><Bar w="80%"/><small><Bar w="44%"/></small></td></tr><tr><th><Bar w="64%"/></th><td><Bar w="60%"/></td><td><Bar w="84%"/></td></tr></tbody></table>
  <div className="promo-act"><span className="sk sk-box sk-up"/><Box w={130} h={46} r={10}/></div></section>;
export const PromoteSkeleton=()=><Loading><div className="promo-run"><div className="sk-grow"><strong className="promo-status"><Bar w={110}/></strong><p><Bar w="min(300px,90%)"/></p><span className="promo-help"><Bar w={110}/></span></div><Bar w={110}/></div>
  <div className="promo-card promo-wallet"><div className="promo-head"><div className="sk-grow"><h3><Bar w={150}/></h3><p><Bar w="min(260px,90%)"/></p></div><div className="promo-balance"><small><Bar w={100}/></small><b><Bar w={80}/></b></div></div>
    <div className="promo-amounts">{list(4).map(i=><Box key={i} w="100%" h={69} r={12}/>)}</div><Box w={120} h={46} r={10}/><p><Bar w="min(520px,92%)"/></p></div>
  <h3><Bar w={180}/></h3>{list(2).map(i=><div className="ppc-line" key={i}><div className="sk-grow"><Bar w={140}/><p><Bar w={110}/></p></div><Bar w={52}/></div>)}</Loading>;
export const DistributionSkeleton=()=><Loading><div className="promo-card"><div className="promo-head"><div className="sk-grow"><h3><Bar w="min(330px,92%)"/></h3><p><Bar w="min(430px,96%)"/></p><span className="promo-help"><Bar w={110}/></span></div><div className="promo-balance"><small><Bar w={110}/></small><b><Bar w={64}/></b></div></div><div className="promo-act"><span className="sk sk-box sk-up"/></div></div><Offer/></Loading>;
const PromotePage=({section})=>{const two=section==="distribution";return <section className="ppc"><div className="ppc-line" aria-hidden="true"><h2><Bar w={210}/></h2></div>
  <div className="promo-parts" aria-hidden="true">{[["Advertise","Bring users to your website"],["Distribution","Contact users yourself"]].map(([name,text],i)=><button key={name} tabIndex={-1} aria-pressed={two===!!i}><b>{name}</b><small>{text}</small></button>)}</div><p className="promo-about" aria-hidden="true">{two?"Contact users yourself":"Bring users to your website"}</p>{two?<DistributionSkeleton/>:<PromoteSkeleton/>}</section>};

export const PricingSkeleton=()=><Loading><div className="pro-page"><div className="pro-top"><h1><Bar w="min(600px,86%)"/><span className="sk-phone"><Bar w="64%"/></span></h1><p><Bar w="min(320px,70%)"/></p></div>
  <div className="tiers">{[5,4].map((n,i)=><div className={"tier"+(i?" is-pro":"")} key={n}><h2><Bar w={50}/></h2><div className="tier-price"><Bar w={110}/></div><p><Bar w="66%"/></p>
    <ul className="pro-ticks">{list(n).map(k=><li key={k}><Box w={18} h={18} r={9}/><Bar w={pitches[k]}/></li>)}</ul><Box w="100%" h={48}/></div>)}</div></div></Loading>;
export const PlanSkeleton=()=><Loading><p><Bar w="90%"/></p><div className="pro-box"><div><Bar w={40}/><Bar w={110}/></div><ul className="pro-ticks">{list(3).map(k=><li key={k}><Box w={18} h={18} r={9}/><Bar w={pitches[k]}/></li>)}</ul></div><Box w="100%" h={48}/></Loading>;

const Posts=({n=2})=>list(n).map(i=><div className="cm-item" key={i}><span className="cm-avatar sk"/><div><div className="cm-who"><Bar w={names[i]+40}/></div><div className="cm-meta"><Bar w={90}/></div><div className="cm-body"><Lines widths={["94%","58%"]}/></div></div></div>);
export const PostsSkeleton=({tab})=><Loading>{tab==="reviews"?<div className="cm-summary"><div className="cm-average"><strong><Bar w={70}/></strong><small><Bar w={120}/></small></div><div className="cm-bars">{list(5).map(i=><div key={i}><Bar/></div>)}</div><Box w="100%" h={128} r={16}/></div>:
  <div className="cm-compose"><span className="cm-avatar sk"/><Box w="100%" h={98}/></div>}<Posts/></Loading>;

/** What a tab of the Discover pages looks like before its data is here. */
export const PageSkeleton=({tab,chat})=><section className="personal">{tab==="messages"?<MessagesSkeleton chat={chat}/>:tab==="analytics"?<AnalyticsPage/>:tab==="promote"?<PromotePage section={new URLSearchParams(window.location.search).get("section")}/>:tab==="pricing"?<PricingSkeleton/>:<FeedSkeleton tab={tab}/>}</section>;
/** Messages, menu and log out, while we check who is here. */
export const MenuSkeleton=()=><span className="sk-menu" aria-hidden="true">{[92,100,90,92,40].map((w,i)=><Box key={i} w={w} h={36} r={10}/>)}</span>;

export const StatsSkeleton=()=><div className="oa-stats">{[110,96,104,70].map(w=><div key={w}><small><Bar w={w}/></small><b><Bar w={54}/></b></div>)}</div>;
export const TableSkeleton=({cols=5,rows=6,headers})=><div className="oa-table"><table><thead><tr>{(headers||list(cols)).map((h,i)=><th key={i}>{headers?h:<Bar w={70}/>}</th>)}</tr></thead>
  <tbody>{list(rows).map(r=><tr key={r}>{(headers||list(cols)).map((_,c)=><td key={c}><Bar w={c?names[(r+c)%6]:140}/></td>)}</tr>)}</tbody></table></div>;
export const FormSkeleton=()=><Loading><div className="pm-grid">{list(4).map(i=><div key={i}><Bar w={90}/><Box w="100%" h={44} r={10}/></div>)}</div>{list(2).map(i=><div key={i}><Bar w={110}/><Box w="100%" h={104} r={10}/></div>)}</Loading>;
export const CardsSkeleton=()=><Loading>{list(2).map(i=><div className="oa-card" key={i}><h2><Bar w={220}/></h2><p><Bar w="50%"/></p><p><Lines widths={["92%","76%","84%"]}/></p></div>)}</Loading>;
export function AdminPageSkeleton({title}){
  const page=new URLSearchParams(window.location.search).get("admin");
  return <main><header><h1>{title||<Bar w={130}/>}</h1><Box w={106} h={42} r={10}/></header>
    {page==="submit-product"?<div className="oa-card oa-form"><FormSkeleton/></div>:<Loading>{["","overview","products","founder-links"].includes(page)&&<StatsSkeleton/>}<TableSkeleton/></Loading>}</main>;
}
export const AdminSkeleton=()=><div className="oa"><aside aria-hidden="true"><span className="oa-logo"><img src="/logo-128.png" alt=""/>SoloSaaS</span><span className="sk-side">{list(11).map(i=><Bar key={i} w={names[i%6]}/>)}</span></aside><AdminPageSkeleton/></div>;
