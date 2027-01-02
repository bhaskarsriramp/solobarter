import ProductManager from "./ProductManager";
import ProductAnalytics from "./ProductAnalytics";
import Promote from "./Promote";
import {CommunityAdmin} from "./Community";
import {MessageReports} from "./Messages";
import FounderInsights,{useInsights,place,spent} from "./FounderInsights";
import Outreach from "./admin/Outreach";
import React,{useEffect,useState} from "react";
import {Activity,ArrowUpRight,Boxes,Check,Copy,Flag,LayoutDashboard,Link2,Mail,MessageSquare,Plus,RefreshCw,Search,Users,X} from "lucide-react";
import {AdminPageSkeleton,Bar} from "./skeletons";
import "./adminDiscovery.css";

const root="/api/discovery/admin";
const sections=[["Overview",LayoutDashboard],["Analytics",Activity],["Products",Boxes],["Submit product",Plus],["Founder links",Link2],["Founders",Users],["Community",MessageSquare],["Message reports",Flag],["Outreach",Mail]];
sections.splice(2,0,["Promotions",Activity]);
const slug=name=>name.toLowerCase().replaceAll(" ","-");
function currentPage(){
  const value=new URLSearchParams(window.location.search).get("admin");
  return sections.find(([name])=>slug(name)===value)?.[0]||"Overview";
}
const stamp=d=>d?new Date(d).toLocaleString(undefined,{dateStyle:"medium",timeStyle:"short"}):"—";
const label={Unused:"Unused",Opened:"Opened",Linked:"Linked",Deleted:"Deleted",Expired:"Expired",Revoked:"Revoked"};
const active=i=>["Unused","Opened"].includes(i?.status);
const Status=({value})=><span className={"oa-status oa-"+value}>{value}</span>;
function CopyLink({url}){
  const [copied,set]=useState(false);
  return <div className="oa-copy"><input aria-label="Founder invitation" readOnly value={url} onFocus={e=>e.target.select()}/><button onClick={async()=>{
    try{await navigator.clipboard.writeText(url);set(true);setTimeout(()=>set(false),2200)}
    catch{window.prompt("Copy founder link",url)}
  }}>{copied?<Check/>:<Copy/>}{copied?"Copied":"Copy"}</button></div>
}
function Stats({values}){
  return <div className="oa-stats">{values.map(([name,value])=><div key={name}><small>{name}</small><b>{value}</b></div>)}</div>
}
function Table({headers,rows}){
  return <div className="oa-table"><table><thead><tr>{headers.map(h=><th key={h}>{h}</th>)}</tr></thead>
    <tbody>{rows.map(([key,...cells])=><tr key={key}>{cells.map((c,i)=><td key={i}>{c}</td>)}</tr>)}</tbody></table>{!rows.length&&<p className="oa-empty">No records in this view.</p>}</div>
}
function Product({p}){
  return <a className="oa-product" href={"/?product="+p.domain} target="_blank" rel="noreferrer"><strong>{p.name}<ArrowUpRight/></strong><small>{p.domain}</small></a>
}
export function Claim({code,account,request,login,logout}){
  const [item,set]=useState(null),[error,warn]=useState(""),[busy,wait]=useState(false);
  const opening=React.useRef(null);
  const afterLogin=React.useRef(false);
  function start(mode){afterLogin.current=true;login(mode)}
  useEffect(()=>{
    if(account && afterLogin.current){afterLogin.current=false;accept()}
  },[account]);
  const call=action=>request("POST",{action,code},"/api/discovery/invitation");
  useEffect(()=>{opening.current??=call("open");opening.current.then(set).catch(e=>warn(e.message))},[]);
  async function accept(){
    wait(true);warn("");
    try{const result=await call("claim");window.location.replace("/?discover="+encodeURIComponent(result.domain))}
    catch(e){warn(e.message);wait(false)}
  }
  return <main className="oa-gate"><a href="/">SoloSaaS</a><section>
    <Link2/><h1>{item?"Connect "+item.name:error?"Invitation unavailable":"Opening invitation…"}</h1>
    {!item&&!error&&<div aria-hidden="true"><p><Bar w="60%"/></p><p><Bar w="90%"/></p><p><Bar w="74%"/></p></div>}
    {item&&<><p>{item.domain} · Expires {stamp(item.expiresAt)}</p>
    <p>Use the email address that received this link. Only that verified account can connect the product.</p>
    {account?<><p>Signed in as {account.email}</p><button disabled={busy} className="ds-btn" onClick={accept}>Connect product & open Discovery</button>
      <button onClick={logout}>Switch account</button></>:<><button className="ds-btn" onClick={()=>start("signup")}>Sign up to claim</button><button onClick={()=>start("login")}>Log in instead</button></>}</>}
    {error&&<p role="alert">{error}</p>}
  </section></main>
}
export default function Admin({account,request,login,logout}){
  const [data,setData]=useState(null),[page,setPage]=useState(currentPage),[busy,wait]=useState(false);
  const [error,warn]=useState(""),[note,notice]=useState(""),[search,query]=useState(""),[filter,choose]=useState("All");
  const [form,fill]=useState({url:"",email:"",permission:false}),[draft,write]=useState(null),[selected,pick]=useState(null);
  const [manage,openProduct]=useState(null);
  const [sender,selectSender]=useState("");
  const [period,range]=useState(30);
  const [founder,showFounder]=useState("");
  const insights=useInsights(request,!!account?.admin&&page==="Founders"&&data);
  useEffect(()=>{
    const sync=()=>go(currentPage(),false);
    window.addEventListener("popstate",sync);
    return ()=>window.removeEventListener("popstate",sync);
  },[]);
  useEffect(()=>{document.title=page+" · SoloSaaS Admin"},[page]);
  const refresh=async()=>setData(await request("GET",undefined,root));
  useEffect(()=>{if(account?.admin)refresh().catch(e=>warn(e.message))},[account]);
  if(!account?.admin)return <main className="oa-gate"><a href="/">SoloSaaS</a><section><h1>Admin dashboard</h1><p>{account?"This account does not have admin access.":"Sign in with your verified admin account."}</p>
    {account?<button onClick={logout}>Log out</button>:<><button className="ds-btn" onClick={()=>login("login")}>Log in</button><button onClick={()=>login("signup")}>Create account</button></>}</section></main>;
  const sidebar=<aside><a className="oa-logo" href="/"><img src="/logo-128.png" alt=""/>SoloSaaS</a><small>Administration</small>
    <nav aria-label="Admin sections">{sections.map(([name,Icon])=><button key={name} aria-current={name===page?"page":undefined} onClick={()=>go(name)} disabled={busy}><Icon/>{name}</button>)}</nav>
    <div><small>{account.email}</small><button onClick={logout}>Log out</button></div></aside>;
  // The same sidebar stays in place when the data arrives, so a click on it at that moment still counts.
  if(!data)return error?<main className="oa-gate">{error}</main>:<div className="oa">{sidebar}<AdminPageSkeleton title={page}/></div>;
  const {products,founders,links,messages}=data;
  const seeded=products.filter(p=>p.seededAt);
  const linked=links.filter(i=>i.usedAt&&!i.deletedAt);
  const recent=d=>d&&Date.now()-new Date(d).getTime()<period*86400000;
  const find=d=>products.find(p=>p.domain===d);
  const match=(...terms)=>terms.join(" ").toLowerCase().includes(search.toLowerCase().trim());
  const invite=links.find(i=>i._id===selected);
  function go(name,push=true){
    if(push && name!==page) window.history.pushState(null,"","?admin="+slug(name));
    setPage(name);openProduct(null);showFounder("");selectSender("");query("");choose("All");warn("");notice("");pick(null);write(null);
    fill({url:"",email:"",permission:false});window.scrollTo(0,0)
  }
  function compose(i){sessionStorage.setItem("outreach-tab","direct");go("Outreach");fill({url:i.domain,email:i.email,permission:false})}
  function listProduct(lead){go("Submit product");fill({url:lead.domain,email:lead.email,permission:false})}
  async function run(path,body,success){
    if(busy)return;
    wait(true);warn("");notice("");
    try{
      const value=await request("POST",body,root+"/"+path);
      await refresh();success(value);
    }catch(e){warn(e.message)}
    finally{wait(false)}
  }
  const subject=page==="Submit product";
  const formFields=<form className="oa-card oa-form" onSubmit={e=>{
    e.preventDefault();
    if(subject)run("seed",form,i=>{go("Founder links");pick(i._id);notice("Product listed. Copy the private link or draft an invitation.")});
    else run("draft",form,d=>{write(d);notice("Draft ready for review. Nothing has been sent.")});
  }}>
    <h2>{subject?"List a product for a founder":"Generate a personalized email"}</h2>
    <p>{subject?"We’ll scan the site, publish its profile and reserve the invitation for this email for 30 days.":"Uses the website’s features and suggested needs. A matching active invitation is included automatically."}</p>
    <label>Product website<input value={form.url} onChange={e=>fill({...form,url:e.target.value})} required placeholder="example.com"/></label>
    <label>Founder email<input value={form.email} type="email" required placeholder="founder@example.com" onChange={e=>fill({...form,email:e.target.value})}/></label>
    {subject&&<label className="oa-check"><input type="checkbox" required checked={form.permission} onChange={e=>fill({...form,permission:e.target.checked})}/>I have the founder’s permission to list this product.</label>}
    <button className="primary" disabled={busy}>{busy?"Working…":subject?"Submit product & create link":"Generate draft"}</button>
  </form>;
  const controls=choices=><div className="oa-controls"><label><Search/><input type="search" placeholder="Search records" value={search} onChange={e=>query(e.target.value)}/></label>
    {choices&&<select aria-label="Filter status" value={filter} onChange={e=>choose(e.target.value)}>{["All",...choices].map(t=><option key={t}>{t}</option>)}</select>}</div>;
  const stats=<Stats values={[["Submitted by admin",seeded.length],["Founder linked",linked.length],["Awaiting founder",seeded.length-linked.length],["Link rate",seeded.length?Math.round(linked.length/seeded.length*100)+"%":"—"]]}/>;
  const actions=i=><button onClick={()=>{go("Founder links");pick(i._id)}}>Details</button>;
  const activity=[...products.map(p=>[p.createdAt,"Listed",p.domain]),...founders.map(f=>[f.verifiedAt,"Verified",f._id]),...linked.map(i=>[i.usedAt,"Linked",i.domain]),...messages.map(m=>[m.sentAt||m.createdAt,m.state,m.email])].filter(a=>recent(a[0])).sort((a,b)=>new Date(b[0])-new Date(a[0]));
  const currentLink=draft&&links.find(i=>i._id===draft.inviteId);
  if(page==="Outreach")return <div className="campaign-layout">
    <div className="oa campaign-sidebar">{sidebar}</div>
    <main className="campaign-pane"><Outreach onList={listProduct} onDirect={()=>refresh().catch(e=>warn(e.message))} direct={<div className="oa direct-compose">
      {error&&<p role="alert">{error}</p>}{note&&<p role="status">{note}</p>}

      {draft?<div className="oa-card oa-form"><div className="oa-line"><h2>{draft.domain} · {draft.state}</h2><button onClick={()=>write(null)}>Close</button></div>
      {draft.state==="Draft"&&<label>Sender<select value={sender} onChange={e=>selectSender(e.target.value)}><option value="">{data.sender||"Choose a mailbox"}</option>{data.senders?.map(m=><option key={m._id} value={m._id}>{m.email}</option>)}</select></label>}
      <p>From {draft.fromEmail||data.senders?.find(m=>m._id===sender)?.email||data.sender||"Unavailable"} · To {draft.email}</p>
      <label>Subject<input readOnly={draft.state!=="Draft"} maxLength={160} value={draft.subject} onChange={e=>write({...draft,subject:e.target.value})}/></label>
      <label>Message<textarea readOnly={draft.state!=="Draft"} rows={14} maxLength={3000} value={draft.body} onChange={e=>write({...draft,body:e.target.value})}/></label>
      {currentLink&&<><small>The private link replaces {"{{claim_link}}"} when sent · {currentLink.status}</small><CopyLink url={currentLink.url}/></>}
      {draft.error&&<p>{draft.error}</p>}
      {draft.state==="Draft"&&<button className="primary" disabled={busy||(!sender&&!data.sender)||(currentLink&&!active(currentLink))} onClick={()=>{
        if(window.confirm("Send this email now to "+draft.email+"?"))run("send",{id:draft._id,body:draft.body,subject:draft.subject,confirm:draft.email,mailbox:sender},()=>{write(null);notice("Message accepted by the mail server.")});
      }}>Send email</button>}</div>:formFields}
      {controls(["Draft","Sending","Sent","Failed","Cancelled"])}<Table headers={["Website","Recipient","Subject","Status","Created","Sent","Message"]} rows={messages.filter(m=>match(m.email,m.domain,m.subject)&&(filter==="All"||filter===m.state)).map(m=>[m._id,m.domain,m.email,m.subject,<Status value={m.state}/>,stamp(m.createdAt),stamp(m.sentAt),<button onClick={()=>{write(m);window.scrollTo(0,0)}}>Review</button>])}/>
    </div>}/></main>
  </div>;
  return <div className="oa">{sidebar}<main><header><h1>{page}</h1><button disabled={busy} onClick={()=>refresh().catch(e=>warn(e.message))}><RefreshCw/>Refresh</button></header>
    {error&&<p role="alert">{error}</p>}{note&&<p role="status">{note}</p>}
    {page==="Analytics"&&<ProductAnalytics products={products} founders={founders} request={request}/>}
    {page==="Promotions"&&<Promote key={products.map(p=>p.domain).join(",")} request={request} admin/>}
    {page==="Overview"&&<>
      {stats}
      <section className="oa-card"><div className="oa-line"><h2>Activity</h2><select aria-label="Date range" value={period} onChange={e=>range(Number(e.target.value))}>{[7,30,90].map(d=><option key={d} value={d}>Last {d} days</option>)}</select></div>
      <Stats values={[["Products added",products.filter(p=>recent(p.createdAt)).length],["Signups",founders.filter(f=>recent(f.verifiedAt)).length],["Links claimed",linked.filter(i=>recent(i.usedAt)).length],["Direct emails sent",messages.filter(m=>recent(m.sentAt)).length]]}/>
      <h2><Activity/> Latest activity</h2><Table headers={["Event","Product or founder","When"]} rows={activity.slice(0,20).map(([d,event,name],i)=>[i,event,name,stamp(d)])}/></section></>}
    {page==="Products"&&manage&&<ProductManager {...manage} request={request} close={()=>openProduct(null)} saved={async msg=>{await refresh();openProduct(null);notice(msg)}}/>}
    {page==="Products"&&!manage&&<>{stats}{controls(["Admin","Organic"])}<Table headers={["Product","Manage","Source","Category","Offers","Needs","Added","Invitation"]} rows={products.filter(p=>match(p.domain,p.name,p.category)&& (filter==="All"||filter===(p.seededAt?"Admin":"Organic"))).map(p=>{
      const i=links.find(t=>t.domain===p.domain&&!t.deletedAt);
      return [p.domain,<Product p={p}/>,<div className="pm-actions">{["Edit","Delete"].map(action=><button key={action} onClick={()=>{notice("");openProduct({domain:p.domain,deleting:action==="Delete"});window.scrollTo(0,0)}}>{action}</button>)}</div>,p.seededAt?"Admin":"Organic",p.category||"—",p.offers?.join(", "),p.needs?.join(", "),stamp(p.createdAt),i?actions(i):"—"]
    })}/></>}
    {subject&&formFields}
    {page==="Founder links"&&<>{stats}
      {invite&&<div className="oa-card"><div className="oa-line"><h2>{invite.domain} <Status value={invite.status}/></h2><button aria-label="Close details" onClick={()=>pick(null)}><X/></button></div>
        <p>{invite.email} · Created by {invite.admin}</p>
        <CopyLink url={invite.url}/>
        <dl>{[["Created",stamp(invite.createdAt)],["Expires",stamp(invite.expiresAt)],["Opens",invite.opens],["Last opened",stamp(invite.lastOpenedAt)],["Used",stamp(invite.usedAt)],["Linked account",invite.linkedTo||"—"],["Revoked",stamp(invite.revokedAt)],["Direct emails sent",messages.filter(m=>m.inviteId===invite._id&&m.sentAt).length]].map(([k,v])=><div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
        <div className="oa-controls">
        {active(invite)&&<><button className="primary" onClick={()=>compose(invite)}>Draft invitation</button>
          <button disabled={busy} onClick={()=>window.confirm("Revoke this link?")&&run("link",{id:invite._id,action:"revoke"},()=>notice("Link revoked."))}>Revoke</button></>}
        {!invite.deletedAt&&!invite.usedAt&&!invite.replacedBy&&<button disabled={busy} onClick={()=>{
          const email=window.prompt("Founder email for the new link. The previous link will stop working.",invite.email);
          if(email)run("link",{id:invite._id,email,action:"replace"},i=>{pick(i._id);notice("New link created.")});
        }}>Replace link</button>}</div>
      </div>}
      {controls(Object.keys(label))}<Table headers={["Product","Recipient","Status","Opens","Created","Used","Link"]} rows={links.filter(i=>match(i.domain,i.email,find(i.domain)?.name)&&(filter==="All"||filter===i.status)).map(i=>[i._id,i.domain,i.email,<Status value={i.status}/>,i.opens,stamp(i.createdAt),stamp(i.usedAt),<button onClick={()=>{pick(i._id);window.scrollTo(0,0)}}>View link</button>])}/></>}
    {page==="Community"&&<CommunityAdmin version={data} {...{request,stamp,Table}}/>}
    {page==="Message reports"&&<MessageReports version={data} {...{request,stamp}}/>}
    {page==="Founders"&&<>
      {founder&&<FounderInsights email={founder} request={request} close={()=>showFounder("")} {...{stamp,Stats,Table}}/>}
      {insights.error&&<p role="alert">{insights.error}</p>}
      {controls()}<Table headers={["Verified account","Activity","Interested in","Time, 30 days","Visits, 30 days","Last active","Location","Signed up","Last login","Products","Claimed with invite"]} rows={founders.filter(f=>match(f._id,...f.domains)).map(f=>[f,insights.founders[f._id]||{}]).map(([f,t])=>[f._id,f._id,<button onClick={()=>{showFounder(f._id);window.scrollTo(0,0)}}>View</button>,
        ...(insights.ready?[t.interests?.join(", ")||"—",spent(t.seconds),t.sessions||0,stamp(t.last),place(t)]:[90,40,24,110,80].map(w=><Bar w={w}/>)),stamp(f.verifiedAt),stamp(f.lastLogin),f.domains.join(", ")||"—",linked.filter(i=>i.linkedTo===f._id).map(i=>i.domain).join(", ")||"—"])}/></>}
    </main></div>
}
