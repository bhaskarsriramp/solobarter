import {randomBytes} from "node:crypto";
import config from "../config.js";
import {communityMailer} from "./communityNotify.js";
import {excerpt,esc,font,mailLayout} from "./communityMail.js";
import {ownersOf} from "./ownership.js";

const minute=60000,day=86400000;
/** Sent at 9 in the morning. If the server was down then, it still goes out before noon, and after that it waits for tomorrow. */
export const HOUR=9,LAST=12,SHOWN=3;
const TRIES=3,RETRY=10*minute,BATCH=50;
/** New items are counted up to a few minutes ago, so nothing that is being saved right now is skipped. */
const SETTLE=2*minute;
const line=s=>String(s??"").replace(/[\r\n\t]+/g," ").trim();
const short=(s,max)=>{const l=[...line(s)];return l.length>max?l.slice(0,max).join("").trimEnd()+"…":l.join("")};
const plural=(n,one,many)=>n===1?one:many;

/** The date and time on the founder's own clock. An unknown timezone counts as UTC. */
export function localTime(zone,now){
  const read=timeZone=>Object.fromEntries(new Intl.DateTimeFormat("en-CA",{timeZone,year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",hourCycle:"h23"})
    .formatToParts(now).map(p=>[p.type,p.value]));
  let t;try{t=read(zone||"UTC")}catch{t=read("UTC")}
  return {date:t.year+"-"+t.month+"-"+t.day,hour:+t.hour,minute:+t.minute};
}

const button=(label,link,main)=>`<a href="${esc(link)}" style="display:inline-block;border-radius:10px;padding:12px 22px;font-size:16px;font-weight:600;text-decoration:none;${main?"background:#343aff;border:1px solid #343aff;color:#ffffff":"border:1px solid #cdd3e4;color:#14213b"};${font}">${esc(label)}</a>`;
const card=(n,label,rows,more,action)=>`<tr><td style="padding:0 0 14px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border:1px solid #e2e6f0;border-radius:14px"><tr><td style="padding:20px 20px 6px"><table role="presentation" cellpadding="0" cellspacing="0"><tr><td style="font-size:34px;line-height:1;font-weight:700;letter-spacing:-1px;color:#343aff;padding-right:12px;${font}">${n}</td><td style="font-size:16px;line-height:1.35;font-weight:600;color:#14213b;${font}">${esc(label)}</td></tr></table></td></tr>${rows}
${more?`<tr><td style="padding:4px 20px 6px;font-size:14px;color:#5b687f;${font}">${esc(more)}</td></tr>`:""}<tr><td style="padding:8px 20px 20px">${action}</td></tr></table></td></tr>`;
const tiles=["#0f8a66","#7c3aed","#b8570b","#2563eb","#be2f5b","#0e7490"];
/** A coloured letter in place of the logo, because mail apps block pictures from strangers. */
const product=p=>`<tr><td style="padding:10px 20px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td width="40" valign="top"><div style="width:40px;height:40px;line-height:40px;border-radius:10px;background:${tiles[[...p.name].reduce((n,c)=>n+c.codePointAt(0),0)%tiles.length]};color:#ffffff;text-align:center;font-weight:700;font-size:17px;${font}">${esc(([...p.name][0]||"").toUpperCase())}</div></td><td style="padding-left:12px;word-break:break-word;${font}"><div style="font-size:16px;font-weight:600;color:#14213b">${esc(p.name)}</div>${p.about?`<div style="font-size:14px;line-height:1.45;color:#5b687f">${esc(p.about)}</div>`:""}<div style="font-size:14px;line-height:1.45;color:#343aff;font-weight:600">May need ${esc(p.need)}</div></td></tr></table></td></tr>`;
const request=r=>`<tr><td style="padding:8px 20px"><div style="background:#f6f7fb;border-radius:12px;padding:14px 16px;word-break:break-word;${font}"><div style="font-size:15px;color:#14213b"><strong>${esc(r.name)}</strong><span style="color:#5b687f"> · ${esc(r.product)}</span></div><div style="font-size:15px;line-height:1.5;color:#14213b;margin-top:4px;white-space:pre-line">${esc(r.body)}</div></div></td></tr>`;

/** `needs` and `requests` hold the first few; `needCount` and `requestCount` are the totals. A card with nothing in it is left out. */
export function dailyEmail({name,own,needs=[],needCount=0,requests=[],requestCount=0,needLink,requestLink,stop}){
  const mine=short(own,60);
  const list=needs.slice(0,SHOWN).map(p=>({name:short(excerpt(p.name),60),about:short(excerpt(p.about),90),need:short(p.need,60)}));
  const asks=requests.slice(0,SHOWN).map(r=>({name:short(r.name||r.product,40),product:short(excerpt(r.product),60),body:excerpt(r.body,300)}));
  const needLine=plural(needCount,"new product may need ","new products may need ")+mine;
  const askLine=plural(requestCount,"request","requests")+" waiting for your reply";
  const subject=needCount?needCount+" "+needLine+(requestCount?", and "+requestCount+plural(requestCount," request"," requests"):""):
    requestCount===1?asks[0].name+" sent you a request":requestCount+" founders sent you a request";
  const title="Good morning"+(line(name)?", "+short(name,40):""),intro="Here is what’s new for "+mine+" on SoloSaaS.";
  const more=(total,shown)=>total>shown?"And "+(total-shown)+" more on SoloSaaS.":"";
  const why="You get at most one of these a day, around 9 AM your time, and only when there is something new for "+mine+".";
  const body=(needCount?card(needCount,needLine,list.map(product).join(""),more(needCount,list.length),button("See who needs you",needLink,true)):"")
    +(requestCount?card(requestCount,askLine,asks.map(request).join(""),more(requestCount,asks.length),button("Read and reply",requestLink,!needCount)):"");
  const text=[title,"",intro,"",
    ...(needCount?[needCount+" "+needLine,...list.map(p=>"- "+p.name+": may need "+p.need),...[more(needCount,list.length)].filter(Boolean),"See who needs you: "+needLink,""]:[]),
    ...(requestCount?[requestCount+" "+askLine,...asks.flatMap(r=>["- "+r.name+" ("+r.product+"): "+r.body]),...[more(requestCount,asks.length)].filter(Boolean),"Read and reply: "+requestLink,""]:[]),
    why,"Stop this daily email: "+stop].join("\n");
  return {subject:subject.slice(0,150),text,html:mailLayout({title,preview:needCount?list.map(p=>p.name).join(", "):asks[0].body,intro,body,why,links:[["Stop this daily email",stop]]})};
}

/** One email a day at most, at 9 AM where the founder is. It holds only what is new since the last one, and is not sent when nothing is. */
export async function installDailyMail({db,mail=communityMailer,sender=config.communityMail.from}){
  const users=db.collection("founders"),listings=db.collection("listings"),talks=db.collection("conversations"),messages=db.collection("messages");
  await users.createIndex({timezone:1,dailyDay:1});

  /** What is new for one founder after `since`, up to `until`. */
  async function news(person,since,until){
    const own=await listings.findOne({domain:person.domains[0]},{projection:{domain:1,name:1,offers:1}});
    if(!own)return null;
    const fresh={$lte:until,...(since?{$gt:since}:{})},offers=own.offers||[];
    const canAsk=offers.length&&(await ownersOf(db,[own])).get(own.domain).has(person._id);
    const known=canAsk?(await talks.find({"sides.email":person._id},{projection:{sides:1}}).toArray()).flatMap(t=>t.sides.map(s=>s.listing)):[];
    const match={scannedAt:{$exists:true},domain:{$nin:person.domains},_id:{$nin:known},needs:{$in:offers},createdAt:fresh};
    const asked={"sides.1.email":person._id,"sides.1.unread":{$gt:0},"sides.1.muted":{$ne:true},state:"waiting",at:fresh};
    const wantsAsks=person.messageEmails!==false;
    const [needCount,found,requestCount,waiting]=await Promise.all([
      canAsk?listings.countDocuments(match):0,
      canAsk?listings.aggregate([{$match:match},{$project:{domain:1,name:1,tagline:1,category:1,createdAt:1,both:{$setIntersection:["$needs",offers]}}},
        {$addFields:{fit:{$size:"$both"}}},{$sort:{fit:-1,createdAt:-1,domain:1}},{$limit:SHOWN}]).toArray():[],
      wantsAsks?talks.countDocuments(asked):0,
      wantsAsks?talks.find(asked).sort({at:-1}).limit(SHOWN).toArray():[]]);
    const requests=await Promise.all(waiting.map(async t=>{
      const [author,note]=await Promise.all([users.findOne({_id:t.sides[0].email},{projection:{displayName:1}}),messages.findOne({talk:t._id,email:t.sides[0].email},{sort:{at:1}})]);
      return {name:author?.displayName,product:t.sides[0].product,body:note?.body||"",id:t._id};
    }));
    return {own,needCount,requestCount,requests,
      needs:found.map(p=>({name:p.name||p.domain,about:p.tagline||p.category||"",need:offers.find(o=>p.both.includes(o))}))};
  }

  async function deliver(person,today,now){
    // Claimed first, so two servers or two rounds never send the same morning twice.
    const again=person.dailyRetry&&person.dailyDay===today;
    const claimed=await users.updateOne({_id:person._id,dailyEmails:{$ne:false},...(again?{dailyRetry:person.dailyRetry}:{dailyDay:person.dailyDay??null})},
      {$set:{dailyDay:today,dailyAt:new Date(now)},$unset:{dailyRetry:""}});
    if(!claimed.modifiedCount)return;
    const until=new Date(now-SETTLE);
    try{
      const found=await news(person,person.dailySeen,until);
      if(!found)return;
      if(found.needCount||found.requestCount){
        let token=person.emailToken;
        if(!token){token=randomBytes(24).toString("hex");await users.updateOne({_id:person._id},{$set:{emailToken:token}})}
        const stop=config.appUrl+"/api/discovery/email-preferences?t="+token+"&k=daily";
        const open=extra=>config.appUrl+"/?"+new URLSearchParams({discover:found.own.domain,...extra});
        await mail.sendMail({from:sender,to:person._id,...dailyEmail({...found,name:person.displayName,own:found.own.name||found.own.domain,stop,
          needLink:open({tab:"demand"}),requestLink:open({tab:"messages",...(found.requestCount===1?{chat:found.requests[0].id}:{})})}),
          headers:{"List-Unsubscribe":"<"+stop+">","List-Unsubscribe-Post":"List-Unsubscribe=One-Click"}});
      }
      await users.updateOne({_id:person._id},{$set:{dailySeen:until},$unset:{dailyTries:""}});
    }catch(e){
      console.error("Daily email failed",e.code||e.name);
      // What was not sent stays new, so tomorrow's email still holds it.
      const tries=again?(person.dailyTries||0)+1:0;
      await users.updateOne({_id:person._id},tries+1<TRIES?{$set:{dailyRetry:new Date(now+RETRY),dailyTries:tries}}:{$unset:{dailyTries:""}});
    }
  }

  async function sendDue(now=Date.now()){
    if(!mail)return;
    for(const zone of await users.distinct("timezone").then(all=>[...all.filter(z=>typeof z==="string"),null])){
      const t=localTime(zone,now);
      if(t.hour<HOUR||t.hour>=LAST)continue;
      // Someone who joined after 9 this morning hears from us tomorrow. Nobody gets two within 20 hours, even after changing timezone.
      const nine=new Date(now-((t.hour-HOUR)*60+t.minute)*minute);
      const due=await users.find({timezone:zone,"domains.0":{$exists:true},verifiedAt:{$type:"date",$lt:nine},dailyEmails:{$ne:false},
        $or:[{dailyDay:{$ne:t.date},$or:[{dailyAt:{$exists:false}},{dailyAt:{$lt:new Date(now-20*day/24)}}]},{dailyDay:t.date,dailyRetry:{$lte:new Date(now)}}]})
        .sort({_id:1}).limit(BATCH).toArray();
      for(const person of due)await deliver(person,t.date,now);
    }
  }
  let running=false;
  function start(){
    if(!mail)return console.log("Daily emails are off: no mailbox set.");
    setInterval(()=>{
      if(running)return;
      running=true;
      sendDue().catch(e=>console.error("Daily emails paused",e.name)).finally(()=>{running=false});
    },minute).unref();
  }
  return {sendDue,start};
}
