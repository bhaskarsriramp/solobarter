import React,{useEffect,useRef,useState} from "react";
import {Link} from "react-router-dom";
import {ChevronUp,X} from "lucide-react";

const live=import.meta.env.MODE==="launch";
const idleAfter=60000,sessionGap=30*60000;

/** Counts only time the page is visible and in use, and sends it in small steps. */
export function useTimeSpent(page){
  useEffect(()=>{
    if(!live||!page)return;
    let opened=true,seconds=0,lastInput=Date.now();
    const active=()=>{lastInput=Date.now()};
    function send(){
      if(!seconds&&!opened)return;
      let session=false;
      try{
        session=Date.now()-Number(localStorage.getItem("solo.seen")||0)>sessionGap;
        localStorage.setItem("solo.seen",Date.now());
      }catch{}
      fetch("/api/discovery/usage",{method:"POST",keepalive:true,headers:{"Content-Type":"application/json"},
        body:JSON.stringify({page,seconds:Math.min(60,seconds),opened,session})}).catch(()=>{});
      seconds=0;opened=false;
    }
    const timer=setInterval(()=>{
      if(!document.hidden&&Date.now()-lastInput<idleAfter)seconds++;
      if(seconds>=30)send();
    },1000);
    const hidden=()=>{if(document.hidden)send()};
    const events=["pointerdown","pointermove","keydown","scroll","touchstart"];
    for(const e of events)window.addEventListener(e,active,{passive:true});
    document.addEventListener("visibilitychange",hidden);
    return ()=>{
      clearInterval(timer);send();
      for(const e of events)window.removeEventListener(e,active);
      document.removeEventListener("visibilitychange",hidden);
    };
  },[page]);
}

/** One open connection to the server. Every part of the page hears its news with useLive. */
let source=null,retry=0,tries=0;
export const isLive=()=>source?.readyState===1;
function connect(){
  if(!live||source||!window.EventSource)return;
  source=new EventSource("/api/discovery/messages/live");
  source.onmessage=e=>{tries=0;window.dispatchEvent(new CustomEvent("solo:live",{detail:JSON.parse(e.data)}))};
  source.onerror=()=>{
    // The browser connects again by itself, except after an error answer, for example while SoloSaaS restarts.
    if(source?.readyState!==2)return;
    source=null;clearTimeout(retry);
    retry=setTimeout(connect,Math.min(60000,2000*2**tries++)*(0.7+Math.random()*0.6));
  };
}
function disconnect(){clearTimeout(retry);source?.close();source=null;tries=0}
export function useLive(hear){
  const latest=useRef(hear);
  useEffect(()=>{latest.current=hear});
  useEffect(()=>{
    const on=e=>latest.current(e.detail);
    window.addEventListener("solo:live",on);
    return ()=>window.removeEventListener("solo:live",on);
  },[]);
}

/** Unread messages and requests, for the red bubble. */
export const refreshUnread=()=>window.dispatchEvent(new Event("solo:unread"));
export function useUnread(on){
  const [count,set]=useState(0);
  useLive(e=>{if(e.unread!==undefined)set(e.unread)});
  useEffect(()=>{
    if(!on)return;
    connect();
    // Browsers keep a page you left for the Back button. It must not hold a connection meanwhile.
    const back=e=>{if(e.persisted)connect()};
    window.addEventListener("pagehide",disconnect);window.addEventListener("pageshow",back);
    return ()=>{window.removeEventListener("pagehide",disconnect);window.removeEventListener("pageshow",back);disconnect()};
  },[on]);
  useEffect(()=>{
    if(!live||!on)return;
    const load=()=>{if(!document.hidden)fetch("/api/discovery/messages/unread").then(r=>r.ok?r.json():null).then(r=>r&&set(r.count)).catch(()=>{})};
    load();
    const timer=setInterval(load,60000);
    window.addEventListener("solo:unread",load);
    document.addEventListener("visibilitychange",load);
    return ()=>{clearInterval(timer);window.removeEventListener("solo:unread",load);document.removeEventListener("visibilitychange",load)};
  },[on]);
  return on?count:0;
}

