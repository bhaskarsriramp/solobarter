import {randomUUID,timingSafeEqual} from "node:crypto";
import config from "../config.js";
import {isAdmin} from "./discoveryAdmin.js";
import {startRefunds} from "./adRefunds.js";
import {isOwner,ownersOf} from "./ownership.js";
import {CREDIT} from "./pro.js";

import {transaction,gateway,installCheckout,startTopupChecks,promotionDb,paymentMode} from "./adPayments.js";

const base="/api/discovery";
const today=()=>new Date().toISOString().slice(0,10);
const defaults={price:25,paused:false};
const safeDomain=d=>typeof d==="string"&&d.length<=253&&/^[a-z0-9-]+(?:\.[a-z0-9-]+)+$/i.test(d);
const projection={_id:0,at:1,domain:1,cents:1,type:1};

export async function installPromotions(app,{db,digest,wrap,fail,permitted,record,settings=config.ads,client=gateway(settings)}){
  db=promotionDb(db,settings);
  const mode=paymentMode(settings);
  const campaigns=db.collection("adCampaigns"),wallets=db.collection("adAccounts");
  const ledger=db.collection("adLedger"),rules=db.collection("adSettings"),products=db.collection("listings");
  await campaigns.createIndex({active:1,domain:1});
  await ledger.createIndex({email:1,at:-1});
  await ledger.createIndex({domain:1,at:-1});
  const policy=async()=>await rules.findOne({_id:"main"})||defaults;
  const spent=c=>c?.day===today()?c.spent:0;
  /** Pro's monthly credit pays first, then the wallet. Both must cover a whole click. */
  const credited=(price,at="")=>({[at+"credit"]:{$gte:price},[at+"creditUntil"]:{$gt:new Date()}});
  const funds=(price,at="")=>({$or:[credited(price,at),{[at+"balance"]:{$gte:price}}]});
  const connected=async(owner,domain,session)=>await db.collection("founders").findOne(
    {_id:owner,domains:domain,verifiedAt:{$type:"date"}},{projection:{_id:1},session})&&isOwner(db,owner,domain,session);
  async function owned(req,domain){
    if(!safeDomain(domain)||!req.founder?.verifiedAt||!req.founder.domains.includes(domain))return null;
    return products.findOne({domain,scannedAt:{$exists:true}},{projection:{_id:1}});
  }
  if(client){startRefunds(db,client);startTopupChecks(db,client)}
  installCheckout(app,{db,wrap,fail,permitted,settings,client,owned,confirmed:(req,domain)=>isOwner(db,req.founder._id,domain)});
  app.get(base+"/ads",wrap(async(req,res)=>{
    const domain=req.query.domain,p=await owned(req,domain);
    if(!p)return fail(res,"Sign in with an account connected to this product.",403);
    const email=req.founder._id;
    const [c,w,r,history,summary]=await Promise.all([
      campaigns.findOne({_id:p._id,owner:email}),wallets.findOne({_id:email}),policy(),
      ledger.find({email,$or:[{domain},{type:{$in:["topup","refund"]}}]},{projection}).sort({at:-1}).limit(25).toArray(),
      ledger.aggregate([{$match:{email,domain,type:"click"}},{$group:{_id:null,clicks:{$sum:1},cost:{$sum:{$multiply:["$cents",-1]}}}}]).toArray()
    ]);
    res.json({guideSeen:!!req.founder.promoteGuideSeen,mode,price:r.price,enabled:settings.enabled&&!r.paused,checkout:!!client&&settings.enabled,
      balance:w?.balance||0,credit:w?.creditUntil>new Date()?{left:w.credit,total:CREDIT,until:w.creditUntil}:null,active:!!c?.active,blocked:!!c?.blocked,changed:!!c&&c.price!==r.price,
      spent:spent(c),history,clicks:summary[0]?.clicks||0,cost:summary[0]?.cost||0});
  }));
  app.post(base+"/ads/guide-seen",wrap(async(req,res)=>{
    if(!req.founder?.verifiedAt)return fail(res,"Please sign in.",401);
    await db.collection("founders").updateOne({_id:req.founder._id},{$set:{promoteGuideSeen:true}});
    res.json({ok:true});
  }));
  app.post(base+"/ads/campaign",wrap(async(req,res)=>{
    const {domain,active,price}=req.body||{},p=await owned(req,domain);
    if(!p)return fail(res,"Sign in with an account connected to this product.",403);
    const owner=req.founder._id;
    if(!active){
      await campaigns.updateOne({_id:p._id,owner},{$set:{active:false}});
      return res.json({ok:true});
    }
    if(!await isOwner(db,owner,domain))return fail(res,"Only the founder who owns this product can promote it.",403);
    const r=await policy();
    if(active!==true||price!==r.price)return fail(res,"The click price changed. Reload and try again.");
    if(!settings.enabled||r.paused)return fail(res,"Promotions are currently paused.",409);
    if(!await wallets.findOne({_id:owner,...funds(price)}))return fail(res,"Top up your wallet first.");
    if(await campaigns.findOne({_id:p._id,blocked:true}))return fail(res,"Paused by admin.",403);
    // A connected account may start a campaign, never replace another account's campaign.
    try{
      await campaigns.updateOne({_id:p._id,owner,blocked:{$ne:true}},{$set:{domain,active,price,revision:randomUUID()},$unset:{limit:""}},{upsert:true});
    }catch(e){
      if(e.code!==11000)throw e;
      return fail(res,"This listing already has a campaign managed by another account or paused by admin.",409);
    }
    res.json({ok:true});
  }));
  app.get(base+"/admin/promotions",wrap(async(req,res)=>{
    if(!isAdmin(req.founder))return fail(res,"Admin access required.",403);
    const r=await policy();
    const rows=await campaigns.find({removed:{$ne:true}}).sort({domain:1}).toArray();
    res.json({mode,checkout:!!client&&settings.enabled,price:r.price,paused:r.paused,enabled:settings.enabled,
      campaigns:rows.map(c=>({...c,spent:spent(c)})),
      history:await ledger.find({},{projection:{...projection,email:1}}).sort({at:-1}).limit(50).toArray()});
  }));
  app.post(base+"/admin/promotions",wrap(async(req,res)=>{
    if(!isAdmin(req.founder))return fail(res,"Admin access required.",403);
    const {domain,blocked,price,paused}=req.body||{};
    if(safeDomain(domain)&&typeof blocked==="boolean"){
      await campaigns.updateOne({domain,removed:{$ne:true}},{$set:{blocked,active:false}});
    }else if(Number.isInteger(price)&&price>=1&&price<=10000&&typeof paused==="boolean"){
      await rules.updateOne({_id:"main"},{$set:{price,paused,at:new Date()}},{upsert:true});
    }else return fail(res,"Invalid promotion settings.");
    res.json({ok:true});
  }));

  // Only server-selected, relevant rows receive a signed outbound link.
  const viewer=req=>digest("ppc:"+req.founder._id);
  const clickId=(domain,who,day)=>"click:"+digest(JSON.stringify([domain,who,day]));
  async function eligible(req,p){
    const result=new Map();
    if(!settings.enabled||!req.founder.verifiedAt||!p.needs?.length)return result;
    const r=await policy();
    if(r.paused)return result;
    const funded=await campaigns.aggregate([
      {$match:{active:true,blocked:{$ne:true},price:r.price,owner:{$ne:req.founder._id},domain:{$nin:req.founder.domains}}},
      {$lookup:{from:wallets.collectionName,localField:"owner",foreignField:"_id",as:"wallet"}},
      {$unwind:"$wallet"},{$match:funds(r.price,"wallet.")},
      {$lookup:{from:products.collectionName,localField:"_id",foreignField:"_id",as:"listing"}},
      {$match:{"listing.offers":{$in:p.needs}}},{$project:{wallet:0,listing:0}}
    ]).toArray();
    if(!funded.length)return result;
    // A founder pays for one click a day on each product. After that click, the spot goes to another advertiser until tomorrow.
    const day=today(),clickOf=c=>clickId(c.domain,viewer(req),day);
    const [owners,people,clicked]=await Promise.all([
      ownersOf(db,funded.map(c=>({_id:c._id,domain:c.domain}))),
      db.collection("founders").find({_id:{$in:funded.map(c=>c.owner)},verifiedAt:{$type:"date"}},{projection:{domains:1}}).toArray(),
      ledger.find({_id:{$in:funded.map(clickOf)}},{projection:{_id:1}}).toArray()]);
    const holds=new Map(people.map(u=>[u._id,u.domains])),done=new Set(clicked.map(x=>x._id));
    for(const c of funded){
      if(done.has(clickOf(c))||!holds.get(c.owner)?.includes(c.domain)||!owners.get(c.domain).has(c.owner))continue;
      const payload=Buffer.from(JSON.stringify({mode,domain:c.domain,revision:c.revision,price:c.price,
        source:p.domain,expires:Date.now()+86400000,nonce:randomUUID()})).toString("base64url");
      const signature=digest("ad-link:"+payload);
      result.set(c.domain,base+"/go/"+payload+"."+signature+"."+digest("ad-viewer:"+payload+viewer(req)));
    }
    return result;
  }

  async function charge(req,ticket,c){
    const day=today(),email=c.owner,price=ticket.price;
    const id=clickId(c.domain,viewer(req),day);
    if(!await permitted("ppc-account:"+viewer(req)+day,10,86400000)||
       !await permitted("ppc-network:"+req.ip+c.domain+day,2,86400000))return;
    return transaction(db,async session=>{
      const current=await campaigns.findOne({_id:c._id,revision:ticket.revision,active:true,blocked:{$ne:true},price},{session});
      if(!current||current.owner!==email)return;
      if(!await connected(email,c.domain,session))return;
      const settingsRow=await rules.findOne({_id:"main"},{session})||defaults;
      if(settingsRow.paused||settingsRow.price!==price)return;
      const total=(current.day===day?current.spent:0)+price;
      if(await ledger.findOne({_id:id},{session}))return;
      const credit=!!(await wallets.updateOne({_id:email,...credited(price)},{$inc:{credit:-price}},{session})).modifiedCount;
      if(!credit&&!(await wallets.updateOne({_id:email,balance:{$gte:price}},{$inc:{balance:-price}},{session})).modifiedCount)return;
      await campaigns.updateOne({_id:c._id},{$set:{day,spent:total}},{session});
      await ledger.insertOne({_id:id,domain:c.domain,email,type:"click",cents:-price,at:new Date(),...(credit?{credit:true}:{})},{session});
      return true;
    });
  }
  app.get(base+"/go/:token",wrap(async(req,res)=>{
    res.set({"Cache-Control":"private, no-store","Referrer-Policy":"no-referrer"});
    const [payload,sig,binding]=req.params.token.split(".");
    const valid=(a,b)=>/^[a-f0-9]{64}$/.test(a||"")&&timingSafeEqual(Buffer.from(a),Buffer.from(b));
    if(!valid(sig,digest("ad-link:"+payload)))return res.redirect("/");
    const t=JSON.parse(Buffer.from(payload,"base64url").toString());
    if(!safeDomain(t.domain))return res.redirect("/");
    const dest=new URL("https://"+t.domain);
    dest.search=new URLSearchParams({ref:"solosaas",utm_source:"solosaas",utm_medium:"sponsored",ss_click:t.nonce});
    res.redirect(302,dest.href);
    if(req.method!=="GET"||!req.founder?.verifiedAt||!valid(binding,digest("ad-viewer:"+payload+viewer(req)))||
       /prefetch|prerender/i.test([req.get("purpose"),req.get("sec-purpose")].join(" "))||
       /bot|crawler|spider|preview|headless/i.test(req.get("user-agent")||"")||
       req.get("sec-fetch-user")!=="?1"||req.get("sec-fetch-site")!=="same-origin")return;
    try{
      const p=await products.findOne({domain:t.domain},{projection:{offers:1}});
      if(!p)return;
      await record(req,p._id,"visit");
      if(!settings.enabled||t.mode!==mode||t.expires<Date.now()||req.founder.domains.includes(t.domain)||!req.founder.domains.includes(t.source))return;
      const c=await campaigns.findOne({_id:p._id,revision:t.revision,active:true});
      if(!c||c.owner===req.founder._id||!await products.findOne({domain:t.source,needs:{$in:p.offers||[]}}))return;
      await charge(req,t,c);
    }catch(e){console.error("Sponsored visit processing failed",e.name)}
  }));
  return eligible;
}
