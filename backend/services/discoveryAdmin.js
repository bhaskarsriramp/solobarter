import {randomUUID} from "node:crypto";
import {tidyEmail} from "./emailAuth.js";
import {isAllowedUrl} from "./netGuard.js";
import config from "../config.js";
import {manageProducts} from "./productManagement.js";
import {forgetProfile} from "./cache.js";
import {OutreachMailbox} from "../models/Outreach.js";
import {addOptout,addressRefused,deliver,capFor,sentLast24h} from "./outreach.js";

export const isAdmin=u=>u?._id==="techiebhaskar7@gmail.com" && Boolean(u.verifiedAt);
const base="/api/discovery";
const root=base+"/admin";
const day=86400000;
const address=value=>{
  const email=tidyEmail(value);
  return /^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/i.test(email)?email:null;
};
const domainOf=value=>{
  const raw=String(value||"").trim();
  const url=/^https?:\/\//i.test(raw)?raw:"https://"+raw;
  return isAllowedUrl(url)?new URL(url).hostname.replace(/^www\./,""):null;
};
const status=i=>i.deletedAt?"Deleted":i.usedAt?"Linked":i.revokedAt?"Revoked":i.expiresAt<=new Date()?"Expired":i.opens?"Opened":"Unused";
const clean=s=>String(s||"").replace(/[\r\n]+/g," ").trim();

