import React,{useState,useEffect} from "react";
import {X,Trash2,Plus} from "lucide-react";
import {FormSkeleton} from "./skeletons";

export default function ProductManager({domain,deleting,request,close,saved}){
  const [p,set]=useState(null),[categories,tags]=useState([]),[confirm,type]=useState(""),[error,warn]=useState(""),[busy,wait]=useState(false);
  const api="/api/discovery/admin/product";
  useEffect(()=>{
    let live=true;
    request("GET",undefined,api+"?domain="+encodeURIComponent(domain)).then(({product,categories})=>{
      if(!live)return;
      tags(categories);
      set({...product,offers:product.offers||[],needs:product.needs||[],features:(product.features||[]).join("\n"),screenshots:(product.screenshots||[]).join("\n"),integrations:(product.integrations||[]).join("\n"),icp:(product.icp||[]).join("\n")});
    }).catch(e=>warn(e.message));
    return ()=>{live=false}
  },[domain]);
  const change=(key,value)=>set({...p,[key]:value});
  const field=(k,label,multi=false,kind="text")=><label key={k}>{label}
    {multi?<textarea rows={4} value={p[k]||""} onChange={e=>change(k,e.target.value)}/>:
      <input type={kind} required={k==="name"} value={p[k]??""} onChange={e=>change(k,e.target.value)}/>}</label>;
  async function submit(e){
    e.preventDefault();wait(true);warn("");
    try{
      const changes={...p};
      for(const k of ["_id","domain","sourcePages","stack","owner","seededBy"])delete changes[k];
      for(const k of ["features","screenshots","integrations","icp"])changes[k]=p[k].split("\n");
      await request(deleting?"DELETE":"PATCH",{domain,version:p.updatedAt,...(deleting?{confirm}:{changes})},api);
      await saved(deleting?"Product removed.":"Product saved.");
    }catch(err){warn(err.message)}
    finally{wait(false)}
  }
  function rows(key,label,fields){
    const list=p[key]||[];
    return <div className="pm-rows"><h2>{label}</h2>{list.map((row,index)=><fieldset key={index}>
      {Object.entries(fields).map(([k,title])=><label key={k}>{title}
        {k==="features"?<textarea rows={3} value={(row[k]||[]).join("\n")} onChange={e=>change(key,list.map((v,i)=>i===index?{...v,[k]:e.target.value.split("\n")}:v))}/>:
        <input required={k==="name"||k==="title"} value={row[k]||""} onChange={e=>change(key,list.map((v,i)=>i===index?{...v,[k]:e.target.value}:v))}/>}</label>)}
      <button type="button" onClick={()=>change(key,list.filter((_,i)=>i!==index))}><Trash2/>Remove</button>
    </fieldset>)}<button type="button" onClick={()=>change(key,[...list,{}])}><Plus/>Add {key==="plans"?"plan":"step"}</button></div>
  }
  return <form className="oa-card oa-form pm" onSubmit={submit}>
    <div className="oa-line"><h2>{deleting?"Delete product":"Edit product"} · {domain}</h2><button type="button" onClick={close} aria-label="Close"><X/></button></div>
    {!p&&!error&&<FormSkeleton/>}
    {p&&(deleting?<><p>This permanently removes {p.name} from discovery and founder accounts. Invitations become invalid and pending outreach for this domain is cancelled. Past messages and link history stay in the audit trail.</p>
      <label>Type {domain} to confirm<input autoComplete="off" value={confirm} onChange={e=>type(e.target.value)} required/></label></>:<>
      <p>The website address identifies the product and stays fixed. Changes are public when saved.</p>
      <div className="pm-grid">{field("name","Product name")}{field("category","Category")}{field("tagline","Tagline")}{field("logoUrl","Logo URL",false,"url")}</div>
      {field("description","Description",true)}
      <div className="pm-grid">{field("problem","Problem solved",true)}{field("audience","Audience",true)}{field("features","Features · one per line",true)}{field("icp","Ideal customers · one per line",true)}{field("integrations","Integrations · one per line",true)}{field("screenshots","Screenshot URLs · one per line",true)}</div>
      {["offers","needs"].map(key=><div key={key}><h2>{key==="offers"?"Offers":"Needs"}</h2><div className="pm-tags">
        {[...new Set([...categories,...p[key]])].map(c=><button type="button" key={c} aria-pressed={p[key].includes(c)} disabled={p[key==="needs"?"offers":"needs"].includes(c)} onClick={()=>change(key,p[key].includes(c)?p[key].filter(t=>t!==c):[...p[key],c])}>{c}</button>)}
      </div></div>)}
      {rows("howItWorks","How it works",{title:"Step",description:"Details"})}
      <h2>Pricing</h2>
      <div className="pm-grid">{field("pricingModel","Pricing model")}{field("freeTrialDays","Trial days",false,"number")}
        <label>Free plan<select value={String(p.hasFreePlan??"")} onChange={e=>change("hasFreePlan",e.target.value===""?null:e.target.value==="true")}><option value="">Unknown</option><option value="true">Yes</option><option value="false">No</option></select></label>{field("pricingNote","Pricing note")}</div>
      {rows("plans","Plans",{name:"Plan name",price:"Price",period:"Billing period",features:"Benefits · one per line"})}
      <h2>Contact & social profiles</h2>
      <div className="pm-grid">{field("contactEmail","Public contact email",false,"email")}
        {["twitter","linkedin","github","youtube","instagram","product_hunt","medium","facebook","discord","tiktok"].map(k=><label key={k}>{k==="twitter"?"X / Twitter":k.replace("_"," ")}<input type="url" placeholder="https://" value={p.socials?.[k]||""} onChange={e=>change("socials",{...p.socials,[k]:e.target.value})}/></label>)}</div>
    </>)}
    <div className="pm-save">{error&&<p role="alert">{error}</p>}<button type="button" onClick={close} disabled={busy}>Cancel</button>
      <button className={deleting?"danger":"primary"} disabled={!p||busy||(deleting&&confirm!==domain)}>{busy?"Saving…":deleting?"Delete permanently":"Save changes"}</button></div>
  </form>
}