const codeOf=page=>[...page.querySelectorAll("script[type=module][src]")].map(s=>s.getAttribute("src")).join();
/** Nothing typed, no image waiting and no window open, so loading the page again loses nothing. */
const nothingOpen=()=>!document.querySelector("dialog[open],.ms-shots li,[role=menu]")&&
  ![...document.querySelectorAll("textarea,input:is([type=text],[type=email],[type=password],[type=url],[type=number],[type=search],:not([type]))")].some(i=>i.value.trim());
/**
 * After a release, pages that were already open still run the old code. They notice when they connect again,
 * and load the new one when it disturbs nobody: in the background, when changing tabs, or in a quiet conversation.
 */
export function useNewVersion(on,tab){
  const old=useRef(false),first=useRef(true),now=useRef(tab);
  const update=()=>{
    if(!old.current||!nothingOpen())return;
    try{
      if(Date.now()-Number(sessionStorage.getItem("solo.updated")||0)<600000)return;
      sessionStorage.setItem("solo.updated",Date.now());
    }catch{return}
    window.location.reload();
  };
  const check=useRef(0),timer=useRef(0);
  async function look(){
    if(old.current||Date.now()-check.current<10000)return;
    check.current=Date.now();
    try{
      const r=await fetch("/",{cache:"no-store"}),mine=codeOf(document);
      const latest=r.ok&&codeOf(new DOMParser().parseFromString(await r.text(),"text/html"));
      old.current=!!(mine&&latest&&mine!==latest);
    }catch{}
  }
  useLive(e=>{
    if(e.type!=="ready")return;
    if(first.current){first.current=false;return}
    // The server restarts a moment before the new page is in place. Pages also shouldn't all ask at once.
    clearTimeout(timer.current);timer.current=setTimeout(look,15000+Math.random()*15000);
  });
  useEffect(()=>{if(now.current!==tab){now.current=tab;update()}},[tab]);
  useEffect(()=>{
    if(!live||!on)return;
    let used=Date.now();
    const active=()=>{used=Date.now()},seen=()=>{if(!document.hidden&&Date.now()-check.current>300000)look()};
    const quiet=setInterval(()=>{if(old.current&&(document.hidden||(now.current==="messages"&&Date.now()-used>4000)))update()},2000);
    for(const e of ["pointerdown","keydown","wheel","touchstart"])window.addEventListener(e,active,{passive:true});
    document.addEventListener("visibilitychange",seen);
    return ()=>{clearInterval(quiet);clearTimeout(timer.current);document.removeEventListener("visibilitychange",seen);
      for(const e of ["pointerdown","keydown","wheel","touchstart"])window.removeEventListener(e,active)};
  },[on]);
}

/** A short notice for news that arrives while the founder is on another page. */
export function LiveNotice({target,tab}){
  const [news,set]=useState(null);
  useLive(e=>{if(e.type==="news"&&tab!=="messages")set(e)});
  useEffect(()=>{
    if(!news)return;
    const timer=setTimeout(()=>set(null),8000);
    return ()=>clearTimeout(timer);
  },[news]);
  if(!news||tab==="messages")return null;
  const text={request:"New request",yes:"Is interested. You can now talk.",email:"Shared their email",call:"Added a call link"}[news.kind]||news.text;
  return <div className="live-notice" role="status"><Link to={"?"+new URLSearchParams({discover:target,tab:"messages",chat:news.id})} onClick={()=>set(null)}>
    <strong>{news.from}</strong><span>{news.kind==="request"&&news.text?"New request: "+news.text:text}</span></Link>
    <button aria-label="Dismiss" onClick={()=>set(null)}><X size={18}/></button></div>;
}

export function BackToTop(){
  const [shown,show]=useState(false);
  useEffect(()=>{
    const update=()=>show(window.scrollY>300);
    update();
    window.addEventListener("scroll",update,{passive:true});
    return ()=>window.removeEventListener("scroll",update);
  },[]);
  if(!shown)return null;
  return <button type="button" className="to-top" aria-label="Back to top" onClick={()=>
    window.scrollTo({top:0,behavior:window.matchMedia("(prefers-reduced-motion: reduce)").matches?"instant":"smooth"})}><ChevronUp size={24}/></button>;
}
