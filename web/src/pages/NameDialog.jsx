import React,{useLayoutEffect,useRef,useState} from "react";

/** Asked once, before a founder uses Discover. It has no close button, and Escape doesn't close it. */
export function NameDialog({request,done}){
  const ref=useRef(null),input=useRef(null),[name,set]=useState(""),[busy,wait]=useState(false),[error,warn]=useState("");
  const ready=[...name.trim()].length>1&&/\p{L}/u.test(name);
  useLayoutEffect(()=>{
    const d=ref.current,stay=()=>{d.showModal();input.current.focus()};
    stay();
    // Some browsers close a dialog on the second Escape.
    d.addEventListener("close",stay);
    return ()=>{d.removeEventListener("close",stay);d.close()};
  },[]);
  async function save(e){
    e.preventDefault();
    if(!ready||busy)return;
    wait(true);warn("");
    try{done(await request("POST",{name},"/api/discovery/name"))}catch(e){warn(e.message);wait(false)}
  }
  return <dialog ref={ref} className="founder-dialog ms-sheet name-dialog" aria-labelledby="name-title" onCancel={e=>e.preventDefault()}>
    <div><h2 id="name-title">What’s your name?</h2>
      <p>Founders see it when you send a request, reply, or post a review or comment.</p>
      <form onSubmit={save}>
        <label>Your name<input ref={input} value={name} onChange={e=>set(e.target.value)} required minLength={2} maxLength={40} autoComplete="name"/></label>
        {error&&<p role="alert">{error}</p>}
        <button className="ds-btn" disabled={!ready||busy}>{busy?"Saving…":"Continue"}</button>
      </form></div>
  </dialog>;
}
