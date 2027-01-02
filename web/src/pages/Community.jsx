import React,{useCallback,useEffect,useState} from "react";
import {ArrowUp,BadgeCheck,Flag,MessageSquare,Star,Trash2} from "lucide-react";
import {PostsSkeleton,TableSkeleton} from "./skeletons";
import "./community.css";

const root="/api/discovery/community";
const relative=new Intl.RelativeTimeFormat("en",{numeric:"auto"});
function ago(date){
  const seconds=(new Date(date)-Date.now())/1000;
  for(const [unit,size] of [["year",31536000],["month",2592000],["week",604800],["day",86400],["hour",3600],["minute",60]])
    if(Math.abs(seconds)>=size)return relative.format(Math.trunc(seconds/size),unit);
  return "just now";
}
const colors=["#5b5fd6","#0f8a6d","#b4532a","#8a3fa0","#1f6f9f","#8a6a12"];
function Avatar({name}){
  const n=[...name].reduce((a,c)=>a+c.codePointAt(0),0);
  return <span className="cm-avatar" style={{background:colors[n%colors.length]}} aria-hidden="true">{[...name][0]?.toUpperCase()||"?"}</span>;
}
const Stars=({value})=><span className="cm-stars" role="img" aria-label={value+" out of 5 stars"}>{[1,2,3,4,5].map(n=><Star key={n} className={n<=Math.round(value)?"on":""}/>)}</span>;
const Confirmed=()=><BadgeCheck className="cm-check" size={17} role="img" aria-label="Confirmed founder"><title>Confirmed founder of this product</title></BadgeCheck>;

export function useCommunity(domain,request){
  const [data,set]=useState(null),[error,warn]=useState("");
  const load=useCallback(()=>request("GET",undefined,root+"?domain="+encodeURIComponent(domain)).then(d=>{set(d);warn("")}),[domain,request]);
  useEffect(()=>{
    let current=true;
    request("GET",undefined,root+"?domain="+encodeURIComponent(domain)).then(d=>{if(current)set(d)}).catch(e=>{if(current)warn(e.message)});
    return ()=>{current=false};
  },[domain,request]);
  return {data,error,load,domain,post:async(path,body)=>{await request("POST",body,root+"/"+path);await load()},retry:()=>load().catch(e=>warn(e.message))};
}
export function CommunityTabs({tab,select,data}){
  return <div className="cm-tabs">{[["overview","Overview"],["reviews","Reviews",data?.summary.total],["comments","Comments",data?.commentCount]].map(([id,label,count])=>
    <button type="button" key={id} aria-pressed={tab===id} onClick={()=>select(id)}>{label}{count>0&&<i>{count}</i>}</button>)}</div>;
}

