import geoip from "geoip-lite";
import mongoose from "mongoose";
import {enqueue,startQueue} from "./cache.js";
import {isAdmin} from "./discoveryAdmin.js";
import {isOwner} from "./ownership.js";

const base="/api/discovery";
/** Every one of these counts, also when the same person comes back. */
const statsFields=["impression","view","visit"];
const zero=()=>({impression:0,view:0,visit:0});

export function locationFor(ip){
  try{
    const place=geoip.lookup(ip.replace(/^::ffff:/,""));
    if(place?.country)return {country:place.country,city:place.city||""};
  }catch{}
  return {country:"",city:""};
}

/** The timezone of an address, or "" when it is unknown. */
export function timezoneFor(ip){
  try{return geoip.lookup(ip.replace(/^::ffff:/,""))?.timezone||""}catch{return ""}
}

export function summarize(rows){
  const totals=zero(),countries=new Map();
  for(const {_id:{country},...counts} of rows){
    if(!countries.has(country))countries.set(country,{country,...zero()});
    for(const field of statsFields){
      totals[field]+=counts[field]||0;
      countries.get(country)[field]+=counts[field]||0;
    }
  }
  const rank=(a,b)=>b.view-a.view||b.visit-a.visit;
  return {totals,countries:[...countries.values()].sort(rank)};
}

const hour=3600000,day=24*hour;
const ranges=new Map([["today",1],["7d",7],["30d",30],["all",0]]);
export async function activityReport(activity,listing,range,now=new Date()){
  const days=ranges.get(range);
  const step=days===1?hour:day;
  const midnight=Math.floor(+now/day)*day;
  const start=days?midnight-(days-1)*day:0;
  // Older documents have a time but no count, which means one.
  const counts=Object.fromEntries(statsFields.map(f=>[f,{$sum:{$cond:[{$eq:["$event.kind",f]},"$event.count",0]}}]));
  const [result]=await activity.aggregate([
    {$match:{listing,...(days?{$or:[{bucket:{$gte:start}},{bucket:{$exists:false}}]}:{})}},
    {$project:{country:1,event:statsFields.map(kind=>({kind,at:"$"+kind,count:{$ifNull:["$"+kind+"Count",1]}}))}},
    {$unwind:"$event"},
    {$match:{"event.at":{$gte:new Date(start),$lte:now}}},
    {$facet:{
      timeline:[{$group:{_id:{$dateTrunc:{date:"$event.at",unit:step===hour?"hour":"day"}},...counts}},{$sort:{_id:1}}],
      locations:[{$group:{_id:{country:"$country"},...counts}}]
    }}
  ]).toArray();
  const points=new Map(result.timeline.map(({_id,...values})=>[+_id,values]));
  const series=[];
  for(let t=start||+result.timeline[0]?._id||midnight;t<=+now;t+=step){
    series.push({time:new Date(t).toISOString(),...(points.get(t)||zero())});
  }
  return {...summarize(result.locations),series};
}

export async function productOwner(db,p,domain,session){
  const claim=await db.collection("productInvites").findOne({domain,usedAt:{$exists:true},deletedAt:{$exists:false},linkedTo:{$exists:true}},{projection:{linkedTo:1},session});
  const grant=claim?null:await db.collection("productAnalyticsAccess").findOne({_id:p._id},{session});
  return {owner:claim?.linkedTo||grant?.email,claimed:!!claim};
}

/** One hourly document per visitor and listing, with the country and city it came from. */
function activityUpdate(e){
  const update={$setOnInsert:{listing:new mongoose.Types.ObjectId(String(e.listing)),actor:e.actor,bucket:e.bucket,country:e.country,city:e.city},$min:{[e.action]:new Date(e.at)}};
  if(statsFields.includes(e.action))update.$inc={[e.action+"Count"]:1};
  return update;
}
export async function storeActivity(activity,e){
  const update=activityUpdate(e);
  try{await activity.updateOne({_id:e.key},update,{upsert:true})}
  catch(error){
    if(error.code!==11000)throw error;
    await activity.updateOne({_id:e.key},update);
  }
}
/** Store queued events in order and report how many were saved, so a retry never counts them twice. */
export async function storeBatch(activity,events){
  try{
    await activity.bulkWrite(events.map(e=>({updateOne:{filter:{_id:e.key},update:activityUpdate(e),upsert:true}})),{ordered:true});
    return events.length;
  }catch(error){
    const failed=[error.writeErrors??[]].flat()[0]?.index;
    if(!failed&&error.code!==11000)throw error;
    return failed||0;
  }
}

