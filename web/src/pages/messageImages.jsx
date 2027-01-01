import React,{useEffect,useLayoutEffect,useRef,useState} from "react";
import {ChevronLeft,ChevronRight,X} from "lucide-react";

export const MAX_IMAGES=7;
const MAX_BYTES=10*1024*1024,LONG_SIDE=2560,types=["image/jpeg","image/png","image/webp"];
export const ACCEPT=types.join(",");
/** Pictures sent from this page, so they stay on screen without loading again. */
const sent=new Map();
const srcOf=i=>i.url||sent.get(i.id)||"/api/discovery/messages/image?id="+encodeURIComponent(i.id);

/** Makes a smaller copy. Drawing it again also removes hidden details, such as where a photo was taken. */
async function shrink(file){
  const picture=await createImageBitmap(file,{imageOrientation:"from-image"});
  const scale=Math.min(1,LONG_SIDE/Math.max(picture.width,picture.height));
  const canvas=document.createElement("canvas"),w=canvas.width=Math.max(1,Math.round(picture.width*scale)),h=canvas.height=Math.max(1,Math.round(picture.height*scale));
  const draw=canvas.getContext("2d"),save=type=>new Promise(done=>canvas.toBlob(done,type,0.86));
  draw.drawImage(picture,0,0,w,h);picture.close();
  let blob=await save("image/webp");
  if(blob?.type!=="image/webp"){
    // Safari can't write WebP. JPEG has no transparency, so it gets a white background.
    draw.globalCompositeOperation="destination-over";draw.fillStyle="white";draw.fillRect(0,0,w,h);
    blob=await save("image/jpeg");
  }
  if(!blob)throw new Error("unreadable");
  return {key:crypto.randomUUID(),blob,url:URL.createObjectURL(blob),w,h};
}
/** Checks and prepares the chosen files. Returns the good ones, and one line about the rest. */
export async function prepareImages(files,room){
  const shots=[];let problem="";
  for(const file of files){
    if(!types.includes(file.type)){problem="Use JPG, PNG or WebP images.";continue}
    if(file.size>=MAX_BYTES){problem=file.name+" is too large. Each image must be under 10 MB.";continue}
    if(shots.length>=room){problem="You can send up to "+MAX_IMAGES+" images with a message.";break}
    try{shots.push(await shrink(file))}catch{problem=file.name+" can’t be opened as an image."}
  }
  return {shots,problem};
}
/** Uploads a few at a time. A picture that already arrived isn't sent again. */
export async function uploadImages(shots,talk){
  const waiting=shots.filter(s=>!s.id);
  const next=async()=>{
    for(let s;s=waiting.shift();){
      const r=await fetch("/api/discovery/messages/image?"+new URLSearchParams({id:talk,w:s.w,h:s.h}),{method:"POST",headers:{"Content-Type":s.blob.type},body:s.blob,signal:AbortSignal.timeout(90000)});
      const data=await r.json().catch(()=>({error:"An image didn’t arrive. Try again."}));
      if(!r.ok)throw new Error(data.error);
      s.id=data.id;sent.set(s.id,s.url);
    }
  };
  await Promise.all([next(),next(),next()]);
  return shots.map(s=>s.id);
}

export function Shots({shots,remove}){
  return !!shots.length&&<ul className="ms-shots" aria-label="Images to send">{shots.map((s,i)=><li key={s.key}><img src={s.url} alt={"Image "+(i+1)}/>
    <button type="button" aria-label={"Remove image "+(i+1)} onClick={()=>remove(s)}><X size={14}/></button></li>)}</ul>;
}
export function Pictures({images}){
  const [open,show]=useState(-1),one=images.length===1;
  return <><div className={"ms-pictures"+(one?" is-one":"")}>{images.map((i,n)=><button type="button" key={i.id||i.key} aria-label={"Open image "+(n+1)+" of "+images.length} onClick={()=>show(n)}
      style={one?{aspectRatio:Math.min(4,Math.max(.6,i.w/i.h)),width:Math.min(i.w<i.h?230:360,Math.max(140,i.w))}:undefined}><img loading="lazy" src={srcOf(i)} alt=""/></button>)}</div>
    {open>=0&&<Viewer images={images} start={open} close={()=>show(-1)}/>}</>;
}
function Viewer({images,start,close}){
  const [at,go]=useState(start),ref=useRef(null),box=useRef(null),n=images.length;
  useLayoutEffect(()=>{
    const d=ref.current,from=document.activeElement;
    d.showModal();box.current.focus({preventScroll:true});
    return ()=>{d.close();from?.focus?.({preventScroll:true})};
  },[]);
  const move=by=>go(i=>(i+by+n)%n);
  useEffect(()=>{
    const keys=e=>{if(n>1&&e.key==="ArrowRight")move(1);if(n>1&&e.key==="ArrowLeft")move(-1)};
    document.addEventListener("keydown",keys);
    return ()=>document.removeEventListener("keydown",keys);
  },[n]);
  return <dialog ref={ref} className="ms-viewer" aria-label={"Image "+(at+1)+" of "+n} onCancel={e=>{e.preventDefault();close()}}>
    <div ref={box} tabIndex={-1} onClick={e=>{if(e.target===box.current)close()}}>
      <img src={srcOf(images[at])} alt={"Image "+(at+1)+" of "+n}/>
      <button className="is-close" aria-label="Close" onClick={close}><X size={22}/></button>
      {n>1&&<><button className="is-back" aria-label="Previous image" onClick={()=>move(-1)}><ChevronLeft size={24}/></button>
        <button className="is-next" aria-label="Next image" onClick={()=>move(1)}><ChevronRight size={24}/></button><span>{at+1} of {n}</span></>}
    </div></dialog>;
}