/** Shared by the review and comment forms: who is posting, errors and the button. */
function useForm(me,send){
  const [busy,wait]=useState(false),[error,warn]=useState(""),[naming,rename]=useState(!me.name),[name,setName]=useState(me.name);
  async function submit(e,body){
    e.preventDefault();wait(true);warn("");
    try{await send({...body,...(naming?{name}:{})});rename(false);return true}
    catch(e){warn(e.message);return false}
    finally{wait(false)}
  }
  const field=naming&&<label className="cm-name">Your name, shown publicly<input value={name} onChange={e=>setName(e.target.value)} required minLength={2} maxLength={40} autoComplete="name" placeholder="How founders will see you"/></label>;
  const identity=!naming&&<small>Posting as {me.name}{me.product&&", "+me.product} · <button type="button" onClick={()=>rename(true)}>Change name</button></small>;
  return {busy,submit,field,identity,error:error&&<p role="alert">{error}</p>};
}
function CommentForm({me,label,placeholder,send,done,focus}){
  const [body,write]=useState("");
  const form=useForm(me,send);
  return <form className="cm-form" onSubmit={async e=>{if(await form.submit(e,{body})){write("");done?.()}}}>
    <textarea aria-label={label} placeholder={placeholder} required minLength={2} maxLength={1000} rows={focus?2:3} autoFocus={focus} value={body} onChange={e=>write(e.target.value)}/>
    {(body||focus)&&form.field}{form.error}
    <div className="cm-foot">{form.identity||<span/>}<span>{done&&<button type="button" onClick={done}>Cancel</button>}<button className="cm-primary" disabled={form.busy}>{form.busy?"Posting…":"Post"}</button></span></div>
  </form>;
}
function ReviewForm({me,name,review,send,done}){
  const [rating,rate]=useState(review?.rating||0),[body,write]=useState(review?.body||"");
  const [good,setGood]=useState(review?.good||""),[better,setBetter]=useState(review?.better||"");
  const form=useForm(me,send);
  return <form className="cm-form cm-review-form" onSubmit={async e=>{if(await form.submit(e,{rating,body,good,better}))done()}}>
    <fieldset><legend>Your rating for {name}</legend>{[1,2,3,4,5].map(n=><label key={n}><input type="radio" name="rating" required checked={rating===n} onChange={()=>rate(n)}/><Star className={n<=rating?"on":""}/><span>{n} {n===1?"star":"stars"}</span></label>)}</fieldset>
    <label>Your review<textarea required minLength={10} maxLength={1000} rows={4} placeholder="What do you use it for, and how has it worked?" value={body} onChange={e=>write(e.target.value)}/></label>
    <div className="cm-pair"><label>What works (optional)<input maxLength={160} value={good} onChange={e=>setGood(e.target.value)}/></label>
      <label>Could be better (optional)<input maxLength={160} value={better} onChange={e=>setBetter(e.target.value)}/></label></div>
    {form.field}{form.error}
    <div className="cm-foot">{form.identity||<span/>}<span><button type="button" onClick={done}>Cancel</button><button className="cm-primary" disabled={form.busy}>{form.busy?"Posting…":review?"Update review":"Post review"}</button></span></div>
  </form>;
}
function Actions({item,type,label,post,children}){
  const [busy,wait]=useState(false),[error,warn]=useState("");
  async function run(path,body){
    wait(true);warn("");
    try{await post(path,{type,id:item.id,...body})}catch(e){warn(e.message)}
    finally{wait(false)}
  }
  return <><div className="cm-actions">
    {item.mine?<span><ArrowUp/>{label} ({item.votes})</span>:<button type="button" disabled={busy} aria-pressed={item.voted} onClick={()=>run("vote",{on:!item.voted})}><ArrowUp/>{label}{item.votes>0&&" ("+item.votes+")"}</button>}
    {children}
    {item.mine?<button type="button" disabled={busy} onClick={()=>window.confirm("Delete this "+type+"?")&&run("remove")}><Trash2/>Delete</button>:
      <button type="button" disabled={busy||item.reported} onClick={()=>window.confirm("Report this "+type+" to SoloSaaS?")&&run("report")}><Flag/>{item.reported?"Reported":"Report"}</button>}
  </div>{error&&<p role="alert">{error}</p>}</>;
}
const Sort=({value,set,first})=><select aria-label="Sort" value={value} onChange={e=>set(e.target.value)}><option value="top">{first}</option><option value="new">Newest</option></select>;
const order=sort=>(a,b)=>(sort==="top"?b.votes-a.votes:0)||new Date(b.at)-new Date(a.at);

