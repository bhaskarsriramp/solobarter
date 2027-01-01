import React,{useEffect,useState} from "react";
import {ChevronUp} from "lucide-react";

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

/** Unread messages and requests, for the red bubble. */
export const refreshUnread=()=>window.dispatchEvent(new Event("solo:unread"));
export function useUnread(on){
  const [count,set]=useState(0);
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
