import React,{useCallback,useEffect,useLayoutEffect,useRef,useState} from "react";
import {useNavigate,useSearchParams} from "react-router-dom";
import {Archive,ArrowUp,Ban,Bell,BellOff,Check,CheckCheck,ChevronLeft,Flag,Image,ImagePlus,LoaderCircle,Mail,MessageSquare,MoreHorizontal,Star,Video,X} from "lucide-react";
import {Logo} from "./ProductDetails";
import {isLive,refreshUnread,useLive} from "./founderActivity";
import {ACCEPT,MAX_IMAGES,Pictures,Shots,prepareImages,uploadImages} from "./messageImages";
import "./messages.css";

const root="/api/discovery/messages";
const NOTE=300;
const length=s=>[...s.trim()].length;
const personOf=t=>t.with.name||t.with.product.name;
const titleOf=t=>t.with.name?t.with.name+" · "+t.with.product.name:t.with.product.name;
const clock=d=>new Date(d).toLocaleTimeString([],{hour:"numeric",minute:"2-digit"});
const sameDay=(a,b)=>new Date(a).toDateString()===new Date(b).toDateString();
function dayName(d,short){
  const age=Math.round((new Date().setHours(0,0,0,0)-new Date(d).setHours(0,0,0,0))/86400000);
  return age<=0?short?clock(d):"Today":age===1?"Yesterday":new Date(d).toLocaleDateString([],age<7?{weekday:short?"short":"long"}:{day:"numeric",month:"short"});
}

/** A small window. It focuses itself first, so the close button isn't outlined. */
export function Sheet({title,close,busy,children}){
  const ref=useRef(null),panel=useRef(null);
  useLayoutEffect(()=>{
    const d=ref.current,from=document.activeElement;
    d.showModal();panel.current.focus({preventScroll:true});
    return ()=>{d.close();from?.focus?.({preventScroll:true})};
  },[]);
  return <dialog ref={ref} className="founder-dialog ms-sheet" aria-label={title} onCancel={e=>{e.preventDefault();if(!busy)close()}} onClick={e=>{if(e.target===ref.current&&!busy)close()}}>
    <div ref={panel} tabIndex={-1}><button type="button" className="close-auth" aria-label="Close" disabled={busy} onClick={close}><X size={20}/></button>
      <h2>{title}</h2>{children}</div>
  </dialog>;
}
function useAction(){
  const [busy,wait]=useState(false),[error,warn]=useState("");
  const run=async work=>{
    if(busy)return;
    wait(true);warn("");
    try{await work();return true}catch(e){warn(e.message);return false}finally{wait(false)}
  };
  return {busy,run,error:error&&<p role="alert">{error}</p>};
}
const NameField=({value,set})=><label>Your name, shown to founders you talk to<input value={value} onChange={e=>set(e.target.value)} required minLength={2} maxLength={40} autoComplete="name"/></label>;

