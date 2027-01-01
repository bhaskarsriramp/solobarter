import {isAllowedUrl} from "./netGuard.js";
import {CATEGORIES} from "./siteReader.js";
import {forgetProfile} from "./cache.js";
import {OutreachLead} from "../models/Outreach.js";

const text=(value,max=300)=>typeof value==="string"?value.trim().slice(0,max):"";
const strings=value=>Array.isArray(value)?[...new Set(value.slice(0,50).map(s=>text(s,500)).filter(Boolean))]:[];
const socials=["twitter","linkedin","github","medium","youtube","instagram","discord","product_hunt","tiktok","facebook"];

function editable(p){
  const update={};
  for(const field of ["name","category","tagline","description","problem","audience","contactEmail","pricingNote","pricingModel","logoUrl"]){
    if(field in p)update[field]=text(p[field],field==="description"||field==="logoUrl"?2000:500);
  }
  if(("name" in p&&!update.name)||(update.contactEmail&&!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(update.contactEmail)))return null;
  for(const field of ["features","offers","needs","icp","integrations","screenshots"]){
    if(field in p)update[field]=strings(p[field]);
  }
  if(update.needs&&update.offers) update.needs=update.needs.filter(v=>!update.offers.includes(v));
  if(p.socials)update.socials=Object.fromEntries(socials.map(k=>[k,text(p.socials[k],1000)]));
  if([update.logoUrl,...Object.values(update.socials||{}),...(update.screenshots||[])].some(v=>v&&!isAllowedUrl(v)))return null;
  if("hasFreePlan" in p)update.hasFreePlan=typeof p.hasFreePlan==="boolean"?p.hasFreePlan:null;
  if("freeTrialDays" in p)update.freeTrialDays=Math.min(3650,Math.max(0,parseInt(p.freeTrialDays,10)||0))||null;
  if(Array.isArray(p.howItWorks))update.howItWorks=p.howItWorks.slice(0,16).map(s=>({title:text(s?.title),description:text(s?.description,700)})).filter(s=>s.title);
  if(Array.isArray(p.plans)){
    update.plans=p.plans.slice(0,40).map(s=>({name:text(s?.name),price:text(s?.price),period:text(s?.period),features:strings(s?.features)})).filter(s=>s.name);
    update.pricingRead=true;
  }
  return update;
}

export function manageProducts(app,{db,wrap,fail,transaction,root}){
  const listings=db.collection("listings");
  app.get(root+"/product",wrap(async(req,res)=>{
    const product=await listings.findOne({domain:String(req.query.domain)},{projection:{owner:0}});
    if(!product)return fail(res,"Listing not found.",404);
    res.json({product,categories:CATEGORIES});
  }));
  app.patch(root+"/product",wrap(async(req,res)=>{
    const changes=editable(req.body.changes||{});
    if(!changes||!Object.keys(changes).length)return fail(res,"Check the product name, email and public URLs.");
    const filter={domain:String(req.body.domain),updatedAt:new Date(req.body.version)};
    const previous=await listings.findOne(filter);
    if(!previous)return fail(res,"This listing changed. Reload before saving.",409);
    if(changes.plans){
      changes.plans=changes.plans.map(p=>{
        const original=previous.plans?.find(q=>q.name===p.name&&q.price===p.price&&(q.period||"")===p.period);
        return original?{...original,...p}:p;
      });
      if(previous.plans?.some((p,i)=>p.price!==changes.plans[i]?.price||p.period!==changes.plans[i]?.period||p.name!==changes.plans[i]?.name))changes.proPrice=null;
    }
    const result=await listings.updateOne(filter,{$set:{...changes,categoriesEdited:true,updatedAt:new Date()}});
    if(!result.matchedCount)return fail(res,"Listing changed. Please reload.",409);
    await forgetProfile(String(req.body.domain));
    res.json({saved:true});
  }));
  app.delete(root+"/product",wrap(async(req,res)=>{
    const domain=String(req.body.domain);
    if(!domain||domain!==req.body.confirm)return fail(res,"Type the exact domain to delete.");
    const now=new Date();
    const removed=await transaction(async session=>{
      const deleted=await listings.findOneAndDelete({domain,updatedAt:new Date(req.body.version)},{session,includeResultMetadata:false});
      if(!deleted)return false;
      await db.collection("productActivity").deleteMany({listing:deleted._id},{session});
      await db.collection("productAnalyticsAccess").deleteOne({_id:deleted._id},{session});
      for(const name of ["founderInterests","productReviews","productComments"])await db.collection(name).deleteMany({listing:deleted._id},{session});
      await db.collection("conversations").updateMany({"sides.listing":deleted._id},{$set:{state:"closed"}},{session});
      for(const name of ["adCampaigns","live_adCampaigns"])await db.collection(name).updateOne({_id:deleted._id},{$set:{active:false,removed:true}},{session});
      await db.collection("founders").updateMany({$or:[{domains:domain},{bookmarks:domain}]},{$pull:{domains:domain,bookmarks:domain}},{session});
      await db.collection("productInvites").updateMany({domain,deletedAt:{$exists:false}},{$set:{deletedAt:now,revokedAt:now}},{session});
      await db.collection("founderOutreach").updateMany({domain,state:"Draft"},{$set:{state:"Cancelled"}},{session});
      const leads=db.collection(OutreachLead.collection.name);
      await leads.updateMany({domain,status:{$in:["new","research_failed","draft","approved","scheduled","failed"]}},{$set:{status:"skipped",error:"Product removed",scheduledAt:null}},{session});
      await leads.updateMany({domain,"followUp.status":"pending"},{$set:{"followUp.status":"cancelled"}},{session});
      return true;
    });
    if(!removed)return fail(res,"Product changed or already removed. Please reload.",409);
    await forgetProfile(domain);
    res.json({removed:true});
  }));
}
