import {installAdmin,isAdmin} from "./discoveryAdmin.js";
import {installAnalytics} from "./productAnalytics.js";
import {installCommunity} from "./community.js";
import {installNotifications} from "./communityNotify.js";
import {installInsights} from "./founderInsights.js";
import {installPromotions} from "./promotions.js";
import {installOwnership,confirmedDomains,provesDomain} from "./ownership.js";
import {transaction} from "./adPayments.js";
import {randomBytes,randomInt} from "node:crypto";
import nodemailer from "nodemailer";
import config from "../config.js";
import {hashPassword,checkPassword,tidyEmail} from "./emailAuth.js";

const sessionCookie="__Host-solo-session";
const settings={httpOnly:true,secure:true,sameSite:"lax",path:"/"};
const month=30*86400000;
const token=()=>randomBytes(32).toString("hex");
const {user,pass,from,host,port}=config.mail;
const smtp=user && pass && from && /^smtp(pro)?\.zoho\.(com|in|eu|com\.au|jp|ca)$/i.test(host)
  ? nodemailer.createTransport({host,port,secure:port===465,requireTLS:true,auth:{user,pass},connectionTimeout:12000,socketTimeout:20000}) : null;

/** What the browser may know about an account. */
export const accountInfo=async(db,u)=>({email:u._id,domains:u.domains,confirmed:await confirmedDomains(db,u),admin:isAdmin(u)});

