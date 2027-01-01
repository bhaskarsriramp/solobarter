import {randomBytes,randomUUID} from "node:crypto";
import nodemailer from "nodemailer";
import config from "../config.js";
import {communityEmail} from "./communityMail.js";

const route="/api/discovery/email-preferences";
const minute=60000;
const {user,pass,from}=config.communityMail,{host,port}=config.mail;
/** Stays off until COMMUNITY_MAIL_USER and COMMUNITY_MAIL_PASS are set. Never falls back to another mailbox. */
export const communityMailer=user&&pass&&/^smtp(pro)?\.zoho\.(com|in|eu|com\.au|jp|ca)$/i.test(host)
  ?nodemailer.createTransport({host,port,secure:port===465,requireTLS:true,auth:{user,pass},connectionTimeout:12000,socketTimeout:20000}):null;

export async function installNotifications({db,mail=communityMailer,sender=from}){
  const outbox=db.collection("communityEmails"),users=db.collection("founders"),listings=db.collection("listings");
  const posts={review:db.collection("productReviews"),comment:db.collection("productComments")};
  await outbox.createIndex({state:1,due:1});
  await outbox.createIndex({at:1},{expireAfterSeconds:30*86400});

  /** Only confirmed owners are told. Waits five minutes, so quick deletions are never emailed, and at most one email an hour per product. */
  async function notify({kind,id,product,author,owners=[]}){
    if(!mail||!owners.length)return;
    const people=await users.find({_id:{$in:owners},verifiedAt:{$type:"date"},communityEmails:{$ne:false}},{projection:{_id:1}}).limit(3).toArray();
    const now=Date.now();
    for(const {_id:to} of people){
      if(to===author)continue;
      const last=await outbox.findOne({to,listing:product._id,state:"sent"},{sort:{sentAt:-1}});
      await outbox.insertOne({_id:randomUUID(),to,listing:product._id,kind,post:id,state:"pending",attempts:0,at:new Date(now),
        due:new Date(Math.max(now+5*minute,last?+last.sentAt+60*minute:0))});
    }
  }
  async function deliver(to,listing,now){
    const batch=randomUUID(),mine={batch};
    await outbox.updateMany({to,listing,state:"pending"},{$set:{state:"sending",batch}});
    const jobs=await outbox.find(mine).sort({at:1}).toArray();
    if(!jobs.length)return;
    const [person,product]=await Promise.all([users.findOne({_id:to}),listings.findOne({_id:listing},{projection:{domain:1,name:1}})]);
    const found=[];
    if(person&&product&&person.communityEmails!==false)for(const j of jobs){
      const p=await posts[j.kind].findOne({_id:j.post,hidden:{$ne:true},removed:{$ne:true}});
      if(!p)continue;
      const author=await users.findOne({_id:p.email},{projection:{displayName:1,domains:1}});
      const own=author?.domains?.[0]&&await listings.findOne({domain:author.domains[0]},{projection:{name:1,domain:1}});
      found.push({kind:j.kind,body:p.body,rating:p.rating,good:p.good,better:p.better,name:author?.displayName||"A founder",product:own?.name||own?.domain});
    }
    if(!found.length)return outbox.updateMany(mine,{$set:{state:"skipped"}});
    let token=person.emailToken;
    if(!token){
      token=randomBytes(24).toString("hex");
      await users.updateOne({_id:to},{$set:{emailToken:token}});
    }
    const unsubscribe=config.appUrl+route+"?t="+token;
    try{
      await mail.sendMail({from:sender,to,...communityEmail({product:product.name,domain:product.domain,posts:found,unsubscribe}),
        headers:{"List-Unsubscribe":"<"+unsubscribe+">","List-Unsubscribe-Post":"List-Unsubscribe=One-Click"}});
      await outbox.updateMany(mine,{$set:{state:"sent",sentAt:new Date(now)}});
    }catch(e){
      console.error("Community email failed",e.code||e.name);
      const final=jobs.some(j=>j.attempts>=2);
      await outbox.updateMany(mine,{$set:{state:final?"failed":"pending",due:new Date(now+15*minute)},$inc:{attempts:1}});
    }
  }
  async function sendDue(now=Date.now()){
    if(!mail)return;
    const due=await outbox.aggregate([{$match:{state:"pending",due:{$lte:new Date(now)}}},{$group:{_id:{to:"$to",listing:"$listing"}}},{$limit:50}]).toArray();
    for(const {_id:{to,listing}} of due)await deliver(to,listing,now);
  }
  let running=false;
  function start(){
    if(!mail){console.log("Comment and review emails are off: no mailbox set.");return}
    setInterval(()=>{
      if(running)return;
      running=true;
      sendDue().catch(e=>console.error("Community emails paused",e.name)).finally(()=>{running=false});
    },minute).unref();
  }
  return {notify,sendDue,start};
}