const visitorId=(digest,listing,actor)=>digest("analytics:"+listing+":"+actor);
/** How often each listing was on screen in the last 30 days: to this founder, and to everyone. */
export async function timesShown(activity,digest,ids,email,now=Date.now()){
  if(!ids.length)return new Map();
  const me=ids.map(id=>visitorId(digest,id,"account:"+email));
  const shown={$cond:[{$gt:["$impression",0]},{$ifNull:["$impressionCount",1]},0]};
  const rows=await activity.aggregate([
    {$match:{listing:{$in:ids},bucket:{$gte:now-30*day}}},
    {$group:{_id:"$listing",total:{$sum:shown},mine:{$sum:{$cond:[{$in:["$actor",me]},shown,0]}}}}
  ]).toArray();
  return new Map(rows.map(r=>[String(r._id),r]));
}

export async function installAnalytics(app,{db,wrap,fail,digest,permitted,noteInterest}){
  const listings=db.collection("listings"),users=db.collection("founders");
  const activity=db.collection("productActivity"),access=db.collection("productAnalyticsAccess");
  await activity.createIndex({listing:1,bucket:1});
  startQueue(events=>storeBatch(activity,events));
  app.post(base+"/landing-event",wrap(async(req,res)=>{
    const event=req.body?.event;
    if(!["scan_click","scan_complete","list_click","scan_cta"].includes(event))return fail(res,"Invalid event.");
    if(!await permitted("landing:"+req.ip,60,60000))return fail(res,"Too many events.",429);
    await db.collection("landingEvents").updateOne({_id:new Date().toISOString().slice(0,10)},{$inc:{[event]:1}},{upsert:true});
    res.json({ok:true});
  }));
  const listing=domain=>listings.findOne({domain,scannedAt:{$exists:true}},{projection:{_id:1}});
  async function record(req,id,action){
    const actor=req.founder?"account:"+req.founder._id:"browser:"+req.owner;
    const visitor=visitorId(digest,id,actor);
    const at=Date.now(),bucket=Math.floor(at/hour)*hour;
    // Separate counter documents from legacy timestamps in the rollout hour.
    const event={key:visitor+":"+bucket+":v2",listing:id,actor:visitor,bucket,at,action,...locationFor(req.ip)};
    if(!await enqueue(event))await storeActivity(activity,event);
    if(req.founder&&noteInterest)await noteInterest(req.founder,id,action).catch(e=>console.error("Interest tracking failed",e.name));
  }
  app.post(base+"/activity",wrap(async(req,res)=>{
    const {domain,action}=req.body||{};
    if(typeof domain!=="string"||domain.length>253||!["impression","view","visit"].includes(action))return fail(res,"Invalid activity.");
    if(!await permitted("activity:"+req.ip,300,60000))return fail(res,"Too many events.",429);
    const p=await listing(domain);
    if(!p)return fail(res,"Listing unavailable.",404);
    await record(req,p._id,action);
    res.json({ok:true});
  }));

  // Being connected to a product is not enough. Statistics are for confirmed owners.
  app.get(base+"/analytics",wrap(async(req,res)=>{
    const domain=String(req.query.domain),u=req.founder;
    if(!u?.verifiedAt)return fail(res,"Please sign in.",401);
    const admin=isAdmin(u);
    if(!admin&&!u.domains.includes(domain))return fail(res,"Founder access required.",403);
    const p=await listing(domain);
    if(!p)return fail(res,"Product unavailable.",404);
    const {owner,claimed}=await productOwner(db,p,domain);
    if(!admin&&!await isOwner(db,u._id,domain))return fail(res,"Statistics are only shown to the founder who owns this product.",403);
    const range=req.query.range??"all";
    if(!ranges.has(range))return fail(res,"Invalid date range.");
    res.json({...await activityReport(activity,p._id,range),...(admin?{owner:owner||"",claimed}:{})});
  }));
  app.post(base+"/admin/analytics-access",wrap(async(req,res)=>{
    if(!isAdmin(req.founder))return fail(res,"Admin access required.",403);
    const {domain,email}=req.body||{};
    if(typeof domain!=="string"||typeof email!=="string")return fail(res,"Invalid account.");
    const p=await listings.findOne({domain,scannedAt:{$exists:true},seededAt:{$exists:false}},{projection:{_id:1}});
    if(!p)return fail(res,"Use the founder invitation for seeded listings.",403);
    if(!email)await access.deleteOne({_id:p._id});
    else{
      if(!await users.findOne({_id:email,domains:domain,verifiedAt:{$type:"date"}},{projection:{_id:1}}))
        return fail(res,"Choose a verified account connected to this product.");
      await access.updateOne({_id:p._id},{$set:{email}},{upsert:true});
    }
    res.json({ok:true});
  }));
  return record;
}