export async function installFounders(app,{db,digest,wrap,fail,mail=smtp,scan}){
  const users=db.collection("founders");
  const sessions=db.collection("founderSessions");
  const challenges=db.collection("founderCodes");
  const limits=db.collection("limits");
  const listings=db.collection("listings");
  for(const col of [sessions,challenges,limits]) await col.createIndex({expiresAt:1},{expireAfterSeconds:0});
  const base="/api/discovery";
  const info=u=>accountInfo(db,u);
  const sid=req=>digest("session:"+req.cookies[sessionCookie]);
  async function permitted(key,max,ms){
    const now=Date.now();
    const row=await limits.findOneAndUpdate({_id:digest(key+":"+Math.floor(now/ms))},
      {$inc:{count:1},$setOnInsert:{expiresAt:new Date(now+ms)}},{upsert:true,returnDocument:"after",includeResultMetadata:false});
    return row.count<=max;
  }
  async function signIn(req,res,u){
    const value=token();
    if(req.cookies[sessionCookie])await sessions.deleteOne({_id:sid(req)});
    await sessions.insertOne({_id:digest("session:"+value),email:u._id,expiresAt:new Date(Date.now()+month)});
    await users.updateOne({_id:u._id},{$set:{lastLogin:new Date()}});
    res.cookie(sessionCookie,value,{...settings,maxAge:month});
    res.json(await info(u));
  }
  app.use(base,wrap(async(req,res,next)=>{
    if(req.cookies[sessionCookie]){
      try{
        const session=await sessions.findOne({_id:sid(req),expiresAt:{$gt:new Date()}});
        if(session)req.founder=await users.findOne({_id:session.email},{projection:{domains:1,verifiedAt:1,promoteGuideSeen:1,bookmarks:1,proofs:1}});
      }catch(e){
        if(!req.path.startsWith("/go/"))throw e;
      }
    }
    req.signupEnabled=Boolean(mail);
    next();
  }));
  await installAdmin(app,{db,digest,wrap,fail,mail,scan});
  const noteInterest=await installInsights(app,{db,wrap,fail,permitted});
  const notifications=await installNotifications({db});
  await installCommunity(app,{db,wrap,fail,permitted,notify:notifications.notify});
  notifications.start();
  const record=await installAnalytics(app,{db,digest,wrap,fail,permitted,noteInterest});
  const eligible=await installPromotions(app,{db,digest,wrap,fail,permitted,record});
  app.post(base+"/auth/:action",wrap(async(req,res)=>{
    const mode=req.params.action;
    if(mode==="logout"){
      await sessions.deleteOne({_id:sid(req)});
      res.clearCookie(sessionCookie,settings);
      res.clearCookie("__Host-solo",settings);
      return res.json({ok:true});
    }
    const email=tidyEmail(req.body.email);
    if(!email || !/^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/i.test(email))return fail(res,"Enter a valid email address.");
    if(!await permitted("auth:"+req.ip,50,900000))return fail(res,"Too many attempts. Try again later.",429);
    const id=digest("challenge:"+req.owner+":"+email);
    if(mode==="verify"){
      const match={_id:id,expiresAt:{$gt:new Date()},attempts:{$lt:5}};
      const ticket=await challenges.findOneAndUpdate(match,{$inc:{attempts:1}},{returnDocument:"after",includeResultMetadata:false});
      if(!ticket || ticket.proof!==digest(id+":"+ticket.nonce+":"+String(req.body.code)))return fail(res,"Invalid or expired code. Request another after five attempts.");
      const consumed=await challenges.deleteOne({_id:id,nonce:ticket.nonce,expiresAt:{$gt:new Date()}});
      if(!consumed.deletedCount)return fail(res,"Request a new code.");
      const account={_id:email,domains:[],password:ticket.password,verifiedAt:new Date()};
      await users.insertOne(account);
      return signIn(req,res,account);
    }
    const password=req.body.password;
    if(typeof password!=="string" || password.length<10 || password.length>128)return fail(res,"Use 10 to 128 characters for your password.");
    if(mode==="login"){
      if(!await permitted("login:"+email,12,900000))return fail(res,"Too many attempts. Try again later.",429);
      const u=await users.findOne({_id:email});
      if(!u || !await checkPassword(password,u.password))return fail(res,"Incorrect email or password.",401);
      return signIn(req,res,u);
    }
    if(mode!=="signup")return fail(res,"Unknown action.");
    if(!mail)return fail(res,"Email verification is not available yet. Your listing is saved.",503);
    if(!await permitted("mail:"+req.ip,12,3600000) || !await permitted("mailbox:"+email,5,3600000)
      || !await permitted("send:"+email,1,60000) || !await permitted("mail-global",100,3600000))
      return fail(res,"Please wait before requesting another code.",429);
    if(await users.findOne({_id:email}))return fail(res,"An account already exists. Log in instead.");
    const nonce=token(),code=String(randomInt(100000,1000000));
    await challenges.replaceOne({_id:id},{_id:id,nonce,proof:digest(id+":"+nonce+":"+code),attempts:0,
      password:await hashPassword(password),expiresAt:new Date(Date.now()+600000)},{upsert:true});
    try{
      await mail.sendMail({from,to:email,subject:"Verify your SoloSaaS email",
        text:"Your SoloSaaS verification code is "+code+". It expires in 10 minutes. If you did not request this, ignore this email."});
    }catch{
      await challenges.deleteOne({_id:id,nonce});
      return fail(res,"We couldn't deliver your code. Please try again later.",503);
    }
    res.json({sent:true});
  }));
  /** Connects a product. Callers must have confirmed ownership first. Returns null when the account already has another product. */
  const connect=(email,domain,proof)=>transaction(db,async session=>{
    const user=await users.findOneAndUpdate({_id:email,$or:[{domains:domain},{"domains.0":{$exists:false}}]},
      {$addToSet:{domains:domain}},{session,returnDocument:"after",includeResultMetadata:false});
    if(!user)return null;
    if(proof){
      user.proofs=[...(user.proofs||[]).filter(x=>x.domain!==domain),proof];
      await users.updateOne({_id:email},{$set:{proofs:user.proofs}},{session});
    }
    await listings.updateOne({domain},{$set:{submittedAt:new Date()}},{session});
    return user;
  });
  installOwnership(app,{db,digest,wrap,fail,permitted,mail,from,connect,reply:async(res,u)=>res.json(await info(u))});
  // Only a founder who owns the domain can add it. A login email on that domain is already proof.
  app.post(base+"/submit",wrap(async(req,res)=>{
    if(!req.founder)return fail(res,"Please log in.",401);
    const domain=String(req.body.domain);
    if(req.founder.domains.includes(domain))return res.json(await info(req.founder));
    if(!await listings.findOne({domain,scannedAt:{$exists:true}},{projection:{_id:1}}))return fail(res,"Product not found.",404);
    if(req.founder.domains.length)return fail(res,"Each account can have only one product.",409);
    if(!provesDomain(req.founder._id,domain))return res.status(403).json({error:"Confirm you own this product first.",prove:true});
    const u=await connect(req.founder._id,domain);
    if(!u)return fail(res,"Each account can have only one product.",409);
    res.json(await info(u));
  }));
  app.post(base+"/bookmark",wrap(async(req,res)=>{
    if(!req.founder)return fail(res,"Please log in.",401);
    const {domain,saved}=req.body||{};
    if(typeof domain!=="string"||!domain||domain.length>253||typeof saved!=="boolean")
      return fail(res,"Invalid bookmark.");
    const product=saved&&await listings.findOne({domain,scannedAt:{$exists:true}},{projection:{_id:1}});
    if(saved&&(req.founder.domains.includes(domain)||!product))
      return fail(res,"Product unavailable.",404);
    await users.updateOne({_id:req.founder._id},{[saved?"$addToSet":"$pull"]:{bookmarks:domain}});
    if(saved)await record(req,product._id,"save").catch(e=>console.error("Bookmark analytics failed",e.name));
    res.json({saved});
  }));
  app.get(base+"/feed",wrap(async(req,res)=>{
    if(!req.founder)return fail(res,"Please log in.",401);
    const domain=String(req.query.domain);
    if(!req.founder.domains.includes(domain))return fail(res,"Submit this product first.",403);
    const p=await listings.findOne({domain});
    if(!p)return fail(res,"Listing unavailable.",404);
    const offset=Number(req.query.offset??0);
    if(!Number.isSafeInteger(offset)||offset<0)return fail(res,"Invalid feed offset.",400);
    const user=await users.findOne({_id:req.founder._id},{projection:{bookmarks:1}});
    const sponsors=(req.query.tab??"useful")==="useful"
      ?await eligible(req,p).catch(e=>{console.error("Promotion lookup failed",e.name);return new Map()})
      :new Map();
    res.json(await discoveryFeed(listings,p,req.founder.domains,req.query.tab,offset,user?.bookmarks,sponsors));
  }));
}

