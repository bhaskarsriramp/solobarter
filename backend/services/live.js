/**
 * One open connection per browser tab, so requests, messages, read marks and "typing…" arrive at once.
 * Kept in this process only. Nothing is lost without it: pages also check now and then.
 */
const TABS=10,HOUR=3600000;
export function createLive({beat=25000}={}){
  const tabs=new Map();
  const write=(res,event)=>res.write("data: "+JSON.stringify(event)+"\n\n");
  function send(email,event){
    for(const res of tabs.get(email)||[])write(res,event);
  }
  const timer=setInterval(()=>{for(const set of tabs.values())for(const res of set)res.write(":\n\n")},beat);
  timer.unref();
  return {
    send,
    here:email=>tabs.has(email),
    /** Keeps the answer open. Closed after an hour, so the browser connects again and the login is checked again. */
    open(email,res,first){
      const mine=tabs.get(email)||new Set();
      if(mine.size>=TABS)return false;
      tabs.set(email,mine.add(res));
      res.set({"Content-Type":"text/event-stream","Cache-Control":"no-cache, no-transform","X-Accel-Buffering":"no"});
      res.flushHeaders();
      res.write("retry: 2000\n\n");write(res,first);
      const end=setTimeout(()=>res.end(),HOUR);end.unref();
      res.on("close",()=>{clearTimeout(end);mine.delete(res);if(!mine.size&&tabs.get(email)===mine)tabs.delete(email)});
      return true;
    },
    stop(){clearInterval(timer);for(const set of tabs.values())for(const res of set)res.destroy()}
  };
}