export const wantLine=r=>"May need: "+(r.demand||[]).join(", ");
export function RequestSheet({row,product,left,request,close,done}){
  const [body,write]=useState(""),[name,setName]=useState(null);
  const {busy,run,error}=useAction(),n=length(body);
  useEffect(()=>{request("GET",undefined,root).then(r=>{if(!r.name)setName("")}).catch(()=>{})},[request]);
  return <Sheet title={"Request to "+(row.name||row.domain)} close={close} busy={busy}>
    <div className="ms-why">{wantLine(row)}</div>
    <form onSubmit={e=>{e.preventDefault();run(async()=>{done(await request("POST",{domain:row.domain,from:product.domain,body,...(name===null?{}:{name})},root+"/request"))})}}>
      <label>How can you help them?<textarea rows={5} required maxLength={NOTE} value={body} onChange={e=>write(e.target.value)} placeholder={"Say what "+product.name+" can do for them."}/></label>
      <p className="ms-small ms-count">{n<20?"At least 20 characters":n+" of "+NOTE}</p>
      {name!==null&&<NameField value={name} set={setName}/>}
      <p className="ms-small">You can send one note. If they’re interested, a private conversation opens in Messages.</p>
      {error}
      <button className="ds-btn" disabled={busy||n<20||!left}>{busy?"Sending…":"Send request"}</button>
      <p className="ms-small ms-center">You’ll have {Math.max(0,left-1)} free {left-1===1?"request":"requests"} left this month.</p>
    </form>
  </Sheet>;
}
/** "Send Request" in the product details, for a founder who may need what you make. */
export function Reach({domain,name,product,request,chat,sent}){
  const [now,set]=useState(null),[asking,ask]=useState(false);
  const load=useCallback(()=>request("GET",undefined,root+"/with?"+new URLSearchParams({from:product.domain,domain})).then(set).catch(()=>{}),[request,product.domain,domain]);
  useEffect(()=>{load()},[load]);
  // An answer, or their own request, changes the button at once.
  useLive(e=>{if(e.type==="state"||e.type==="news")load()});
  if(!now)return null;
  const {talk}=now;
  if(talk){
    const label=talk.state==="open"?"Open Chat":talk.state!=="waiting"?"View Chat":talk.incoming?"Answer Request":"Request Sent";
    return <button className={talk.state==="open"||(talk.state==="waiting"&&talk.incoming)?"is-main":""} onClick={()=>chat(talk.id)}><MessageSquare size={17}/>{label}</button>;
  }
  if(!now.need.length)return null;
  const why=!now.joined?"Founder hasn’t joined yet":!now.left?"No free requests left this month":"";
  return <><button className="is-main" disabled={!!why} aria-describedby={why?"reach-why":undefined} onClick={()=>ask(true)}><MessageSquare size={17}/>Send Request</button>
    {why&&<small id="reach-why">{why}</small>}
    {asking&&<RequestSheet row={{domain,name,demand:now.need}} product={product} left={now.left} request={request} close={()=>ask(false)}
      done={({id,left})=>{ask(false);sent(left);set({...now,left,talk:{id,state:"waiting",incoming:false}})}}/>}</>;
}
const Face=({p})=><Logo product={p} fallback={<span className="row-letter" aria-hidden="true">{p.name[0].toUpperCase()}</span>}/>;
function Linked({text}){
  return text.split(/(https?:\/\/[^\s<>"]*[^\s<>".,;:!?)\]])/g).map((s,i)=>i%2?<a key={i} href={s} target="_blank" rel="noopener noreferrer nofollow">{s}</a>:s);
}
function Message({m,who}){
  if(m.kind==="yes")return <p className="ms-system">{m.mine?"You’re interested. You can now talk.":who+" is interested. You can now talk."}</p>;
  const card=m.kind!=="text";
  return <div className={"ms-message"+(m.mine?" is-mine":"")}>
    {card?<div className="ms-card">{m.kind==="email"?<Mail size={21}/>:<Video size={21}/>}<span><b>{m.kind==="email"?(m.mine?"You shared your email":who+" shared their email"):(m.mine?"You added a call link":who+" added a call link")}</b>
      <a href={m.kind==="email"?"mailto:"+m.body:m.body} target="_blank" rel="noopener noreferrer nofollow">{m.body}</a></span></div>:
      <>{!!m.images?.length&&<Pictures images={m.images}/>}<div className="ms-bubble"><Linked text={m.body}/></div></>}
    <small className={m.readAt?"is-read":""}>{m.mine&&!m.sending&&(m.readAt?<CheckCheck size={16}/>:<Check size={15}/>)}{m.mine?m.readAt?"Read "+(sameDay(m.at,m.readAt)?"":dayName(m.readAt)+" ")+clock(m.readAt):m.sending?"Sending…":"Sent "+clock(m.at):clock(m.at)}</small>
  </div>;
}
function Menu({talk,change,leave,ask}){
  const [open,show]=useState(false),box=useRef(null);
  useEffect(()=>{
    if(!open)return;
    const away=e=>{if(!box.current.contains(e.target))show(false)},escape=e=>{if(e.key==="Escape")show(false)};
    document.addEventListener("pointerdown",away);document.addEventListener("keydown",escape);
    return ()=>{document.removeEventListener("pointerdown",away);document.removeEventListener("keydown",escape)};
  },[open]);
  const item=(Icon,label,act,red)=><button className={red?"is-red":""} onClick={()=>{show(false);act()}}><Icon size={18}/>{label}</button>;
  return <div className="ms-menu" ref={box}>
    <button aria-label="More options" aria-expanded={open} onClick={()=>show(!open)}><MoreHorizontal size={21}/></button>
    {open&&<div>
      {item(talk.muted?Bell:BellOff,talk.muted?"Turn on email alerts":"Mute email alerts",()=>change("set",{field:"muted",on:!talk.muted}))}
      {item(Archive,talk.archived?"Move out of Archive":"Archive",async()=>{if(await change("set",{field:"archived",on:!talk.archived})&&!talk.archived)leave()})}
      <hr/>
      {item(Flag,talk.reported?"Reported":"Report",()=>{if(!talk.reported)ask("report")},true)}
      {talk.state==="blocked"?item(Ban,"Unblock "+personOf(talk),()=>change("block",{on:false})):talk.state!=="closed"&&item(Ban,"Block "+personOf(talk),()=>ask("block"),true)}
    </div>}
  </div>;
}
function Asking({kind,who,close,act}){
  const [value,set]=useState("");
  const {busy,run,error}=useAction();
  const view={
    block:["Block "+who+"?",<p>They can’t write to you again. We don’t tell them.</p>,"Block",()=>act("block",{on:true})],
    report:["Report this conversation",<><p>Our team will read this conversation to check it. {who} isn’t told.</p><div className="ms-reasons">{["Spam","Rude or threatening","Scam or unsafe link","Something else"].map(r=>
      <label key={r}><input type="radio" name="reason" required checked={value===r} onChange={()=>set(r)}/>{r}</label>)}</div></>,"Send report",()=>act("report",{reason:value})]
  }[kind];
  return <Sheet title={view[0]} close={close} busy={busy}><form onSubmit={e=>{e.preventDefault();run(async()=>{await view[3]();close()})}}>{view[1]}{error}<button className="ds-btn" disabled={busy}>{view[2]}</button></form></Sheet>;
}
/** Who is typing now. Each sign lasts five seconds, and a new message ends it. */
function useTyping(){
  const [who,set]=useState({}),timers=useRef({});
  useLive(e=>{
    if(e.type!=="typing"&&e.type!=="news")return;
    clearTimeout(timers.current[e.id]);
    set(now=>({...now,[e.id]:e.type==="typing"}));
    if(e.type==="typing")timers.current[e.id]=setTimeout(()=>set(now=>({...now,[e.id]:false})),5000);
  });
  useEffect(()=>()=>Object.values(timers.current).forEach(clearTimeout),[]);
  return who;
}
function Chat({id,request,leave,refresh,myName,view,typing}){
  const [talk,set]=useState(null),[lost,lose]=useState(""),[body,write]=useState(""),[asking,ask]=useState(""),[name,setName]=useState(""),[sending,hold]=useState(false);
  const {busy,run,error}=useAction(),post=useAction(),scroll=useRef(null),count=useRef(0),left=useRef(false),input=useRef(null),told=useRef(0),turn=useRef(0);
  const [pending,hang]=useState(null),[shots,setShots]=useState([]),[picking,pickingNow]=useState(false),[over,setOver]=useState(false),[trouble,say]=useState(""),files=useRef(null);
  const load=useCallback(async()=>{
    const mine=++turn.current;
    const t=document.hidden?await request("GET",undefined,root+"/talk?id="+encodeURIComponent(id)):await request("POST",{id},root+"/read");
    if(left.current)return;
    if(t.seen)refresh();
    // A newer answer may already be on screen.
    if(mine===turn.current){lose("");set(t)}
  },[id,request,refresh]);
  useEffect(()=>{
    left.current=false;
    const pull=()=>{if(!document.hidden)load().catch(e=>{if(!count.current)lose(e.message)})};
    pull();
    let tick=0;
    const timer=setInterval(()=>{if(!isLive()||++tick%8===0)pull()},8000);
    document.addEventListener("visibilitychange",pull);
    return ()=>{left.current=true;clearInterval(timer);document.removeEventListener("visibilitychange",pull)};
  },[load]);
  useLive(e=>{
    if(e.type==="ready")load().catch(()=>{});
    if(e.id!==id)return;
    if(e.type==="read")set(t=>t&&{...t,messages:t.messages.map(m=>m.mine&&!m.readAt&&new Date(m.at)<=new Date(e.at)?{...m,readAt:e.at}:m)});
    else if(e.type==="news"||e.type==="state")load().catch(()=>setTimeout(()=>{if(!left.current)load().catch(()=>{})},1500));
  });
  // Follow new messages, unless the reader scrolled up.
  useLayoutEffect(()=>{
    const box=scroll.current,n=(talk?.messages.length||0)+(pending?1:0)+(typing?0.5:0);
    if(!box||n===count.current)return;
    if(!count.current||pending||(n>count.current&&!typing&&talk.messages.at(-1).mine)||box.scrollHeight-box.scrollTop-box.clientHeight<260)box.scrollTop=box.scrollHeight;
    count.current=n;
  },[talk,pending,typing]);
  useLayoutEffect(()=>{const t=input.current;if(t){t.style.height="auto";t.style.height=Math.min(t.scrollHeight,140)+"px"}},[body]);
  if(!talk)return <section className="ms-chat"><div className="ms-empty">{lost?<><p role="alert">{lost}</p><button className="ds-btn" onClick={leave}>Back to Messages</button></>:<LoaderCircle className="animate-spin"/>}</div></section>;
  const who=personOf(talk),p=talk.with.product;
  const act=async(path,data)=>{
    const r=await request("POST",{id,...data},root+"/"+path);
    if(r.messages){turn.current++;set(r)}else await load();
    refresh();
  };
  const change=(path,data)=>run(()=>act(path,data));
  const answer=yes=>change("answer",{yes,...(yes&&!myName?{name}:{})});
  async function submit(e){
    e.preventDefault();
    if(!body.trim()||sending||picking)return;
    // Shown at once. If it can't be sent, the text goes back into the box.
    const text=body,pics=shots;
    hold(true);say("");hang({id:"pending",mine:true,kind:"text",body:text.trim(),images:pics,at:new Date(),sending:true});write("");setShots([]);told.current=0;
    input.current?.focus();
    if(!await post.run(async()=>act("send",{body:text,...(pics.length?{images:await uploadImages(pics,id)}:{})}))){
      write(now=>now?text+"\n"+now:text);setShots(now=>[...pics,...now].slice(0,MAX_IMAGES));
    }
    hang(null);hold(false);input.current?.focus();
  }
  async function add(list){
    const chosen=[...list];
    if(!chosen.length||picking)return;
    say("");pickingNow(true);
    const {shots:good,problem}=await prepareImages(chosen,MAX_IMAGES-shots.length);
    setShots(now=>[...now,...good].slice(0,MAX_IMAGES));say(problem);pickingNow(false);
    input.current?.focus();
  }
  const attach=talk.pictures&&talk.state==="open"&&!talk.locked;
  const drop=attach?{onDragOver:e=>{if(e.dataTransfer.types.includes("Files")){e.preventDefault();setOver(true)}},onDragLeave:e=>{if(!e.currentTarget.contains(e.relatedTarget))setOver(false)},
    onDrop:e=>{if(e.dataTransfer.files.length){e.preventDefault();setOver(false);add(e.dataTransfer.files)}}}:{};
  const paste=e=>{const list=[...e.clipboardData.files];if(attach&&list.length){e.preventDefault();add(list)}};
  function type(value){
    write(value);
    if(!value.trim()||Date.now()-told.current<3000)return;
    told.current=Date.now();
    request("POST",{id},root+"/typing").catch(()=>{});
  }
  const keys=e=>{if(e.key==="Enter"&&!e.shiftKey&&!e.nativeEvent.isComposing&&!window.matchMedia("(pointer: coarse)").matches)submit(e)};
  const lock=(title,text,more)=><div className="ms-lock"><b>{title}</b><p>{text}</p>{more}</div>;
  const interested=<form onSubmit={e=>{e.preventDefault();answer(true)}}>{!myName&&<NameField value={name} set={setName}/>}<button className="ds-btn" disabled={busy}>I’m interested</button></form>;
  const {state,incoming}=talk;
  const foot=state==="waiting"?incoming?<div className="ms-answer">{interested}<div><button disabled={busy} onClick={()=>answer(false)}>Not now</button><button disabled={busy} onClick={()=>ask("block")}>Block</button></div><p>{who} can’t write again unless you’re interested.</p></div>:
      lock("Waiting for "+who+"’s answer","You can write again if "+who+" is interested."):
    state==="declined"?incoming?lock("You said not now",who+" can’t write to you. You can still change your mind.",interested):lock(who+" said not now","This conversation opens if they change their mind."):
    state==="blocked"?lock("You blocked "+who,"Neither of you can write here.",<button disabled={busy} onClick={()=>change("block",{on:false})}>Unblock</button>):
    state==="closed"?lock("This conversation is closed","You can still read it."):
    talk.locked?lock("3 messages sent","You can write again when "+who+" replies."):
    <form className="ms-write" onSubmit={submit}>
      <Shots shots={shots} remove={s=>setShots(now=>now.filter(x=>x!==s))}/>
      {!!shots.length&&!body.trim()&&<p className="ms-hint">Write a message to go with {shots.length>1?"these images":"this image"}.</p>}
      <label>{attach&&<><input ref={files} type="file" accept={ACCEPT} multiple hidden onChange={e=>{const list=[...e.target.files];e.target.value="";add(list)}}/>
        <button type="button" className="ms-attach" aria-label="Add images" title={"Add images, up to "+MAX_IMAGES} disabled={picking||shots.length>=MAX_IMAGES} onClick={()=>files.current.click()}>{picking?<LoaderCircle size={20} className="animate-spin"/>:<ImagePlus size={21}/>}</button></>}
        <textarea ref={input} rows={1} aria-label={"Message to "+who} placeholder="Write a message" maxLength={2000} value={body} onChange={e=>type(e.target.value)} onKeyDown={keys} onPaste={paste}/>
        <button aria-label="Send message" disabled={sending||picking||!body.trim()}><ArrowUp size={20}/></button></label>
    </form>;
  return <>
    <section className={"ms-chat"+(over?" is-over":"")} {...drop} aria-label={"Conversation with "+titleOf(talk)}>
      <header><button className="ms-back" aria-label="Back to all messages" onClick={leave}><ChevronLeft size={24}/></button>
        <button className="ms-who" disabled={p.gone} onClick={()=>view(p.domain)}><Face p={p}/><span><strong>{titleOf(talk)}</strong><small>{typing?<b>typing…</b>:p.gone?"This product was removed":p.tagline}</small></span></button>
        <button className={"ms-star"+(talk.star?" is-on":"")} aria-label={talk.star?"Remove star":"Star this conversation"} aria-pressed={talk.star} onClick={()=>change("set",{field:"star",on:!talk.star})}><Star size={21}/></button>
        <Menu {...{talk,change,leave,ask}}/></header>
      <div className="ms-log" ref={scroll} role="log" tabIndex={0} aria-label="Messages">
        <p className="ms-why">{(incoming?"You may need: ":"They need: ")+talk.need.join(", ")}</p>
        {(pending?[...talk.messages,pending]:talk.messages).map((m,i)=><React.Fragment key={m.id}>{(!i||!sameDay(talk.messages[i-1].at,m.at))&&<p className="ms-day">{dayName(m.at)}</p>}<Message m={m} who={who}/></React.Fragment>)}
        {typing&&<p className="ms-typing" aria-label={who+" is typing"}><i/><i/><i/></p>}
      </div>
      <div className="ms-foot">{error||post.error||(trouble&&<p role="alert">{trouble}</p>)}{foot}</div>
      {asking&&<Asking kind={asking} who={who} close={()=>ask("")} act={act}/>}
    </section>
    <aside className="ms-product"><Face p={p}/><h2>{p.name}</h2><p>{p.tagline}</p>
      <div className="ms-why">{(incoming?"You may need: ":"They need: ")+talk.need.join(", ")}</div>
      {!p.gone&&<button onClick={()=>view(p.domain)}>View product</button>}</aside>
  </>;
}
const previewOf=t=>{
  if(t.state==="waiting"&&!t.incoming)return "Request sent. Waiting for an answer";
  if(t.state==="declined")return t.incoming?"You said not now":"Said not now";
  if(t.state==="blocked")return "Blocked";
  return {yes:t.last.mine?"You’re interested":"Interested. You can now talk",email:t.last.mine?"You shared your email":"Shared their email",call:t.last.mine?"You added a call link":"Added a call link"}[t.last.kind]||t.last.body;
};
export default function Messages({request,product,view}){
  const [data,set]=useState(null),[error,warn]=useState(""),[filter,choose]=useState("all");
  const [params,setParams]=useSearchParams(),go=useNavigate(),id=params.get("chat");
  const refresh=useCallback(()=>{if(!isLive())refreshUnread();return request("GET",undefined,root).then(r=>{warn("");set(r)}).catch(e=>warn(e.message))},[request]);
  const typing=useTyping();
  useLive(e=>{
    if(e.type==="read")set(d=>d&&{...d,rows:d.rows.map(t=>t.id===e.id&&t.last.mine?{...t,last:{...t.last,read:true}}:t)});
    // The open conversation refreshes the list itself, once it is marked as read.
    else if(e.type==="ready"||e.type==="state"||(e.type==="news"&&(e.id!==id||document.hidden)))refresh();
  });
  useEffect(()=>{
    refresh();
    let tick=0;
    const timer=setInterval(()=>{if(!document.hidden&&(!isLive()||++tick%3===0))refresh()},20000);
    return ()=>clearInterval(timer);
  },[refresh]);
  useEffect(()=>{if(!id)return;document.documentElement.classList.add("ms-open");return ()=>document.documentElement.classList.remove("ms-open")},[id]);
  const open=chat=>setParams({discover:product.domain,tab:"messages",chat},{replace:!!id});
  const leave=()=>setParams({discover:product.domain,tab:"messages"},{replace:true});
  if(!data)return error?<p role="alert">{error}</p>:<LoaderCircle className="animate-spin"/>;
  const asks=t=>t.state==="waiting"&&t.incoming,unread=data.rows.filter(t=>t.unread&&!t.archived);
  const sets={all:data.rows.filter(t=>!t.archived),unread,starred:data.rows.filter(t=>t.star),archived:data.rows.filter(t=>t.archived)};
  const pills=[["all","All"],["unread","Unread"],["starred","Starred"],...(sets.archived.length?[["archived","Archived"]]:[])];
  const now=pills.some(([k])=>k===filter)?filter:"all",rows=sets[now],n=unread.reduce((s,t)=>s+t.unread,0);
  return <div className={"ms"+(id?" has-chat":"")}>
    <section className="ms-list" aria-label="Conversations">
      <h1>Messages</h1>
      {error&&<p role="alert">{error}</p>}
      <div className="ms-pills">{pills.map(([k,label])=><button key={k} aria-pressed={k===now} onClick={()=>choose(k)}>{label}{k==="unread"&&n>0&&<i>{n}</i>}</button>)}</div>
      {rows.map(t=><button key={t.id} className={"ms-row"+(t.unread?" is-new":"")} aria-current={t.id===id||undefined} onClick={()=>open(t.id)}>
        <Face p={t.with.product}/><span><span><strong>{titleOf(t)}</strong>{t.star&&<Star size={15} aria-label="Starred"/>}<time>{dayName(t.at,true)}</time></span>
          <span>{t.last.mine&&!typing[t.id]&&(t.last.read?<CheckCheck size={17} className="is-read" aria-label="Read"/>:<Check size={16} aria-label="Sent"/>)}{typing[t.id]?<em className="is-typing">typing…</em>:<>{asks(t)&&<b className="ms-new">Request</b>}{t.last.images>0&&["open","closed"].includes(t.state)&&<Image size={16} aria-label={t.last.images>1?t.last.images+" images":"Image"}/>}<em>{previewOf(t)}</em></>}{t.unread>0&&<i aria-label={t.unread+" unread"}>{t.unread}</i>}</span></span></button>)}
      {!rows.length&&<div className="ms-none"><p>{{all:data.rows.length?"Nothing here right now.":"No conversations yet. Find founders who need what you make, and send a request.",unread:"You’ve read everything.",starred:"Star a conversation to find it here."}[now]}</p>
        {!data.rows.length&&<button className="ds-btn" onClick={()=>go("?"+new URLSearchParams({discover:product.domain,tab:"demand"}))}>See who needs you</button>}</div>}
    </section>
    {id?<Chat key={id} typing={!!typing[id]} {...{id,request,leave,refresh,view}} myName={data.name}/>:<section className="ms-chat ms-blank"><div className="ms-empty"><MessageSquare size={30}/><p>Choose a conversation to read it here.</p></div></section>}
  </div>;
}

