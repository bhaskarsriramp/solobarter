import {createClient} from "redis";

/**
 * Optional Redis. MongoDB stays the permanent record: when Redis is missing, slow or full,
 * every caller gets `undefined`/`false` back and carries on without it.
 */
let client=null;
export function connectCache(url,make=createClient){
  if(!url)return;
  client=make({url,disableOfflineQueue:true,socket:{connectTimeout:1500,reconnectStrategy:n=>Math.min(500*(n+1),10000)}});
  let reported=false;
  client.on("error",e=>{if(!reported)console.error("Redis unavailable",e.code||e.name);reported=true});
  client.on("ready",()=>{reported=false;console.log("Redis ready")});
  client.connect().catch(()=>{});
}
export async function closeCache(){
  const c=client;client=null;
  if(c)await c.close?.();
}
async function use(work){
  if(!client?.isReady)return undefined;
  let timer;
  try{
    return await Promise.race([work(client),new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error("timeout")),400)})]);
  }catch{return undefined}
  finally{clearTimeout(timer)}
}
export const cacheReady=()=>Boolean(client?.isReady);
export async function getJSON(key){
  const value=await use(c=>c.get("solo:"+key));
  try{return value?JSON.parse(value):undefined}catch{return undefined}
}
export const setJSON=(key,value,seconds)=>use(c=>c.set("solo:"+key,JSON.stringify(value),{EX:seconds}));
export const drop=key=>use(c=>c.del("solo:"+key));

const profileKey=domain=>"profile:"+domain;
/** Call after any change to a listing. The ten-minute expiry covers a missed call. */
export const forgetProfile=domain=>Promise.all([drop(profileKey(domain)),drop("logo-url:"+domain)]);
export async function cachedProfile(domain,load){
  const hit=await getJSON(profileKey(domain));
  if(hit)return hit;
  const row=await load();
  if(row)await setJSON(profileKey(domain),row,600);
  return row;
}

/** Visitor events wait here briefly, then move to MongoDB in batches. No expiry, so Redis never evicts them. */
const queue="solo:activity";
export async function enqueue(event){
  return Boolean(await use(c=>c.rPush(queue,JSON.stringify(event))));
}
let draining=false;
/** `write` stores events in order and returns how many it stored. */
export async function drainQueue(write,size=200){
  if(draining||!client?.isReady)return 0;
  draining=true;
  try{
    const rows=await client.lRange(queue,0,size-1);
    if(!rows.length)return 0;
    const done=await write(rows.map(r=>JSON.parse(r)));
    if(done)await client.lTrim(queue,done,-1);
    return done;
  }finally{draining=false}
}
export function startQueue(write){
  const timer=setInterval(()=>drainQueue(write).catch(e=>console.error("Activity queue paused",e.name)),1000);
  timer.unref();
  return ()=>clearInterval(timer);
}