function Reviews({community:{data,post,domain},name}){
  const [writing,write]=useState(false),[sort,setSort]=useState("top");
  const {summary,reviews,me}=data,mine=reviews.find(r=>r.mine);
  return <>
    <div className="cm-summary">
      <div className="cm-average">{summary.total?<><strong>{summary.average.toFixed(1)}</strong><Stars value={summary.average}/></>:<strong className="none">No reviews yet</strong>}
        <small>{summary.total?summary.total+(summary.total===1?" founder review":" founder reviews"):"Be the first to share your experience."}</small></div>
      <div className="cm-bars">{summary.counts.map(({stars,count})=><div key={stars}><span>{stars}</span><Star className="on"/><em><u style={{width:(summary.total?count/summary.total*100:0)+"%"}}/></em><span>{count}</span></div>)}</div>
      {me.canReview&&!writing&&<div className="cm-cta"><b>{mine?"You reviewed "+name:"Used "+name+"?"}</b><p>{mine?"Changed your mind? Update it anytime.":"Help other founders decide."}</p>
        <button type="button" className="cm-primary" onClick={()=>write(true)}>{mine?"Edit your review":"Write a review"}</button></div>}
    </div>
    {writing&&<ReviewForm me={me} name={name} review={mine} done={()=>write(false)} send={body=>post("review",{domain,...body})}/>}
    {!!reviews.length&&<div className="cm-line"><h2>Founder reviews</h2><Sort value={sort} set={setSort} first="Most helpful"/></div>}
    {[...reviews].sort(order(sort)).map(r=><article className="cm-item" key={r.id}><Avatar name={r.author.name}/><div>
      <div className="cm-who"><b>{r.author.name}</b>{r.author.confirmed&&<Confirmed/>}{r.author.product&&<span>uses {name} for <b>{r.author.product}</b></span>}</div>
      <div className="cm-meta"><Stars value={r.rating}/><time dateTime={r.at}>{ago(r.at)}{r.edited&&" · edited"}</time></div>
      <p className="cm-body">{r.body}</p>
      {(r.good||r.better)&&<dl>{r.good&&<div><dt>What works</dt><dd>{r.good}</dd></div>}{r.better&&<div><dt>Could be better</dt><dd>{r.better}</dd></div>}</dl>}
      <Actions item={r} type="review" label="Helpful" post={post}/>
    </div></article>)}
  </>;
}
function Comment({c,replies=[],post,domain,me}){
  const [replying,reply]=useState(false);
  return <article className="cm-item">{c.removed?<Avatar name="–"/>:<Avatar name={c.author.name}/>}<div>
    {c.removed?<p className="cm-gone">Comment deleted</p>:<>
      <div className="cm-who"><b>{c.author.name}</b>{c.author.confirmed&&<Confirmed/>}{c.author.product&&<span>{c.author.product}</span>}{c.author.maker&&<em>Maker</em>}<time dateTime={c.at}>{ago(c.at)}</time></div>
      <p className="cm-body">{c.body}</p>
      <Actions item={c} type="comment" label="Upvote" post={post}><button type="button" aria-expanded={replying} onClick={()=>reply(!replying)}><MessageSquare/>Reply</button></Actions>
      {replying&&<CommentForm focus me={me} label={"Reply to "+c.author.name} placeholder={"Reply to "+c.author.name+"…"} done={()=>reply(false)} send={body=>post("comment",{domain,parent:c.id,...body})}/>}
    </>}
    {!!replies.length&&<div className="cm-replies">{replies.map(r=><Comment key={r.id} c={r} {...{post,domain,me}}/>)}</div>}
  </div></article>;
}
function Comments({community:{data,post,domain}}){
  const [sort,setSort]=useState("new");
  const {comments,me,commentCount}=data;
  const threads=comments.filter(c=>!c.parent&&(!c.removed||comments.some(r=>r.parent===c.id)));
  return <>
    <div className="cm-compose"><Avatar name={me.name||"You"}/><CommentForm me={me} label="Your comment" placeholder={me.maker?"Share an update with founders…":"Ask the maker a question or share feedback…"} send={body=>post("comment",{domain,...body})}/></div>
    {threads.length?<div className="cm-line"><h2>{commentCount} {commentCount===1?"comment":"comments"}</h2><Sort value={sort} set={setSort} first="Most upvoted"/></div>:<p className="cm-empty">No comments yet. Start the conversation.</p>}
    {[...threads].sort((a,b)=>order(sort)({votes:0,...a},{votes:0,...b})).map(c=><Comment key={c.id} c={c} {...{post,domain,me}}
      replies={comments.filter(r=>r.parent===c.id).sort((a,b)=>new Date(a.at)-new Date(b.at))}/>)}
  </>;
}
export function CommunityPanel({tab,community,name}){
  const {data,error,retry}=community;
  return <section className="cm" aria-label={tab==="reviews"?"Reviews":"Comments"}>
    {!data?error?<p role="alert">{error} <button type="button" onClick={retry}>Try again</button></p>:<PostsSkeleton tab={tab}/>:
      tab==="reviews"?<Reviews community={community} name={name}/>:<Comments community={community}/>}
  </section>;
}

export function CommunityAdmin({request,stamp,Table,version}){
  const [rows,set]=useState(null),[error,warn]=useState(""),[busy,wait]=useState(false),[filter,choose]=useState("All");
  const path="/api/discovery/admin/community";
  const load=useCallback(()=>request("GET",undefined,path).then(r=>set(r.rows)),[request]);
  useEffect(()=>{load().catch(e=>warn(e.message))},[load,version]);
  async function show(r){
    wait(true);warn("");
    try{await request("POST",{type:r.type,id:r.id,hidden:!r.hidden},path);await load()}catch(e){warn(e.message)}
    finally{wait(false)}
  }
  const test={All:()=>true,Reported:r=>r.reports&&!r.hidden,Reviews:r=>r.type==="review",Comments:r=>r.type==="comment",Hidden:r=>r.hidden}[filter];
  return <>
    {error&&<p role="alert">{error}</p>}
    <p>Reported posts come first. Hiding a post removes it from the site for everyone. Showing it again clears its reports.</p>
    <div className="oa-controls"><select aria-label="Filter posts" value={filter} onChange={e=>choose(e.target.value)}>{["All","Reported","Reviews","Comments","Hidden"].map(f=><option key={f}>{f}</option>)}</select></div>
    {!rows&&!error&&<TableSkeleton headers={["Product","Action","Type","Text","Author","Reports","Votes","Posted"]}/>}
    {rows&&<Table headers={["Product","Action","Type","Text","Author","Reports","Votes","Posted"]} rows={rows.filter(test).map(r=>[r.id,r.domain,<button disabled={busy} onClick={()=>show(r)}>{r.hidden?"Show":"Hide"}</button>,
      r.type==="review"?"Review · "+r.rating+"★":"Comment",<span style={{whiteSpace:"pre-wrap"}}>{r.body}</span>,r.email,r.reports,r.votes,stamp(r.at)])}/>}
  </>;
}