export function MessageReports({request,stamp,version}){
  const path="/api/discovery/admin/messages",[rows,set]=useState(null),{busy,run,error}=useAction();
  const load=useCallback(()=>request("GET",undefined,path).then(r=>set(r.rows)),[request]);
  useEffect(()=>{run(load)},[load,version]);
  const act=(r,data)=>run(async()=>{await request("POST",{id:r.id,...data},path);await load()});
  return <>{error}
    <p>Conversations are private. You see one only after a founder reports it, and only up to the time of the report.</p>
    {rows&&!rows.length&&<p className="oa-empty">No open reports.</p>}
    {rows?.map(r=><section className="oa-card" key={r.id}><div className="oa-line"><h2>{r.people.map(p=>p.product).join(" and ")}</h2><span>{r.state==="closed"?"Closed":"Reported "+stamp(r.at)}</span></div>
      {r.reports.map(x=><p key={x.email}><b>{x.reason}</b> · reported by {x.email}</p>)}
      <div className="ms-report">{r.messages.map(m=><p key={m.id}><b>{m.email}</b> <small>{stamp(m.at)}</small><br/>{{yes:"Accepted the request",email:"Shared their email: "+m.body,call:"Call link: "+m.body}[m.kind]||m.body}{m.images&&<span className="ms-proof">{m.images.map(i=><a key={i.id} href={root+"/image?id="+i.id} target="_blank" rel="noopener"><img loading="lazy" src={root+"/image?id="+i.id} alt="Sent image"/></a>)}</span>}</p>)}</div>
      <div className="oa-controls">{r.state!=="closed"&&<button disabled={busy} onClick={()=>window.confirm("Close this conversation for both founders?")&&act(r,{action:"close"})}>Close conversation</button>}
        {r.people.map(p=><button key={p.email} disabled={busy} onClick={()=>act(r,{action:"messaging",email:p.email,on:p.off})}>{p.off?"Allow ":"Stop "}{p.email}{p.off?" to message again":" from messaging"}</button>)}
        <button disabled={busy} onClick={()=>act(r,{action:"dismiss"})}>Mark as done</button></div></section>)}
  </>;
}
