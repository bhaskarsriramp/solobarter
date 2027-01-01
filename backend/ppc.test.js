import test from "node:test";
import assert from "node:assert/strict";
import {randomUUID,createHmac} from "node:crypto";
import express from "express";
import mongoose from "mongoose";
import {installPromotions} from "./services/promotions.js";
import {creditPayment,installAdWebhook,gateway,promotionDb} from "./services/adPayments.js";

test("Checkout requires matching credentials and isolates live funds",()=>{
  const db={collection:name=>name};
  const settings={payments:true,key:"rzp_test_sample",secret:"stub",webhook:"stub"};
  assert.equal(gateway({...settings,live:true}),null);
  assert.equal(gateway({...settings,key:"rzp_live_sample"}),null);
  assert.equal(gateway({...settings,webhook:""}),null);
  assert.equal(promotionDb(db,{live:true}).collection("adAccounts"),"live_adAccounts");
  assert.equal(promotionDb(db,{}).collection("adAccounts"),"adAccounts");
  assert.equal(promotionDb(db,{live:true}).collection("listings"),"listings");
});
import {discoveryFeed,toolsFeed} from "./services/founders.js";

test("Prepaid ranking, checkout, deduplication and one charge per account",{skip:!process.env.TEST_MONGO_URI},async t=>{
  const conn=await mongoose.createConnection(process.env.TEST_MONGO_URI,{dbName:"ppc_test_"+randomUUID().replaceAll("-","")}).asPromise();
  const db=conn.db;
  db.getClient=()=>conn.getClient();
  t.after(async()=>{await conn.dropDatabase();await conn.close()});
  const listings=db.collection("listings"),ledger=db.collection("adLedger");
  const owner="seller@example.org",domain="promoted.test",settings={enabled:true,key:"rzp_test_example",secret:randomUUID(),webhook:randomUUID()};
  const digest=s=>createHmac("sha256",settings.secret).update(s).digest("hex");
  const payment={id:"pay_one",order_id:"order_one",currency:"USD",amount:1000,status:"captured"};
  const client={orders:{create:async()=>({id:payment.order_id})},payments:{fetch:async()=>payment}};
  const p={domain:"buyer.test",needs:["SEO","Ads"],offers:[],scannedAt:new Date()};
  await listings.insertMany([p,...[[domain,["SEO"]],["free.test",["SEO","Ads"]],["unrelated.test",["Video"]]].map(([domain,offers])=>({domain,offers,needs:[],scannedAt:new Date()}))]);
  const ad=await listings.findOne({domain});
  await db.collection("founders").insertOne({_id:owner,domains:[domain],verifiedAt:new Date()});
  await db.collection("founders").insertOne({_id:"other",domains:[domain],verifiedAt:new Date()});
  const app=express();
  installAdWebhook(app,db,settings,client);
  app.use(express.json(),(req,res,next)=>{
    req.founder={_id:req.get("actor")||"viewer",domains:req.get("seller")?[domain]:[p.domain],verifiedAt:new Date()};
    next();
  });
  let visits=0;
  const eligible=await installPromotions(app,{db,settings,client,digest,record:async()=>{visits++},permitted:async()=>true,
    wrap:fn=>(req,res,next)=>fn(req,res,next).catch(next),fail:(res,error,status=400)=>res.status(status).json({error})});
  const server=app.listen(0,"127.0.0.1");
  await new Promise(r=>server.once("listening",r));
  t.after(()=>server.close());
  const root="http://127.0.0.1:"+server.address().port;
  const post=(path,body,headers={})=>fetch(root+"/api/discovery/ads/"+path,{method:"POST",headers:{"content-type":"application/json",actor:owner,seller:"yes",...headers},body:JSON.stringify(body)});
  const feed=async(actor="viewer",tab="useful")=>tab==="useful"?
    toolsFeed(listings,p,{domains:[p.domain],sponsors:await eligible({founder:{_id:actor,domains:[p.domain],verifiedAt:new Date()}},p)}):discoveryFeed(listings,p,[p.domain],tab);
  assert.equal((await feed()).rows[0].domain,"free.test");
  const campaign={domain,price:25,active:true};
  const dashboard=headers=>fetch(root+"/api/discovery/ads?domain="+domain,{headers});
  const first=await dashboard({actor:owner,seller:"yes"});
  assert.equal(first.status,200);
  assert.equal((await first.json()).guideSeen,false);
  assert.equal((await post("guide-seen",{})).status,200);
  assert.equal((await db.collection("founders").findOne({_id:owner})).promoteGuideSeen,true);
  assert.equal(await db.collection("adAccounts").countDocuments({}),0);
  assert.equal((await dashboard({actor:"fake"})).status,403);
  assert.equal((await post("campaign",campaign,{actor:"fake",seller:""})).status,403);
  // Connected without proof of ownership: no top-ups and no campaigns.
  assert.equal((await post("order",{domain,cents:1000})).status,403);
  assert.equal((await post("campaign",campaign)).status,403);
  await db.collection("founders").countDocuments({_id:owner});
  await db.collection("productInvites").insertMany([owner,"other"].map(linkedTo=>({domain,linkedTo,usedAt:new Date()})));
  assert.equal((await post("campaign",campaign)).status,400);
  assert.equal((await post("order",{domain,cents:1000})).status,200);
  const event={event:"payment.captured",payload:{payment:{entity:payment}}};
  assert.equal((await post("webhook",event,{"x-razorpay-signature":"invalid"})).status,400);
  const webhook=()=>post("webhook",event,{"x-razorpay-signature":createHmac("sha256",settings.webhook).update(JSON.stringify(event)).digest("hex")});
  const verify=()=>post("verify",{razorpay_order_id:"order_one",razorpay_payment_id:"pay_one",razorpay_signature:digest("order_one|pay_one")});
  payment.status="authorized";
  assert.equal(await creditPayment(db,client,"order_one","pay_one"),false);
  payment.status="captured";payment.amount=900;
  assert.equal((await verify()).status,400);
  payment.amount=1000;
  assert.deepEqual((await Promise.all([verify(),webhook()])).map(r=>r.status),[200,200]);
  const balance=async()=>(await db.collection("adAccounts").findOne({_id:owner})).balance;
  assert.equal(await balance(),1000);
  assert.equal((await post("campaign",campaign)).status,200);
  await db.collection("adAccounts").insertOne({_id:"other",balance:100});
  assert.equal((await post("campaign",campaign,{actor:"other"})).status,409);
  assert.equal((await db.collection("adCampaigns").findOne({_id:ad._id})).owner,owner);
  assert.equal((await (await dashboard({actor:"other",seller:"yes"})).json()).balance,100);
  const {rows}=await feed();
  assert.deepEqual(rows.map(r=>r.domain),[domain,"free.test","unrelated.test"]);
  assert.equal(rows.filter(r=>r.go).length,1);
  assert.equal((await feed(owner)).rows[0].domain,"free.test");
  assert.equal((await feed("viewer","demand")).rows.some(r=>r.go),false);
  const click=(url,actor="viewer",headers={})=>fetch(root+url,{headers:{actor,"sec-fetch-site":"same-origin","sec-fetch-user":"?1",...headers},redirect:"manual"});
  const go=rows[0].go;
  assert.equal((await click(go,"other")).status,302);
  await click(go,"viewer",{purpose:"prefetch"});
  assert.equal(visits,0);
  const result=await Promise.all([click(go),click(go)]);
  assert.equal(new URL(result[0].headers.get("location")).hostname,domain);
  async function until(condition){
    for(let i=0;i<100;i++){if(await condition())return;await new Promise(r=>setTimeout(r,40))}
    assert.fail("Timed out waiting for redirect processing");
  }
  await until(async()=>await balance()===975);
  const links=await Promise.all(Array.from({length:20},(_,i)=>feed("user"+i)));
  await Promise.all(links.map((f,i)=>click(f.rows[0].go,"user"+i)));
  await until(async()=>await balance()===475&&visits===22);
  // After a paid click the product gives up its paid spot for this founder, and keeps it for others.
  assert.equal((await feed()).rows.some(r=>r.go),false);
  assert.ok((await feed()).rows.some(r=>r.domain===domain));
  assert.equal((await feed("newcomer")).rows[0].domain,domain);
  assert.equal(await ledger.countDocuments({type:"click"}),21);
  assert.equal(await balance(),475);
  assert.equal((await post("campaign",{...campaign,active:false})).status,200);
  assert.equal((await feed()).rows[0].domain,"free.test");
});
