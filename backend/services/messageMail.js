import {randomBytes} from "node:crypto";
import config from "../config.js";
import {communityMailer} from "./communityNotify.js";
import {excerpt,mailLayout,mailNote} from "./communityMail.js";

const minute=60000;
/** Messages close together share one email: it waits two minutes, and a conversation sends at most one every 30 minutes. */
const WAIT=2*minute,GAP=30*minute,RETRY=10*minute;
const line=s=>String(s??"").replace(/[\r\n\t]+/g," ").trim();

export function messageEmail({name,product,kind,posts,link,mute,stop}){
  const from=line(name||product),first=[...from].slice(0,40).join("");
  const title=kind==="request"?first+" sent you a request":kind==="yes"&&posts.length<2?first+" is interested. You can now talk":
    first+" sent you "+(posts.length>1?posts.length+" messages":"a message");
  const intro=kind==="request"?"They make "+line(product)+", which may fit what you need. They can’t write again unless you’re interested.":"About your conversation with "+line(product)+" on SoloSaaS.";
  const words=posts.slice(-5).map(p=>p.kind==="yes"?"I’m interested.":p.kind==="email"?"Shared their email address with you.":p.kind==="call"?"Sent you a call link.":excerpt(p.body)+(p.images?.length?" ("+p.images.length+(p.images.length>1?" images)":" image)"):""));
  const action=kind==="request"?"Read and answer":"Open conversation";
  const why="You get this email because "+(kind==="request"?"founders can send requests to products on SoloSaaS, at most 3 a week.":"you’re in this conversation on SoloSaaS.");
  const text=[title,"",intro,"",...words.flatMap(w=>[w,""]),action+": "+link,"",why,"Mute this conversation: "+mute,"Stop emails about messages: "+stop].join("\n");
  return {subject:title.slice(0,150),text,html:mailLayout({title,preview:words.at(-1)||intro,intro,body:words.map(mailNote).join(""),link,action,why,
    links:[["Mute this conversation",mute],["Stop emails about messages",stop]]})};
}

export function installMessageAlerts({db,mail=communityMailer,sender=config.communityMail.from}){
  const talks=db.collection("conversations"),messages=db.collection("messages"),users=db.collection("founders"),listings=db.collection("listings");
  /** Plans an email for one side. Later messages join an email that is already planned. */
  async function alert(talk,side,now=Date.now()){
    if(!mail||talk.sides[side].muted||talk.sides[side].mailDue)return;
    await talks.updateOne({_id:talk._id,["sides."+side+".mailDue"]:{$exists:false}},
      {$set:{["sides."+side+".mailDue"]:new Date(Math.max(now+WAIT,(+talk.sides[side].mailedAt||0)+GAP))}});
  }
  async function deliver(talk,side,now){
    const at="sides."+side+".",lease=new Date(now+RETRY);
    const claimed=await talks.findOneAndUpdate({_id:talk._id,[at+"mailDue"]:talk.sides[side].mailDue},{$set:{[at+"mailDue"]:lease},$inc:{[at+"mailTries"]:1}},{returnDocument:"after",includeResultMetadata:false});
    if(!claimed)return;
    const me=claimed.sides[side],them=claimed.sides[1-side];
    const done=async set=>{
      if(set)await talks.updateOne({_id:talk._id},{$set:set});
      // If another message arrived meanwhile, the plan stays and the next email covers it.
      await talks.updateOne({_id:talk._id,lastAt:claimed.lastAt},{$unset:{[at+"mailDue"]:"",[at+"mailTries"]:""}});
    };
    if(me.mailTries>3){console.error("Message email given up");return done({[at+"mailedAt"]:new Date(now)})}
    const person=await users.findOne({_id:me.email},{projection:{messageEmails:1,emailToken:1}});
    // Already read means they are here, so no email.
    if(!person||person.messageEmails===false||me.muted||!me.unread||!["waiting","open"].includes(claimed.state))return done();
    const posts=await messages.find({talk:talk._id,email:them.email,readAt:{$exists:false},at:{$gt:me.mailedSeen||new Date(0),$lte:claimed.lastAt}}).sort({at:1}).limit(50).toArray();
    if(!posts.length)return done();
    const [author,product,own]=await Promise.all([users.findOne({_id:them.email},{projection:{displayName:1}}),
      listings.findOne({_id:them.listing},{projection:{name:1}}),listings.findOne({_id:me.listing},{projection:{domain:1}})]);
    let token=person.emailToken;
    if(!token){token=randomBytes(24).toString("hex");await users.updateOne({_id:me.email},{$set:{emailToken:token}})}
    const settings=config.appUrl+"/api/discovery/email-preferences?t="+token;
    const stop=settings+"&k=messages",mute=settings+"&k="+talk._id;
    const link=config.appUrl+"/?"+new URLSearchParams({discover:own?.domain||"",tab:"messages",chat:talk._id});
    try{
      await mail.sendMail({from:sender,to:me.email,...messageEmail({name:author?.displayName,product:product?.name||them.product,
        kind:claimed.state==="waiting"?"request":posts[0].kind==="yes"?"yes":"message",posts,link,mute,stop}),
        headers:{"List-Unsubscribe":"<"+stop+">","List-Unsubscribe-Post":"List-Unsubscribe=One-Click"}});
    }catch(e){console.error("Message email failed",e.code||e.name);return}
    await done({[at+"mailedAt"]:new Date(now),[at+"mailedSeen"]:posts.at(-1).at});
  }
  async function sendDue(now=Date.now()){
    if(!mail)return;
    const due={$lte:new Date(now)};
    for(const talk of await talks.find({"sides.mailDue":due}).limit(50).toArray())
      for(const side of [0,1])if(+talk.sides[side].mailDue<=now)await deliver(talk,side,now);
  }
  let running=false;
  function start(){
    if(!mail)return console.log("Message emails are off: no mailbox set.");
    setInterval(()=>{
      if(running)return;
      running=true;
      sendDue().catch(e=>console.error("Message emails paused",e.name)).finally(()=>{running=false});
    },minute/2).unref();
  }
  return {alert,sendDue,start};
}
