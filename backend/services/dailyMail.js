import {randomBytes} from "node:crypto";
import config from "../config.js";
import {communityMailer} from "./communityNotify.js";
import {excerpt,esc,font} from "./communityMail.js";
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

/** "Saturday, 2 January" where the founder is. */
const dayName=(zone,now)=>{const read=timeZone=>new Intl.DateTimeFormat("en-GB",{timeZone,weekday:"long",day:"numeric",month:"long"}).format(now);try{return read(zone||"UTC")}catch{return read("UTC")}};

/** The start of a request, without the greeting. It never holds the whole note: that is read on SoloSaaS. */
export function hint(body){
  const all=excerpt(body,300),rest=all.replace(/^(?:hi|hey|hello|dear|namaste|good (?:morning|afternoon|evening))\b[^,.!?\n]{0,30}(?:[,.!?\n]+|$)\s*/i,"");
  const words=line(rest.length>11?rest:all).replace(/\s+/g," "),letters=[...words],max=Math.min(32,Math.floor(letters.length*.6));
  const cut=letters.slice(0,max).join(""),space=cut.lastIndexOf(" ");
  const start=(letters[max]!==" "&&space>max/2?cut.slice(0,space):cut).replace(/[\s,.;:!?–-]+$/,"");
  return start.charAt(0).toUpperCase()+start.slice(1)+"…";
}
const tiles=["#0f8a66","#7c3aed","#b8570b","#2563eb","#be2f5b","#0e7490"];
/** A coloured letter in place of the logo, because mail apps block pictures from strangers. */
const tile=name=>`<div style="width:44px;height:44px;line-height:44px;border-radius:11px;background:${tiles[[...name].reduce((n,c)=>n+c.codePointAt(0),0)%tiles.length]};color:#ffffff;text-align:center;font-weight:700;font-size:18px;${font}">${esc(([...name][0]||"").toUpperCase())}</div>`;
const row=(name,inner)=>`<tr><td style="padding:16px 0;border-top:1px solid #e6e9f1"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td width="44" valign="top">${tile(name)}</td><td valign="top" style="padding-left:14px;word-break:break-word;${font}">${inner}</td></tr></table></td></tr>`;
const grey=(text,size=15)=>`<div style="font-size:${size}px;line-height:1.5;color:#56617a">${esc(text)}</div>`;
const tag=(label,value)=>`<div style="margin-top:8px"><span style="display:inline-block;background:#eef0ff;border-radius:7px;padding:4px 10px;font-size:14px;line-height:1.4;color:#2b2fc4">${esc(label)} <strong>${esc(value)}</strong></span></div>`;
const lead=p=>row(p.name,`<div style="font-size:17px;line-height:1.35;font-weight:700;color:#101116">${esc(p.name)}</div>${p.about?grey(p.about):""}${tag("Needs",p.need)}`);
const request=r=>row(r.product,`<div style="font-size:17px;line-height:1.35;font-weight:700;color:#101116">${esc(r.name)}${r.name===r.product?"":`<span style="font-weight:400;color:#56617a"> from ${esc(r.product)}</span>`}</div>${grey(r.hint)}${r.need?tag("Can help with",r.need):""}`);
const button=(label,link,main)=>`<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="border-radius:11px;${main?"background:#343aff;border:1px solid #343aff":"border:1px solid #c9cff0"}"><a href="${esc(link)}" style="display:block;padding:14px 18px;font-size:16px;font-weight:700;text-decoration:none;color:${main?"#ffffff":"#343aff"};${font}">${esc(label)}</a></td></tr></table>`;
const section=({label,rows,more,note,action})=>`<tr><td style="padding:26px 28px 0"><div style="font-size:14px;font-weight:700;color:#343aff;padding-bottom:12px;${font}">${esc(label)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0">${rows}</table>${more?`<div style="font-size:15px;color:#56617a;padding:0 0 16px;${font}">${esc(more)}</div>`:""}${action}${note?`<div style="font-size:14px;line-height:1.5;color:#56617a;text-align:center;padding-top:12px;${font}">${esc(note)}</div>`:""}</td></tr>`;
const page=({title,intro,hello,date,preview,body,why,stop})=>`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>${esc(title)}</title></head>
<body style="margin:0;padding:0;background:#f3f4f9"><div style="display:none;max-height:0;overflow:hidden;opacity:0">${esc(preview)}${"&#847;&zwnj;&nbsp;".repeat(60)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f3f4f9"><tr><td align="center" style="padding:20px 8px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:16px">
<tr><td style="padding:22px 28px 0"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td width="30"><img src="${esc(config.appUrl)}/logo-128.png" width="30" height="30" alt="" style="display:block;border:0"></td><td style="padding-left:8px;font-size:17px;font-weight:700;letter-spacing:-.4px;color:#101116;${font}">SoloSaaS</td><td align="right" style="font-size:14px;color:#56617a;${font}">${esc(date)}</td></tr></table></td></tr>
<tr><td style="padding:28px 28px 0;${font}"><div style="font-size:16px;color:#56617a;margin:0 0 6px">${esc(hello)}</div><h1 style="margin:0;font-size:28px;line-height:1.2;letter-spacing:-.7px;color:#101116">${esc(title)}</h1><p style="margin:10px 0 0;font-size:16px;line-height:1.5;color:#3f4a62">${esc(intro)}</p></td></tr>
${body}
<tr><td style="height:30px;line-height:30px;font-size:0">&nbsp;</td></tr>
<tr><td style="border-top:1px solid #e6e9f1;padding:18px 28px 24px;font-size:13px;line-height:1.55;color:#56617a;${font}">${esc(why)}<br><a href="${esc(stop)}" style="color:#56617a">Stop this daily email</a></td></tr>
</table></td></tr></table></body></html>`;