export async function installAdmin(app,{db,digest,wrap,fail,mail,scan}){
  const listings=db.collection("listings"),users=db.collection("founders");
  const invites=db.collection("productInvites"),drafts=db.collection("founderOutreach");
  await invites.createIndex({digest:1},{unique:true});
  await invites.createIndex({domain:1,createdAt:-1});
  const token=i=>digest("seed-link:"+i._id);
  const link=i=>"https://solosaas.co/#claim="+token(i);
  function view(i){
    const {digest:_,...record}=i;
    return {...record,status:status(i),url:link(i)};
  }
  function invitation(domain,email,admin){
    const i={_id:randomUUID(),domain,email,admin,createdAt:new Date(),expiresAt:new Date(Date.now()+30*day),opens:0};
    return {...i,digest:digest(token(i))};
  }
  async function transaction(work){
    const session=db.getClient().startSession();
    try{return await session.withTransaction(()=>work(session))}
    finally{await session.endSession()}
  }
  app.use(root,(req,res,next)=>isAdmin(req.founder)?next():fail(res,"Admin access required.",403));
  manageProducts(app,{db,wrap,fail,transaction,root});
  app.get(root,wrap(async(req,res)=>{
    const [products,founders,links,messages]=await Promise.all([
      listings.find({},{projection:{domain:1,name:1,logoUrl:1,description:1,category:1,createdAt:1,scannedAt:1,source:1,needs:1,offers:1,seededAt:1,seededBy:1,pricingModel:1}}).sort({createdAt:-1}).toArray(),
      users.find({},{projection:{domains:1,verifiedAt:1,lastLogin:1}}).sort({verifiedAt:-1}).toArray(),
      invites.find({}).sort({createdAt:-1}).toArray(),
      drafts.find({}).sort({createdAt:-1}).toArray()
    ]);
    const senders=await db.collection(OutreachMailbox.collection.name).find({active:true},{projection:{email:1}}).toArray();
    res.json({products,founders,links:links.map(view),messages,senders,sender:mail?config.mail.user:null});
  }));
  let running=0;
  async function profile(domain){
    const known=await listings.findOne({domain,scannedAt:{$exists:true}});
    if(known)return known;
    if(running>=3)return null;
    running++;
    try{
      const {categories,...p}=await scan(domain);
      return p;
    }catch{return null}finally{running--}
  }
  app.post(root+"/seed",wrap(async(req,res)=>{
    const domain=domainOf(req.body.url),email=address(req.body.email);
    if(!domain||!email)return fail(res,"Enter the website and founder’s email.");
    if(req.body.permission!==true)return fail(res,"Confirm founder permission first.");
    const product=await profile(domain);
    if(!product)return fail(res,"Unable to read the site. Please try again.",422);
    const i=invitation(domain,email,req.founder._id);
    const saved=await transaction(async session=>{
      if(await users.findOne({domains:domain},{session}))return false;
      const existing=await listings.findOne({domain},{session});
      if(existing?.seededAt||existing?.submittedAt)return false;
      const meta={seededBy:i.admin,seededAt:i.createdAt,updatedAt:i.createdAt};
      if(existing)await listings.updateOne({domain},{$set:{...(existing.scannedAt?{}:product),...meta}},{session});
      else await listings.insertOne({...product,...meta,createdAt:i.createdAt},{session});
      await invites.insertOne(i,{session});
      return true;
    });
    if(!saved)return fail(res,"Already submitted. Check Products or Founder links.",409);
    await forgetProfile(domain);
    res.json(view(i));
  }));
  app.post(root+"/link",wrap(async(req,res)=>{
    const action=req.body.action;
    if(!["revoke","replace"].includes(action))return fail(res,"Unknown action.");
    const result=await transaction(async session=>{
      const current=await invites.findOne({_id:String(req.body.id)},{session});
      if(!current||current.usedAt||current.replacedBy||current.deletedAt)return null;
      const email=address(req.body.email||current.email);
      if(!email)return null;
      const next=action==="replace"?invitation(current.domain,email,req.founder._id):null;
      const changes={revokedAt:current.revokedAt||new Date()};
      if(next)changes.replacedBy=next._id;
      await invites.updateOne({_id:current._id},{$set:changes},{session});
      if(next)await invites.insertOne(next,{session});
      return next||{...current,...changes};
    });
    if(!result)return fail(res,"Invalid email or link already used or replaced.",409);
    res.json(view(result));
  }));
  app.post(base+"/invitation",wrap(async(req,res)=>{
    const {action,code}=req.body;
    if(!/^[a-f0-9]{64}$/.test(String(code)))return fail(res,"Invalid invitation.");
    const filter={digest:digest(String(code)),revokedAt:{$exists:false},usedAt:{$exists:false},expiresAt:{$gt:new Date()}};
    if(action==="open"){
      const i=await invites.findOneAndUpdate(filter,{$inc:{opens:1},$set:{lastOpenedAt:new Date()}},{returnDocument:"after",includeResultMetadata:false});
      if(!i)return fail(res,"This link has expired, was revoked or was already used.",410);
      const p=await listings.findOne({domain:i.domain});
      return res.json({name:p.name,domain:i.domain,expiresAt:i.expiresAt});
    }
    if(action!=="claim"||!req.founder?.verifiedAt)return fail(res,"Sign in with your verified email.",401);
    const result=await transaction(async session=>{
      const i=await invites.findOne({...filter,email:req.founder._id},{session});
      if(!i)return null;
      const u=await users.updateOne({_id:i.email,verifiedAt:{$exists:true},$or:[{domains:i.domain},{"domains.0":{$exists:false}}]},{$addToSet:{domains:i.domain}},{session});
      if(!u.matchedCount)return false;
      await invites.updateOne({_id:i._id},{$set:{usedAt:new Date(),linkedTo:i.email}},{session});
      return i.domain;
    });
    if(result===false)return fail(res,"Each account can have only one product. This invitation is still unused.",409);
    if(!result)return fail(res,"Use the verified email that received this invitation. The link must still be active.",403);
    res.json({domain:result});
  }));

  app.post(root+"/draft",wrap(async(req,res)=>{
    const domain=domainOf(req.body.url),email=address(req.body.email);
    if(!domain||!email)return fail(res,"Enter a valid website and recipient.");
    const p=await profile(domain);
    if(!p)return fail(res,"Could not read this website. Try again later.",422);
    const i=await invites.findOne({domain,email,usedAt:{$exists:false},revokedAt:{$exists:false},expiresAt:{$gt:new Date()}});
    const name=clean(p.name)||domain;
    const offer=clean(p.offers?.[0]||p.category);
    const need=(p.needs||[]).slice(0,2).join(" and ");
    const body=["Hi there,", "I came across "+name+(offer?" while looking at tools for "+offer.toLowerCase():"")+". "+(p.features?.[0]?"What caught my eye was this feature: "+clean(p.features[0])+".":""),
      "I’m building SoloSaaS to help founders find tools for their own startup and get discovered by other founders who need what they build."+(need?" For "+name+", we could start by matching you with tools for "+need.toLowerCase()+".":""),
      i?"I’ve added "+name+" to SoloSaaS. Use the private link below with this email address to connect the product to your account. It expires on "+i.expiresAt.toISOString().slice(0,10)+" (UTC).\n\n{{claim_link}}":"Would you be open to listing "+name+" on SoloSaaS? You can take a look at https://solosaas.co/ or reply with any questions.",
      "Thanks,\nBhaskar\nSoloSaaS"].join("\n\n");
    const draft={_id:randomUUID(),domain,email,subject:(name+" on SoloSaaS").slice(0,160),body,inviteId:i?._id||null,createdAt:new Date(),admin:req.founder._id,state:"Draft"};
    await drafts.insertOne(draft);
    res.json(draft);
  }));
  app.post(root+"/send",wrap(async(req,res)=>{
    const mailbox=req.body.mailbox?await OutreachMailbox.findOne({_id:String(req.body.mailbox),active:true}).lean():null;
    if(req.body.mailbox&&!mailbox)return fail(res,"Mailbox unavailable.",409);
    if(!mailbox&&!mail)return fail(res,"Email sender is not configured.",503);
    const d=await drafts.findOne({_id:String(req.body.id),state:"Draft"});
    if(!d)return fail(res,"This draft is no longer available.",409);
    if(await db.collection("outreachoptouts").findOne({$or:[{email:d.email},{domain:d.email.split("@")[1],email:""}]}))return fail(res,"This address bounced before or is on your Never email list.",409);
    if(mailbox && await sentLast24h(mailbox._id)>=capFor(mailbox))return fail(res,"Mailbox daily limit reached.",409);
    const subject=clean(req.body.subject),body=String(req.body.body||"").trim();
    if(!subject||subject.length>160||!body||body.length>3000||req.body.confirm!==d.email)return fail(res,"Check the message and confirm the recipient.");
    if(/#claim=/i.test(body+subject))return fail(res,"Use the private link placeholder instead of pasting a link.");
    let text=body;
    if(d.inviteId){
      const i=await invites.findOne({_id:d.inviteId,email:d.email});
      if(!i||!["Unused","Opened"].includes(status(i))||!body.includes("{{claim_link}}"))return fail(res,"An active invitation and its link placeholder are required.",409);
      text=body.replaceAll("{{claim_link}}",link(i));
    }else if(body.includes("{{claim_link}}"))return fail(res,"Create an invitation first.");
    const lock=await drafts.updateOne({_id:d._id,state:"Draft"},{$set:{state:"Sending",subject,body,attemptedAt:new Date()}});
    if(!lock.modifiedCount)return fail(res,"Message already processed.",409);
    let sent;
    try{sent=mailbox?{messageId:await deliver(mailbox,{subject,text,to:d.email})}:await mail.sendMail({from:config.mail.from,to:d.email,subject,text})}
    catch(e){
      await drafts.updateOne({_id:d._id},{$set:{state:"Failed",error:String(e.code||"SMTP error")}});
      if(addressRefused(e)){
        await addOptout(d.email,"bounced");
        return fail(res,"This address doesn't accept email. It won't be emailed again.",409);
      }
      return fail(res,"SMTP did not confirm sending. Check the mailbox before retrying.",502);
    }
    await drafts.updateOne({_id:d._id},{$set:{state:"Sent",sentAt:new Date(),messageId:sent.messageId,fromEmail:mailbox?.email||config.mail.user,mailbox:mailbox?._id}});
    res.json({ok:true});
  }));
}
