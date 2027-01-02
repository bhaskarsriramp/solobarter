import utils from "razorpay/dist/utils/razorpay-utils.js";
import config from "../config.js";
import {isAdmin} from "./discoveryAdmin.js";
import {isOwner} from "./ownership.js";
import {currencyFor,detectCountry} from "./geo.js";
import {gateway,payer,paymentMode,promotionDb} from "./adPayments.js";

/** What everyone gets once, and what Pro gets every paid month. The plans in Razorpay must cost exactly PRICE, in cents and paise. */
export const FREE=5,MONTHLY=25,CREDIT=500,PRICE={USD:2400,INR:197500};
const day=86400000,hour=3600000,base="/api/discovery";
// A renewal can take a while to arrive, so Pro doesn't drop at the exact second the month ends.
const GRACE=day;
const over=["cancelled","completed","expired"];
const date=seconds=>new Date(seconds*1000);

/**
 * Copies one subscription's real state from Razorpay, which is the only thing that can make someone Pro.
 * Safe to repeat: the webhook, the checkout window and the hourly check can all call it.
 */
export async function syncSubscription(db,client,id){
  const subs=db.collection("adSubscriptions"),row=typeof id==="string"?await subs.findOne({_id:id}):null;
  if(!row)return null; // The Razorpay account is shared with another product.
  const s=await client.subscriptions.fetch(id);
  if(s.id!==id||s.plan_id!==row.plan)return row;
  const set={status:s.status,checkedAt:new Date()};
  if(s.status==="active"&&s.paid_count>(row.paid||0)&&s.current_start&&s.current_end){
    Object.assign(set,{paid:s.paid_count,from:date(s.current_start),until:date(s.current_end)});
    // The month's click credit, once for each paid month. What was left of the last one ends.
    await db.collection("adAccounts").updateOne({_id:row.email,creditFor:{$ne:set.from}},
      {$set:{credit:CREDIT,creditFor:set.from,creditUntil:set.until}},{upsert:true}).catch(e=>{if(e.code!==11000)throw e});
  }
  const until=set.until||row.until;
  if(over.includes(s.status)&&until&&s.ended_at&&date(s.ended_at)<until){
    set.until=date(s.ended_at);
    await db.collection("adAccounts").updateOne({_id:row.email,creditFor:row.from},{$set:{creditUntil:set.until}});
  }
  await subs.updateOne({_id:id,$or:[{paid:{$exists:false}},{paid:{$lte:set.paid??row.paid??0}}]},{$set:set,...(over.includes(s.status)?{$unset:{open:""}}:{})});
  return subs.findOne({_id:id});
}

/** The paid month a founder is in, or null. */
export async function paidMonth(db,email,session){
  const [row]=await db.collection("adSubscriptions").find({email,until:{$gt:new Date(Date.now()-GRACE)}},{session}).sort({until:-1}).limit(1).toArray();
  return row&&(!over.includes(row.status)||row.until>new Date())?{from:row.from,until:row.until,cancelling:!!row.cancelling||over.includes(row.status),status:row.status,currency:row.currency}:null;
}

