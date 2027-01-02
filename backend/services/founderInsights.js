import {isAdmin} from "./discoveryAdmin.js";
import {locationFor,timezoneFor} from "./productAnalytics.js";

const base="/api/discovery";
const day=86400000;
export const pages=["tools","needs","saved","analytics","promote","listing","messages","pricing"];
const weights={view:1,visit:3,save:4};

/** Rank what a founder opens, visits and saves by kind of product. */
export function rankInterests(rows){
  const kinds=new Map();
  for(const r of rows){
    const score=Object.entries(weights).reduce((n,[k,w])=>n+(r[k]||0)*w,0);
    for(const name of new Set([r.category,...(r.offers||[])].filter(Boolean))){
      const k=kinds.get(name)||{name,score:0,products:0,view:0,visit:0,save:0};
      k.score+=score;k.products++;
      for(const f of Object.keys(weights))k[f]+=r[f]||0;
      kinds.set(name,k);
    }
  }
  return [...kinds.values()].sort((a,b)=>b.score-a.score||a.name.localeCompare(b.name));
}

export async function installInsights(app,{db,wrap,fail,permitted}){
  const interests=db.collection("founderInterests"),usage=db.collection("founderUsage");
  const users=db.collection("founders"),listings=db.collection("listings");
  await interests.createIndex({email:1,last:-1});
  await interests.createIndex({listing:1});
  await usage.createIndex({email:1,day:-1});
  await usage.createIndex({expiresAt:1},{expireAfterSeconds:0});

  async function noteInterest(founder,listing,action){
    if(!weights[action])return;
    const own=await listings.findOne({_id:listing,domain:{$in:founder.domains||[]}},{projection:{_id:1}});
    if(own)return;
    const now=new Date(),id=founder._id+"|"+listing;
    const update={$setOnInsert:{email:founder._id,listing,first:now},$set:{last:now},$inc:{[action]:1}};
    try{await interests.updateOne({_id:id},update,{upsert:true})}
    catch(e){if(e.code!==11000)throw e;await interests.updateOne({_id:id},update)}
  }

  app.post(base+"/usage",wrap(async(req,res)=>{
    if(!req.founder)return fail(res,"Please log in.",401);
    const {page,seconds,opened,session}=req.body||{};
    if(!pages.includes(page)||!Number.isSafeInteger(seconds)||seconds<0||seconds>60)return fail(res,"Invalid usage.");
    if(!await permitted("usage:"+req.founder._id,30,60000))return fail(res,"Too many events.",429);
    const now=new Date(),date=now.toISOString().slice(0,10),id=req.founder._id+"|"+date;
    const device=/Mobi|Android|iPhone/i.test(req.get("user-agent")||"")?"mobile":"desktop";
    const update={$setOnInsert:{email:req.founder._id,day:date,expiresAt:new Date(+now+400*day)},
      $set:{last:now,device,...locationFor(req.ip)},
      $inc:{seconds,["pages."+page+".seconds"]:seconds,["pages."+page+".opens"]:opened===true?1:0,sessions:session===true?1:0}};
    try{await usage.updateOne({_id:id},update,{upsert:true})}
    catch(e){if(e.code!==11000)throw e;await usage.updateOne({_id:id},update)}
    // Decides when 9 AM is for the daily email.
    const timezone=timezoneFor(req.ip);
    if(timezone)await users.updateOne({_id:req.founder._id,timezone:{$ne:timezone}},{$set:{timezone}});
    res.json({ok:true});
  }));

  const activityOf=match=>interests.aggregate([
    {$match:match},{$sort:{last:-1}},
    {$lookup:{from:listings.collectionName,localField:"listing",foreignField:"_id",as:"product"}},
    {$unwind:"$product"},
    {$project:{_id:0,email:1,view:1,visit:1,save:1,first:1,last:1,domain:"$product.domain",name:"$product.name",category:"$product.category",offers:"$product.offers"}}
  ]).toArray();
  app.get(base+"/admin/insights",wrap(async(req,res)=>{
    if(!isAdmin(req.founder))return fail(res,"Admin access required.",403);
    const since=new Date(Date.now()-29*day).toISOString().slice(0,10);
    if(req.query.email!==undefined){
      const email=String(req.query.email);
      const user=await users.findOne({_id:email},{projection:{bookmarks:1}});
      if(!user)return fail(res,"Founder not found.",404);
      const [products,days]=await Promise.all([activityOf({email}),
        usage.find({email,day:{$gte:since}},{projection:{_id:0,email:0,expiresAt:0}}).sort({day:-1}).toArray()]);
      const visited=pages.map(page=>days.reduce((n,d)=>({page,opens:n.opens+(d.pages?.[page]?.opens||0),
        seconds:n.seconds+(d.pages?.[page]?.seconds||0)}),{page,opens:0,seconds:0})).filter(p=>p.opens||p.seconds).sort((a,b)=>b.seconds-a.seconds);
      return res.json({email,interests:rankInterests(products).slice(0,12),products:products.slice(0,100),pages:visited,
        bookmarks:user.bookmarks||[],days,seconds:days.reduce((n,d)=>n+d.seconds,0),sessions:days.reduce((n,d)=>n+(d.sessions||0),0)});
    }
    const [rows,times]=await Promise.all([activityOf({}),usage.aggregate([{$match:{day:{$gte:since}}},{$sort:{day:-1}},
      {$group:{_id:"$email",seconds:{$sum:"$seconds"},sessions:{$sum:"$sessions"},days:{$sum:1},last:{$max:"$last"},
        country:{$first:"$country"},city:{$first:"$city"},device:{$first:"$device"}}}]).toArray()]);
    const founders={};
    for(const {_id,...t} of times)founders[_id]={...t,interests:[]};
    const byEmail=new Map();
    for(const r of rows)byEmail.set(r.email,[...(byEmail.get(r.email)||[]),r]);
    for(const [email,list] of byEmail)founders[email]={...founders[email],products:list.length,
      visits:list.reduce((n,r)=>n+(r.visit||0),0),interests:rankInterests(list).slice(0,3).map(k=>k.name)};
    res.json({founders});
  }));
  return noteInterest;
}
