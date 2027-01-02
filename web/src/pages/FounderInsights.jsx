import React,{useEffect,useState} from "react";
import {X} from "lucide-react";
import {StatsSkeleton,TableSkeleton} from "./skeletons";

const root="/api/discovery/admin/insights";
const pageNames={tools:"Discover · Tools for you",needs:"Discover · Who needs you",saved:"Discover · Saved",analytics:"Analytics",promote:"Promote",listing:"Product page",messages:"Messages"};
const regions=new Intl.DisplayNames(["en"],{type:"region"});
export const place=t=>[t?.city,/^[A-Z]{2}$/.test(t?.country)?regions.of(t.country):""].filter(Boolean).join(", ")||"—";
export function spent(seconds){
  if(!seconds)return "—";
  if(seconds<60)return seconds+"s";
  const minutes=Math.round(seconds/60);
  return minutes<60?minutes+"m":Math.floor(minutes/60)+"h "+minutes%60+"m";
}

export function useInsights(request,on){
  const [data,set]=useState({founders:{},error:"",ready:false});
  useEffect(()=>{
    if(!on)return;
    let current=true;
    request("GET",undefined,root).then(r=>{if(current)set({founders:r.founders,error:"",ready:true})})
      .catch(e=>{if(current)set({founders:{},error:e.message,ready:true})});
    return ()=>{current=false};
  },[request,on]);
  return data;
}

export default function FounderInsights({email,request,close,stamp,Stats,Table}){
  const [d,set]=useState(null),[error,warn]=useState("");
  useEffect(()=>{
    let current=true;
    set(null);warn("");
    request("GET",undefined,root+"?email="+encodeURIComponent(email)).then(r=>{if(current)set(r)}).catch(e=>{if(current)warn(e.message)});
    return ()=>{current=false};
  },[email,request]);
  const sum=key=>d.products.reduce((n,p)=>n+(p[key]||0),0);
  return <section className="oa-card" aria-label={"Activity for "+email}>
    <div className="oa-line"><h2>{email}</h2><button aria-label="Close founder details" onClick={close}><X/></button></div>
    {error&&<p role="alert">{error}</p>}
    {!d&&!error&&<><StatsSkeleton/><TableSkeleton rows={4}/></>}
    {d&&<>
      <Stats values={[["Time spent, 30 days",spent(d.seconds)],["Visits, 30 days",d.sessions],["Products opened",d.products.filter(p=>p.view).length],["Website clicks",sum("visit")]]}/>
      <h2>Interests</h2>
      <p>Ranked from the products they open, visit and save. A website click counts for more than an open.</p>
      <Table headers={["Kind of product","Products","Opens","Website clicks","Saves"]} rows={d.interests.map(k=>[k.name,k.name,k.products,k.view,k.visit,k.save])}/>
      <br/><h2>Products they checked out</h2>
      <Table headers={["Product","Category","Opens","Website clicks","Saved","Last seen"]} rows={d.products.map(p=>[p.domain,
        <a className="oa-product" href={"/?product="+p.domain} target="_blank" rel="noreferrer"><strong>{p.name||p.domain}</strong><small>{p.domain}</small></a>,
        p.category||"—",p.view||0,p.visit||0,d.bookmarks.includes(p.domain)?"Yes":"—",stamp(p.last)])}/>
      <br/><h2>Pages, last 30 days</h2>
      <Table headers={["Page","Opens","Time spent"]} rows={d.pages.map(p=>[p.page,pageNames[p.page]||p.page,p.opens,spent(p.seconds)])}/>
      <br/><h2>Daily activity</h2>
      <Table headers={["Day (UTC)","Visits","Time spent","Location","Device"]} rows={d.days.map(t=>[t.day,t.day,t.sessions||0,spent(t.seconds),place(t),t.device||"—"])}/>
    </>}
  </section>;
}
