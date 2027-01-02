import test from "node:test";
import assert from "node:assert/strict";
import {randomUUID,createHmac} from "node:crypto";
import express from "express";
import mongoose from "mongoose";
import {installAdWebhook} from "./services/adPayments.js";
import {queueIdleRefunds} from "./services/adRefunds.js";
import {installConversations} from "./services/conversations.js";
import {installPromotions} from "./services/promotions.js";
import {installPro,FREE,MONTHLY,CREDIT} from "./services/pro.js";

const DAY=86400000,INDIA="49.205.1.1",USA="8.8.8.8";
test("Pro: prices by country, payment, limits, credit, renewal and cancelling",{skip:!process.env.TEST_MONGO_URI},async t=>{
  const c=await mongoose.createConnection(process.env.TEST_MONGO_URI,{dbName:"pro_test_"+randomUUID().slice(0,8)}).asPromise();
  t.after(async()=>{await c.dropDatabase();await c.close()});
  const db={getClient:()=>c.getClient(),collection:n=>c.db.collection(n)},col=db.collection,now=new Date();
  const ads={enabled:true,payments:true,key:"rzp_test_x",secret:randomUUID(),webhook:randomUUID()},settings={enabled:true,plans:{USD:"plan_us",INR:"plan_in"}};
  const sign=(s,key=ads.secret)=>createHmac("sha256",key).update(s).digest("hex"),at=d=>Math.floor(+d/1000);
  // Stand-in for Razorpay.
  const plans={plan_us:{item:{amount:2400,currency:"USD"},period:"monthly",interval:1},plan_in:{item:{amount:197500,currency:"INR"},period:"monthly",interval:1}};
  const remote=new Map(),calls=[];
  const client={plans:{fetch:async id=>plans[id]},payments:{fetch:async()=>{throw 1}},orders:{},subscriptions:{
    create:async b=>{const s={id:"sub_"+(remote.size+1),plan_id:b.plan_id,status:"created",paid_count:0};remote.set(s.id,s);calls.push(b);return {...s}},
    fetch:async id=>({...remote.get(id)}),
    cancel:async(id,end)=>{calls.push(["cancel",id,end]);if(!end)Object.assign(remote.get(id),{status:"cancelled",ended_at:at(Date.now())});return {}}}};
  const pay=(id,from=Date.now(),count=1)=>Object.assign(remote.get(id),{status:"active",paid_count:count,current_start:at(from),current_end:at(from+30*DAY)});

  const many=Array.from({length:40},(_,i)=>"n"+i);
  await col("listings").insertMany([{domain:"mail.test",name:"mail",offers:["Email"],needs:["Pay"],scannedAt:now},
    ...many.map(d=>({domain:d+".test",name:d,offers:["Pay"],needs:["Email"],scannedAt:now}))]);
  await col("founders").insertMany([...["me","colleague"].map(n=>({_id:n+"@mail.test",domains:["mail.test"],verifiedAt:now,displayName:"R"})),
    ...many.map(d=>({_id:"me@"+d+".test",domains:[d+".test"],verifiedAt:now,displayName:"N"})),{_id:"fake@x.test",domains:["mail.test"],verifiedAt:now}]);
  const app=express(),wrap=f=>(q,r,n)=>f(q,r,n).catch(n),fail=(r,error,s=400)=>r.status(s).json({error}),permitted=async()=>true;
  app.set("trust proxy","loopback");
  installAdWebhook(app,db,ads,client);
  app.use(express.json(),(q,r,n)=>{col("founders").findOne({_id:q.get("actor")||""}).then(u=>{q.founder=u;n()},n)});
  const pro=await installPro(app,{db,wrap,fail,permitted,ads,settings,client});
  await installConversations(app,{db,wrap,fail,permitted,pro});
  const digest=s=>sign(s,"d"),eligible=await installPromotions(app,{db,settings:ads,client,digest,permitted,wrap,fail,record:async()=>{}});
  const server=app.listen(0,"127.0.0.1");await new Promise(r=>server.once("listening",r));t.after(()=>server.close());
  const root="http://127.0.0.1:"+server.address().port+"/api/discovery/";
  const call=async(path,status,body,{who="me@mail.test",ip=USA}={})=>{const r=await fetch(root+path,{method:body?"POST":"GET",headers:{actor:who,"x-forwarded-for":ip,"content-type":"application/json"},body:body&&JSON.stringify(body)}),d=await r.json();assert.equal(r.status,status,path+" "+JSON.stringify(d));return d};
  const hook=async(event,key=ads.webhook)=>{const body=JSON.stringify(event);return (await fetch(root+"ads/webhook",{method:"POST",headers:{"content-type":"application/json","x-razorpay-signature":sign(body,key)},body})).status};
  const subEvent=id=>({event:"subscription.charged",payload:{subscription:{entity:{id}}}});
  let next=0;const ask=(status=200,who)=>call("messages/request",status,{domain:"n"+next+++".test",body:"I can send your invoice reminders."},{who});
  // A founder gets at most 3 requests a week. Everyone here gets one.

  // Free: 5 in total, also when they were sent long ago, and shared with a colleague on the same product
  assert.deepEqual(await call("messages",200),{rows:[],left:5,total:5,pro:false});
  for(let i=0;i<4;i++)await ask();
  await col("conversations").updateMany({},{$set:{at:new Date(Date.now()-90*DAY)}});
  assert.equal((await ask(200,"colleague@mail.test")).left,0);
  assert.match((await ask(409)).error,/used your 5 free requests/);
  assert.match((await ask(409,"colleague@mail.test")).error,/free requests/);

  // Price follows the country
  await call("pro",401,undefined,{who:"nobody"});
  const us=await call("pro",200),india=await call("pro",200,undefined,{ip:INDIA});
  assert.deepEqual([us.price,us.currency,us.open,us.pro],[2400,"USD",true,false]);
  assert.deepEqual([india.price,india.currency],[197500,"INR"]);
  await call("pro/subscribe",403,{},{who:"fake@x.test"});
  // Two tabs make one subscription
  const both=await Promise.all([call("pro/subscribe",200,{},{ip:INDIA}),call("pro/subscribe",200,{},{ip:INDIA})]);
  assert.equal(both[0].subscription_id,both[1].subscription_id);
  // The payment window already knows who is paying
  assert.deepEqual(both[0].prefill,{email:"me@mail.test",name:"R"});
  const id=both[0].subscription_id;assert.equal(remote.get(id).plan_id,"plan_in");
  // Nothing but a real, paid subscription makes someone Pro
  // Razorpay's signature for subscriptions doesn't match, so what the browser says never counts either way
  const answer=sub=>({razorpay_payment_id:"pay_1",razorpay_subscription_id:sub,razorpay_signature:"0".repeat(64)});
  await call("pro/verify",400,answer({$ne:null}));
  await call("pro/verify",400,answer(id),{who:"colleague@mail.test"});
  assert.equal((await call("pro/verify",200,answer(id))).pro,false);
  assert.equal(await hook(subEvent(id),"wrong"),400);
  pay(id);remote.get(id).plan_id="plan_other";assert.equal(await hook(subEvent(id)),200);assert.equal(await pro.month("me@mail.test"),null);
  remote.get(id).plan_id="plan_in";
  const paid=await call("pro/verify",200,answer(id),{ip:USA});
  assert.deepEqual([paid.pro,paid.currency,paid.price],[true,"INR",197500]);
  await call("pro/subscribe",409,{});
  // The other product on this Razorpay account isn't an error, so Razorpay keeps our webhook on
  assert.equal(await hook(subEvent("sub_other")),200);
  assert.equal(await hook({event:"payment.captured",payload:{payment:{entity:{id:"pay_o",order_id:"order_other"}}}}),200);
  assert.equal(await hook({event:"payment.captured",payload:{payment:{entity:{id:"pay_o",order_id:null}}}}),200);

  // Pro: 25 a month, for the founder who pays
  assert.deepEqual((({left,total,pro})=>[left,total,pro])(await call("messages",200)),[25,25,true]);
  for(let i=0;i<MONTHLY;i++)await ask();
  assert.match((await ask(409)).error,/25 requests for this month/);
  assert.equal((await call("messages",200,undefined,{who:"colleague@mail.test"})).left,0);

  // Credit: granted once a month, spent before the wallet, gone when the month ends
  const wallet=()=>col("adAccounts").findOne({_id:"me@mail.test"}),product=await col("listings").findOne({domain:"mail.test"});
  await hook(subEvent(id));await hook(subEvent(id));assert.equal((await wallet()).credit,CREDIT);
  await call("ads/campaign",200,{domain:"mail.test",active:true,price:25});
  const buyer=n=>({_id:"me@n"+n+".test",domains:["n"+n+".test"],verifiedAt:now}),need={domain:"n0.test",needs:["Email"]};
  const click=async n=>{
    const go=(await eligible({founder:buyer(n)},{...need,domain:"n"+n+".test"})).get("mail.test");assert.ok(go,"shown to "+n);
    const before=await col("adLedger").countDocuments({type:"click"});
    await fetch(root.replace("/api/discovery/","")+go,{redirect:"manual",headers:{actor:"me@n"+n+".test","sec-fetch-user":"?1","sec-fetch-site":"same-origin","user-agent":"Mozilla"}});
    for(let i=0;i<60&&await col("adLedger").countDocuments({type:"click"})===before;i++)await new Promise(r=>setTimeout(r,40));
  };
  await col("adAccounts").updateOne({_id:"me@mail.test"},{$set:{balance:50}});
  await click(0);assert.deepEqual((({credit,balance})=>[credit,balance])(await wallet()),[475,50]);
  await hook(subEvent(id));assert.equal((await wallet()).credit,475,"the same month never refills");
  assert.equal((await call("ads?domain=mail.test",200)).credit.left,475);
  await col("adAccounts").updateOne({_id:"me@mail.test"},{$set:{credit:0}});
  await click(1);assert.equal((await wallet()).balance,25);
  await col("adAccounts").updateOne({_id:"me@mail.test"},{$set:{credit:475,balance:0,creditUntil:new Date(Date.now()-1000)}});
  assert.equal((await eligible({founder:buyer(2)},need)).size,0,"ended credit buys nothing");
  // Credit is never refunded as money
  await queueIdleRefunds(db,Date.now()+60*DAY);assert.equal(await col("adRefunds").countDocuments({}),0);

  // A failed renewal gives no new month. A paid one does, with new requests and credit
  const first=await pro.month("me@mail.test");
  Object.assign(remote.get(id),{status:"pending",current_start:at(Date.now()+30*DAY),current_end:at(Date.now()+60*DAY)});
  await hook(subEvent(id));assert.equal(+(await pro.month("me@mail.test")).until,+first.until);
  assert.equal((await call("pro",200)).retrying,true);
  pay(id,Date.now()+1000,2);await hook(subEvent(id));
  assert.equal((await wallet()).credit,CREDIT);assert.equal((await call("messages",200)).left,25);

  // Cancelling keeps the paid month, then goes back to Free without new free requests
  const ended=await call("pro/cancel",200,{});assert.deepEqual([ended.pro,ended.cancelling],[true,true]);
  assert.deepEqual(calls.at(-1),["cancel",id,true]);
  await call("pro/cancel",200,{});assert.equal(calls.filter(x=>x[0]==="cancel").length,1);
  const past=new Date(Date.now()-60000);Object.assign(remote.get(id),{status:"cancelled",ended_at:at(past)});
  await hook(subEvent(id));assert.equal((await call("pro",200)).pro,false);
  assert.deepEqual((({left,total})=>[left,total])(await call("messages",200)),[0,FREE]);
  assert.equal((await wallet()).creditUntil<=now||(await wallet()).creditUntil<new Date(),true);
  // Starting again works, in dollars this time
  const again=await call("pro/subscribe",200,{});assert.equal(remote.get(again.subscription_id).plan_id,"plan_us");

  // A plan with the wrong price stays closed, and interest is kept
  const shut=express();shut.use(express.json(),(q,r,n)=>{q.founder={_id:"me@n30.test",domains:["n30.test"],verifiedAt:now};n()});
  await installPro(shut,{db,wrap,fail,permitted,ads,settings,client:{...client,plans:{fetch:async()=>({...plans.plan_us,item:{amount:100,currency:"USD"}})}}});
  const s2=shut.listen(0,"127.0.0.1");await new Promise(r=>s2.once("listening",r));t.after(()=>s2.close());
  const r2="http://127.0.0.1:"+s2.address().port+"/api/discovery/pro",post=p=>fetch(r2+p,{method:"POST",headers:{"content-type":"application/json"},body:"{}"});
  assert.equal((await post("/subscribe")).status,503);
  assert.deepEqual((({open,wanted})=>[open,wanted])(await (await post("/want")).json()),[false,true]);
});
