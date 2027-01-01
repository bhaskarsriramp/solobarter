import {randomBytes,randomInt} from "node:crypto";
import {FREE_EMAIL_PROVIDERS,tidyEmail} from "./emailAuth.js";
import {isDisposableDomain} from "./disposableEmail.js";

const base="/api/discovery/ownership";
// Anyone can get an address here, so one never proves ownership of the provider's own website.
const shared=new Set([...FREE_EMAIL_PROVIDERS,"zoho.in","zohomail.com","zohomail.in","yahoo.co.in","yahoo.co.uk","yahoo.in","rediffmail.com","hey.com","fastmail.com",
  "pm.me","tuta.com","tutanota.com","tuta.io","yandex.ru","mail.ru","gmx.net","gmx.de","web.de","qq.com","163.com","126.com","naver.com","hotmail.co.uk","outlook.in","duck.com"]);

/** True when a verified address is on the product's own domain. An address on example.com also covers app.example.com, never the other way round. */
export function provesDomain(email,domain){
  const host=String(email||"").split("@")[1];
  return !!host&&host.includes(".")&&!shared.has(host)&&!isDisposableDomain(host)&&(domain===host||domain.endsWith("."+host));
}

/** Confirmed owners of each product: a domain email, a claimed invitation or an admin grant. Being connected to a product is not proof. */
export async function ownersOf(db,products,session){
  const domains=products.map(p=>p.domain);
  const claims=await db.collection("productInvites").find({domain:{$in:domains},usedAt:{$exists:true},deletedAt:{$exists:false},linkedTo:{$exists:true}},{projection:{domain:1,linkedTo:1},session}).toArray();
  const grants=await db.collection("productAnalyticsAccess").find({_id:{$in:products.map(p=>p._id)}},{session}).toArray();
  const people=await db.collection("founders").find({domains:{$in:domains},verifiedAt:{$type:"date"}},{projection:{domains:1,proofs:1},session}).toArray();
  return new Map(products.map(p=>[p.domain,new Set([
    ...claims.filter(c=>c.domain===p.domain).map(c=>c.linkedTo),
    ...grants.filter(g=>String(g._id)===String(p._id)).map(g=>g.email),
    ...people.filter(u=>u.domains.includes(p.domain)&&(provesDomain(u._id,p.domain)||u.proofs?.some(x=>x.domain===p.domain))).map(u=>u._id)])]));
}
export async function isOwner(db,email,domain,session){
  const p=await db.collection("listings").findOne({domain},{projection:{domain:1},session});
  return !!p&&(await ownersOf(db,[p],session)).get(domain).has(email);
}
/** Which of an account's products it has confirmed. */
export async function confirmedDomains(db,u){
  if(!u.domains?.length)return [];
  const products=await db.collection("listings").find({domain:{$in:u.domains}},{projection:{domain:1}}).toArray();
  const owners=await ownersOf(db,products);
  return u.domains.filter(d=>owners.get(d)?.has(u._id));
}

/** Sends a code to an address on the product's domain, then connects the product once the code comes back. */
export function installOwnership(app,{db,digest,wrap,fail,permitted,mail,from,connect,reply}){
  const codes=db.collection("founderCodes"),listings=db.collection("listings");
  app.post(base+"/:action",wrap(async(req,res)=>{
    const me=req.founder,action=req.params.action;
    if(!me?.verifiedAt)return fail(res,"Please log in.",401);
    const {domain}=req.body||{};
    if(typeof domain!=="string"||domain.length>253||!await listings.findOne({domain,scannedAt:{$exists:true}},{projection:{_id:1}}))return fail(res,"Product not found.",404);
    if(me.domains.length&&!me.domains.includes(domain))return fail(res,"Each account can have only one product.",409);
    const id=digest("own:"+me._id+":"+domain);
    if(action==="confirm"){
      if(!await permitted("own-try:"+me._id,30,3600000))return fail(res,"Too many attempts. Try again later.",429);
      const ticket=await codes.findOneAndUpdate({_id:id,expiresAt:{$gt:new Date()},attempts:{$lt:5}},{$inc:{attempts:1}},{returnDocument:"after",includeResultMetadata:false});
      if(!ticket||ticket.proof!==digest(id+":"+ticket.nonce+":"+String(req.body.code)))return fail(res,"Invalid or expired code. Request another after five attempts.");
      if(!(await codes.deleteOne({_id:id,nonce:ticket.nonce})).deletedCount)return fail(res,"Request a new code.");
      const u=await connect(me._id,domain,{domain,email:ticket.email,at:new Date()});
      if(!u)return fail(res,"Each account can have only one product.",409);
      return reply(res,u);
    }
    if(action!=="send")return fail(res,"Unknown action.",404);
    const email=tidyEmail(req.body.email);
    if(!/^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/.test(email))return fail(res,"Enter a valid email address.");
    if(!provesDomain(email,domain))return fail(res,"Use an email address at "+domain+", like you@"+domain+".");
    if(!mail)return fail(res,"Email confirmation is not available right now. Please try again later.",503);
    if(!await permitted("own-send:"+me._id+":"+domain,1,60000)||!await permitted("own-account:"+me._id,5,3600000)||!await permitted("mail:"+req.ip,12,3600000)
      ||!await permitted("mailbox:"+email,5,3600000)||!await permitted("mail-global",100,3600000))return fail(res,"Please wait before requesting another code.",429);
    const nonce=randomBytes(32).toString("hex"),code=String(randomInt(100000,1000000));
    await codes.replaceOne({_id:id},{_id:id,nonce,email,proof:digest(id+":"+nonce+":"+code),attempts:0,expiresAt:new Date(Date.now()+600000)},{upsert:true});
    try{
      await mail.sendMail({from,to:email,subject:"Confirm you own "+domain+" on SoloSaaS",
        text:"Your SoloSaaS ownership code is "+code+". It expires in 10 minutes.\n\nThe SoloSaaS account "+me._id+" asked to connect "+domain+". Only share this code if you want that account to manage the product.\n\nIf you did not expect this, ignore this email and nothing will change."});
    }catch{
      await codes.deleteOne({_id:id,nonce});
      return fail(res,"We couldn't deliver your code. Please try again later.",503);
    }
    res.json({sent:true});
  }));
}