export async function discoveryFeed(listings,p,domains,tab="useful",offset=0,bookmarks=[],sponsors=new Map()){
  const demand=tab==="demand",size=24;
  const count=field=>({$sum:{$cond:[{$gt:[{$size:field},0]},1,0]}});
  const [page]=await listings.aggregate([
    {$match:{domain:{$nin:domains,...(tab==="saved"?{$in:bookmarks}:{})},scannedAt:{$exists:true}}},
    {$project:{_id:0,domain:1,name:1,logoUrl:1,description:1,category:1,updatedAt:1,tagline:1,
      tags:{$slice:[{$ifNull:["$offers",[]]},3]},
      useful:{$setIntersection:[{$ifNull:["$offers",[]]},{$literal:p.needs||[]}]},
      demand:{$setIntersection:[{$ifNull:["$needs",[]]},{$literal:p.offers||[]}]}}},
    {$facet:{
      counts:[{$group:{_id:null,useful:count("$useful"),demand:count("$demand"),total:{$sum:1}}}],
      rows:[
        {$addFields:{score:{$size:demand?"$demand":"$useful"},reverse:{$size:demand?"$useful":"$demand"}}},
        {$addFields:{sponsored:{$and:[{$gt:["$score",0]},{$in:["$domain",{$literal:tab==="useful"?[...sponsors.keys()]:[]}]}]}}},
        {$sort:{sponsored:-1,score:-1,reverse:-1,updatedAt:-1,domain:1}},{$skip:offset},{$limit:size}
      ]
    }}
  ]).toArray();
  const {useful=0,demand:buyers=0,total=0}=page.counts[0]||{};
  const next=offset+page.rows.length;
  const saved=new Set(bookmarks);
  return {rows:page.rows.map(r=>({...r,saved:saved.has(r.domain),go:r.sponsored?sponsors.get(r.domain):undefined})),counts:{useful,demand:buyers},total,nextOffset:next<total?next:null};
}