/** `needs` and `requests` hold the first few; `needCount` and `requestCount` are the totals. A section with nothing in it is left out. */
export function dailyEmail({name,own,date="",needs=[],needCount=0,requests=[],requestCount=0,needLink,requestLink,stop}){
  const mine=short(own,40);
  const list=needs.slice(0,SHOWN).map(p=>({name:short(excerpt(p.name),40),about:short(excerpt(p.about),80),need:short(p.need,40)}));
  const asks=requests.slice(0,SHOWN).map(r=>{const product=short(excerpt(r.product),40);return {name:short(r.name||product,40),product,need:short(r.need,40),hint:hint(r.body)}});
  const wants=!requestCount?"":requestCount===1?asks[0].product+" wants to help ":requestCount+" founders want to help ";
  const title=needCount===1?list[0].name+" may need "+mine:needCount?needCount+" products may need "+mine:wants+mine;
  const subject=needCount&&requestCount?needCount+plural(needCount," new lead"," new leads")+" and "+requestCount+plural(requestCount," request"," requests")+" for "+mine:
    needCount>1?needCount+" new leads for "+mine:title;
  const hello="Good morning"+(line(name)?", "+short(name,40):"");
  const intro=needCount?"What "+plural(needCount,"it needs","they need")+" matches what you offer."+(wants?" Also, "+wants+"you.":""):requestCount===1?asks[0].name+" sent you a short note on SoloSaaS.":"Each of them sent you a short note on SoloSaaS.";
  const more=(total,shown)=>total>shown?"And "+(total-shown)+" more on SoloSaaS":"";
  const seeNeeds=needCount===1?"See "+list[0].name:"See all "+needCount+" leads";
  const readAsks=requestCount===1?"Read "+asks[0].name+"’s request":"Read all "+requestCount+" requests";
  const note=plural(requestCount,asks[0]?.name,"They")+" can’t write again until you reply. Replying is free.";
  const why="You get one email a day at most, around 9 AM your time, and only when there is something new for "+mine+".";
  const body=(needCount?section({label:"Who needs you",rows:list.map(lead).join(""),more:more(needCount,list.length),action:button(seeNeeds,needLink,true)}):"")
    +(requestCount?section({label:"Requests for you",rows:asks.map(request).join(""),more:more(requestCount,asks.length),note,action:button(readAsks,requestLink,!needCount)}):"");
  const preview=needCount?list.map(p=>p.name+" needs "+p.need).join(". ")+".":asks.map(r=>r.need?r.product+" can help with "+r.need:r.name+" from "+r.product).join(". ")+".";
  const text=[hello,"",title,intro,"",
    ...(needCount?["WHO NEEDS YOU",...list.map(p=>"- "+p.name+(p.about?": "+p.about:"")+" (needs "+p.need+")"),...[more(needCount,list.length)].filter(Boolean),seeNeeds+": "+needLink,""]:[]),
    ...(requestCount?["REQUESTS FOR YOU",...asks.map(r=>"- "+r.name+(r.name===r.product?"":" from "+r.product)+": "+r.hint),...[more(requestCount,asks.length)].filter(Boolean),readAsks+": "+requestLink,note,""]:[]),
    why,"Stop this daily email: "+stop].join("\n");
  return {subject:subject.slice(0,150),text,html:page({title,intro,hello,date,preview,body,why,stop})};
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
      return {name:author?.displayName,product:t.sides[0].product,need:t.need?.[0]||"",body:note?.body||"",id:t._id};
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
        await mail.sendMail({from:sender,to:person._id,...dailyEmail({...found,name:person.displayName,date:dayName(person.timezone,now),own:found.own.name||found.own.domain,stop,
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