export async function installPro(app,{db,wrap,fail,permitted,ads=config.ads,settings=config.pro,client=gateway(ads)}){
  const store=promotionDb(db,ads),subs=store.collection("adSubscriptions"),users=db.collection("founders");
  await subs.createIndex({email:1,until:-1});
  // One subscription at a time, even when two tabs press Upgrade together.
  await subs.createIndex({email:1,open:1},{unique:true,partialFilterExpression:{open:true}});
  const sync=id=>syncSubscription(store,client,id);

  // Rupees inside India, where cards and UPI can renew in rupees, and dollars everywhere else.
  const currencyOf=req=>currencyFor(detectCountry(req));
  const checked={};
  /** Closed until the switch is on, clicks can be promoted (Pro includes some) and the plan has the right price. */
  async function ready(currency){
    if(!client||!settings.enabled||!settings.plans?.[currency]||!ads.enabled)return false;
    const last=checked[currency];
    if(last&&(last.good||Date.now()-last.at<5*60000))return last.good;
    let good=false;
    try{
      const p=await client.plans.fetch(settings.plans[currency]);
      good=p.item?.amount===PRICE[currency]&&p.item.currency===currency&&p.period==="monthly"&&p.interval===1;
      if(!good)console.error("Pro is closed: the "+currency+" plan in Razorpay must cost "+PRICE[currency]/100+" a month");
    }catch(e){console.error("Pro is closed: the "+currency+" plan can't be read",e.statusCode||e.name)}
    checked[currency]={good,at:Date.now()};
    return good;
  }
  /** Renewals normally arrive by webhook. This catches any that didn't. */
  async function refresh(row){
    if(!client||!row)return;
    const fresh=Date.now()-(row.checkedAt||0)<(["created","authenticated"].includes(row.status)?4000:10*60000);
    if(!fresh&&(!row.until||row.until<new Date()||row.status==="pending"))await sync(row._id).catch(e=>console.error("Subscription not checked",e.statusCode||e.name));
  }
  async function state(req){
    const email=req.founder._id,here=currencyOf(req);
    await refresh(await subs.findOne({email,open:true}));
    const [month,u,open]=await Promise.all([paidMonth(store,email),users.findOne({_id:email},{projection:{proWanted:1}}),ready(here)]);
    // A member keeps the currency they started in, wherever they are now.
    const currency=month?.currency||here;
    return {pro:!!month,until:month?.until,cancelling:!!month?.cancelling,retrying:["pending","halted"].includes(month?.status),
      open,wanted:!!u?.proWanted,price:PRICE[currency],currency,credit:CREDIT,free:FREE,monthly:MONTHLY,test:paymentMode(ads)==="test"};
  }

  app.use(base+"/pro",(req,res,next)=>req.founder?.verifiedAt?next():fail(res,"Please log in.",401));
  app.get(base+"/pro",wrap(async(req,res)=>res.json(await state(req))));
  app.post(base+"/pro/want",wrap(async(req,res)=>{
    await users.updateOne({_id:req.founder._id,proWanted:{$exists:false}},{$set:{proWanted:new Date()}});
    res.json(await state(req));
  }));
  app.post(base+"/pro/subscribe",wrap(async(req,res)=>{
    const email=req.founder._id,currency=currencyOf(req),plan=settings.plans[currency];
    if(!await ready(currency))return fail(res,"Pro isn’t open yet.",503);
    if(!req.founder.domains?.length||!await isOwner(db,email,req.founder.domains[0]))return fail(res,"Add your own product first.",403);
    if(!await permitted("subscribe:"+email,10,hour))return fail(res,"Too many attempts. Try again later.",429);
    const send=id=>res.json({key:ads.key,subscription_id:id,...payer(req.founder)});
    const already=()=>fail(res,"You already have Pro. Refresh the page to see it.",409);
    let row=await subs.findOne({email,open:true});
    if(row)row=await sync(row._id);
    if(row?.open){
      if(row.status==="created"&&row.plan===plan)return send(row._id);
      if(!["created","halted"].includes(row.status))return already();
      // A plan that changed before payment, or a card that failed for good: end it before starting again.
      await client.subscriptions.cancel(row._id,false);
      await sync(row._id);
    }
    const month=await paidMonth(store,email);
    if(month?.until>new Date())return fail(res,"Pro is yours until "+month.until.toLocaleDateString("en-GB",{day:"numeric",month:"long",timeZone:"UTC"})+". You can start it again after that.",409);
    // 120 months is the longest run. Founders can cancel at any time.
    const made=await client.subscriptions.create({plan_id:plan,total_count:120,customer_notify:1,notes:{product:"SoloSaaS Pro"}});
    try{await subs.insertOne({_id:made.id,email,plan,currency,status:"created",open:true,at:new Date()})}
    catch(e){
      if(e.code!==11000)throw e;
      return send((await subs.findOne({email,open:true}))._id);
    }
    send(made.id);
  }));
  app.post(base+"/pro/verify",wrap(async(req,res)=>{
    const {razorpay_payment_id:payment_id,razorpay_subscription_id:subscription_id,razorpay_signature:sig}=req.body||{};
    if(!client||![payment_id,subscription_id,sig].every(v=>typeof v==="string"&&v)||
      !utils.validatePaymentVerification({subscription_id,payment_id},sig,ads.secret)||
      !await subs.findOne({_id:subscription_id,email:req.founder._id}))return fail(res,"Payment not verified.");
    await sync(subscription_id);
    res.json(await state(req));
  }));
  app.post(base+"/pro/cancel",wrap(async(req,res)=>{
    const row=await subs.findOne({email:req.founder._id,open:true,paid:{$gt:0}});
    if(!client||!row)return fail(res,"There is no Pro plan to cancel.",409);
    if(!row.cancelling){
      // Paid up: it ends with the month. A failing card has no paid month left, so it ends now.
      await client.subscriptions.cancel(row._id,row.status==="active");
      await subs.updateOne({_id:row._id},{$set:{cancelling:true}});
      await sync(row._id);
    }
    res.json(await state(req));
  }));
  app.get(base+"/admin/pro",wrap(async(req,res)=>{
    if(!isAdmin(req.founder))return fail(res,"Admin access required.",403);
    const [members,wanted,open]=await Promise.all([
      subs.find({until:{$gt:new Date()}},{projection:{_id:0,email:1,until:1,status:1,cancelling:1,currency:1}}).sort({until:1}).limit(200).toArray(),
      users.find({proWanted:{$exists:true}},{projection:{domains:1,proWanted:1}}).sort({proWanted:-1}).limit(200).toArray(),Promise.all([ready("USD"),ready("INR")])]);
    res.json({open:{USD:open[0],INR:open[1]},members,wanted:wanted.map(u=>({email:u._id,domain:u.domains?.[0],at:u.proWanted}))});
  }));
  if(client)setInterval(async()=>{
    try{
      for(const row of await subs.find({open:true,$or:[{until:{$lt:new Date()}},{status:{$in:["authenticated","pending"]}},{status:"created",at:{$gt:new Date(Date.now()-2*day)}}]}).limit(500).toArray())await refresh(row);
    }catch(e){console.error("Subscriptions not checked",e.name)}
  },hour).unref();
  return {month:(email,session)=>paidMonth(store,email,session)};
}