const page=(title,body)=>`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${title} | SoloSaaS</title>
<style>body{margin:0;background:#f6f7fb;color:#14213b;font:16px/1.55 -apple-system,"Segoe UI",Roboto,sans-serif}main{max-width:440px;margin:12vh auto 0;background:#fff;border:1px solid #e4e7ef;border-radius:18px;padding:32px}@media(max-width:480px){main{margin:24px 16px}}h1{font-size:24px;line-height:1.25;letter-spacing:-.02em;margin:0 0 8px}p{margin:0 0 22px;color:#454f63}button{background:#343aff;color:#fff;border:0;border-radius:10px;font:600 16px/1 inherit;font-family:inherit;padding:15px 22px;cursor:pointer}a{color:#343aff}</style></head><body><main><h1>${title}</h1>${body}</main></body></html>`;
/** Registered before the same-origin check, because mail apps send the one-click unsubscribe themselves. */
export function installPreferences(app,{users,talks,wrap}){
  const send=(res,title,body,status=200)=>res.status(status).set({"Cache-Control":"no-store","Referrer-Policy":"no-referrer",
    "Content-Security-Policy":"default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; frame-ancestors 'none'"}).type("html").send(page(title,body));
  const form=(q,on,label)=>`<form method="post" action="${route}?t=${q.t}${q.k?"&amp;k="+q.k:""}${on?"&amp;on=1":""}"><button>${label}</button></form>`;
  const gone=res=>send(res,"This link no longer works",'<p>Open the link from your most recent email.</p><a href="/">Go to SoloSaaS</a>',404);
  /** No `k` is for comments and reviews, `messages` is for every conversation, `daily` is for the daily email, and an id is for one conversation. */
  async function target(req){
    const {t,k}=req.query;
    if(!/^[a-f0-9]{48}$/.test(t||""))return null;
    const u=await users().findOne({emailToken:t},{projection:{communityEmails:1,messageEmails:1,dailyEmails:1}});
    if(!u)return null;
    if(k==="daily")return {off:u.dailyEmails===false,about:"new products that may need yours, and new requests",ask:"Stop the daily email?",stop:"Stop the daily email",done:"You’re unsubscribed",
      lose:"You won’t hear about new products that may need yours, or new requests. You can still see both on SoloSaaS.",
      set:on=>users().updateOne({_id:u._id},{$set:{dailyEmails:on}})};
    if(k===undefined||k==="messages"){
      const field=k?"messageEmails":"communityEmails",about=k?"messages and requests":"comments and reviews";
      return {off:u[field]===false,about,ask:"Stop these emails?",stop:"Stop these emails",done:"You’re unsubscribed",
        lose:k?"You won’t hear when a founder writes to you. You can still read everything in Messages.":"You won’t hear when founders comment on or review your product. You can still read everything on SoloSaaS.",
        set:on=>users().updateOne({_id:u._id},{$set:{[field]:on}})};
    }
    const talk=/^[a-f0-9-]{36}$/.test(k)&&await talks().findOne({_id:k,"sides.email":u._id},{projection:{sides:1}});
    if(!talk)return null;
    const side=talk.sides.findIndex(s=>s.email===u._id);
    return {off:!!talk.sides[side].muted,about:"this conversation",ask:"Mute this conversation?",stop:"Mute conversation",done:"Conversation muted",
      lose:"You won’t get emails about it. You can still read it in Messages.",set:on=>talks().updateOne({_id:talk._id},{$set:{["sides."+side+".muted"]:!on}})};
  }
  // Link scanners open links, so opening the page changes nothing.
  app.get(route,wrap(async(req,res)=>{
    const x=await target(req);
    if(!x)return gone(res);
    if(x.off)return send(res,"These emails are off","<p>You won’t get emails about "+x.about+".</p>"+form(req.query,true,"Turn them back on"));
    send(res,x.ask,"<p>"+x.lose+"</p>"+form(req.query,false,x.stop));
  }));
  app.post(route,wrap(async(req,res)=>{
    const x=await target(req),on=req.query.on==="1";
    if(!x)return gone(res);
    await x.set(on);
    if(on)return send(res,"Emails are back on","<p>We’ll email you about "+x.about+'.</p><a href="/">Go to SoloSaaS</a>');
    send(res,x.done,"<p>You won’t get emails about "+x.about+".</p>"+form(req.query,true,"Turn them back on"));
  }));
}
