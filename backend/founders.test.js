import test from "node:test";
import assert from "node:assert/strict";
import {randomUUID,createHmac} from "node:crypto";
import express from "express";
import cookieParser from "cookie-parser";
import mongoose from "mongoose";
import config from "./config.js";
import {installFounders} from "./services/founders.js";
import {locationFor,summarize,activityReport} from "./services/productAnalytics.js";

test("Location reporting adds cities up into countries and never shows a city",()=>{
  assert.equal(locationFor("::ffff:8.8.8.8").country,"US");
  assert.equal(locationFor("127.0.0.1").country,"");
  const result=summarize([3,2].map(view=>({_id:{country:"US",city:"City"+view},view,visit:1})));
  assert.equal(result.countries[0].view,5);
  assert.equal(result.totals.visit,2);
  assert.ok(!JSON.stringify(result).includes("City"));
});

test("OTP, account persistence and directional recommendations",{skip:!process.env.TEST_MONGO_URI},async t=>{
  const connection=await mongoose.createConnection(process.env.TEST_MONGO_URI,{dbName:"SolosaasDiscovery"}).asPromise();
  const prefix="test_"+randomUUID()+"_";
  const db={getClient:()=>connection.getClient(),collection:name=>connection.db.collection(prefix+name)};
  t.after(async()=>{
    for(const name of ["listings","limits","founders","founderSessions","founderCodes","productInvites","founderOutreach","productActivity","productAnalyticsAccess","adLedger","adCampaigns","adAccounts","adSettings","landingEvents","founderInterests","founderUsage","productReviews","productComments","communityEmails"])await db.collection(name).drop().catch(e=>{if(e.code!==26)throw e});
    await connection.close();
  });
  let code;
  const sent=[];
  const app=express();
  app.use(express.json(),cookieParser(),(req,res,next)=>{req.owner="test-browser";next()});
  await installFounders(app,{db,scan:async domain=>({name:"Demo",domain,scannedAt:new Date(),offers:["SEO"],needs:["Docs"]}),
    mail:{sendMail:async({text})=>{if(text.startsWith("Your SoloSaaS")){code=text.match(/\d{6}/)[0]}else sent.push(text);return {messageId:"fake"}}},
    digest:s=>createHmac("sha256",config.jwtSecret).update(s).digest("hex"),
    wrap:f=>(req,res,next)=>f(req,res,next).catch(next),fail:(res,error,status=400)=>res.status(status).json({error})});
  const server=app.listen(0,"127.0.0.1");
  await new Promise(resolve=>server.once("listening",resolve));
  t.after(()=>server.close());
  let cookie="";
  async function call(path,status,body,method=body?"POST":"GET"){
    const res=await fetch("http://127.0.0.1:"+server.address().port+"/api/discovery/"+path,{
      method,headers:{cookie,"Content-Type":"application/json"},body:JSON.stringify(body)});
    assert.equal(res.status,status,path);
    cookie=res.headers.get("set-cookie")?.split(";")[0] || cookie;
    return res.json();
  }
  const email="test@one.test",creds={email,password:randomUUID()};
  for(const event of ["scan_click","scan_cta","list_click","scan_complete"])await call("landing-event",200,{event});
  await call("landing-event",400,{event:"unknown"});
  assert.equal((await db.collection("landingEvents").findOne({scan_click:1})).scan_complete,1);
  await call("submit",401,{domain:"one.test"});
  await call("auth/signup",200,creds);
  await call("auth/verify",400,{email,code:"000000"});
  await call("auth/verify",200,{email,code});
  await call("auth/verify",400,{email,code});
  await db.collection("listings").insertMany([
    {domain:"one.test",offers:["Video"],needs:["SEO","Ads"],scannedAt:new Date()},
    {domain:"two.test",offers:["SEO"],needs:[],scannedAt:new Date()},
    {domain:"three.test",offers:["Ads","SEO"],needs:["Video"],scannedAt:new Date()},
    {domain:"four.test",offers:["Docs"],needs:[],scannedAt:new Date()}
  ]);
  await call("feed?domain=one.test",403);
  // The login email must be on the product's domain.
  await call("submit",403,{domain:"two.test"});
  await call("submit",404,{domain:"missing.test"});
  for(let i=0;i<2;i++)assert.deepEqual((await call("submit",200,{domain:"one.test"})).domains,["one.test"]);
  await call("submit",409,{domain:"two.test"});
  assert.equal((await db.collection("listings").findOne({domain:"two.test"})).submittedAt,undefined);
  await call("auth/logout",200,{});
  await call("feed?domain=one.test",401);
  await call("bookmark",401,{domain:"four.test",saved:true});
  await call("analytics?domain=four.test",401);
  await call("activity",400,{domain:"four.test",action:"save"});
  for(let i=0;i<2;i++)await call("activity",200,{domain:"four.test",action:"view"});
  await call("auth/login",401,{...creds,password:randomUUID()});
  assert.deepEqual((await call("auth/login",200,creds)).domains,["one.test"]);
  const feed=await call("feed?domain=one.test",200);
  await call("admin/insights",403);
  await call("analytics?domain=one.test",200);
  for(const bad of [{page:"other",seconds:5},{page:"tools",seconds:61},{page:"tools",seconds:-1}])await call("usage",400,bad);
  await call("usage",200,{page:"tools",seconds:30,opened:true,session:true});
  await call("usage",200,{page:"promote",seconds:12,opened:true});
  await call("activity",200,{domain:"one.test",action:"view"});
  await call("admin/analytics-access",403,{domain:"one.test",email});
  for(const action of ["impression","impression","view","view","visit","visit"])await call("activity",200,{domain:"four.test",action});
  assert.deepEqual(feed.rows.map(r=>r.domain),["three.test","two.test","four.test"]);
  assert.deepEqual(feed.counts,{useful:2,demand:1});
  assert.deepEqual((await call("feed?domain=one.test&tab=demand",200)).rows.map(r=>r.score),[1,0,0]);
  assert.deepEqual((await call("feed?domain=one.test&rows=two.test,four.test",200)).rows.map(r=>r.domain),["two.test","four.test"]);
  assert.deepEqual(feed.order,["three.test","two.test","four.test"]);
  await call("feed?domain=one.test&rows="+Array(16).fill("two.test"),400);
  assert.equal((await call("feed?domain=one.test&tab=demand&offset=2",200)).rows.length,1);
  await call("bookmark",404,{domain:"one.test",saved:true});
  await call("bookmark",404,{domain:"missing.test",saved:true});
  await call("bookmark",400,{domain:"two.test",saved:"false"});
  for(let n=0;n<2;n++)await call("bookmark",200,{domain:"four.test",saved:true});
  await call("auth/logout",200,{});
  assert.deepEqual((await call("auth/login",200,creds)).domains,["one.test"]);
  const saved=await call("feed?domain=one.test&tab=saved",200);
  assert.deepEqual(saved.rows.map(r=>[r.domain,r.saved]),[["four.test",true]]);
  await call("bookmark",200,{domain:"four.test",saved:false});
  assert.equal((await call("feed?domain=one.test&tab=saved",200)).total,0);
  await call("admin",403);
  const admin={email:"techiebhaskar7@gmail.com",password:randomUUID()};
  await call("auth/signup",200,admin);
  await call("auth/verify",200,{email:admin.email,code});
  const adminCookie=cookie;
  // The admin adds a product without a domain email.
  assert.deepEqual((await call("submit",200,{domain:"three.test"})).domains,["three.test"]);
  await db.collection("founders").updateOne({_id:admin.email},{$set:{domains:[]}});
  const report=await call("analytics?domain=four.test",200);
  assert.deepEqual(report.totals,{impression:2,view:4,visit:2});
  assert.equal(report.countries[0].view,4);
  assert.equal(report.cities,undefined);
  await call("analytics?domain=four.test&range=bad",400);
  const summary=(await call("admin/insights",200)).founders[email];
  assert.equal(summary.seconds,42);
  assert.equal(summary.sessions,1);
  assert.deepEqual(summary.interests,["Docs"]);
  const person=await call("admin/insights?email="+email,200);
  // Impressions and the founder's own product are not interests.
  assert.deepEqual(person.products.map(p=>[p.domain,p.view,p.visit,p.save]),[["four.test",2,2,2]]);
  assert.deepEqual(person.pages,[{page:"tools",opens:1,seconds:30},{page:"promote",opens:1,seconds:12}]);
  await call("admin/insights?email=nobody@example.org",404);
  for(const [range,length] of [["7d",7],["30d",30],["today",new Date().getUTCHours()+1]]){
    const filtered=await call("analytics?domain=four.test&range="+range,200);
    assert.equal(filtered.series.length,length);
    for(const key of ["impression","view"])assert.equal(filtered.series.reduce((n,p)=>n+p[key],0),report.totals[key]);
    assert.deepEqual(filtered.totals,report.totals);
  }
  const activity=db.collection("productActivity");
  const now=new Date("2026-03-01T02:25:00Z"),day=86400000,midnight=Date.UTC(2026,2,1);
  const fixture={listing:"history",country:"IN",city:"Delhi"};
  await activity.insertMany([
    {...fixture,_id:"a",view:new Date(midnight-30*day),save:new Date(midnight-6*day)},
    ...[-29*day,-7*day,-6*day,-1,0,3600000].map(ms=>({...fixture,actor:"a",view:new Date(midnight+ms),bucket:midnight+Math.floor(ms/3600000)*3600000})),
    {...fixture,_id:"impressionOnly",impression:new Date(midnight-9*day)},
    {...fixture,_id:"b",view:new Date(midnight-7*day),visit:new Date(midnight)},
    {...fixture,_id:"c1",actor:"c",bucket:midnight+3600000,visit:new Date(midnight+3600000),visitCount:2},
    {...fixture,_id:"c2",actor:"c",bucket:midnight-9*day,visit:new Date(midnight-9*day),visitCount:1}
  ]);
  const history=range=>activityReport(activity,"history",range,now);
  const today=await history("today");
  assert.deepEqual(today.series.map(p=>p.view),[1,1,0]);
  assert.deepEqual(today.totals,{impression:0,view:2,visit:3});
  const week=await history("7d");
  assert.deepEqual(week.series.map(p=>p.view),[1,0,0,0,0,1,2]);
  assert.deepEqual(week.totals,{impression:0,view:4,visit:3});
  assert.equal(week.countries[0].view,4);
  // The same person's clicks all count: two in one hour, one on another day, plus an older document without a count.
  assert.deepEqual(today.series.map(p=>p.visit),[1,2,0]);
  assert.deepEqual([(await history("30d")).totals.visit,(await history("30d")).series.find(p=>p.time.startsWith("2026-02-20")).visit],[4,1]);
  assert.equal((await activityReport(activity,"empty","all",now)).totals.visit,0);
  assert.equal((await history("30d")).totals.view,7);
  assert.equal((await history("all")).series.length,31);
  assert.equal((await history("all")).totals.view,8);
  assert.equal((await activityReport(activity,"empty","all",now)).series.length,1);
  await call("admin/analytics-access",400,{domain:"two.test",email});
  await call("admin/analytics-access",200,{domain:"one.test",email});
  const data={url:"newproduct.com",email,permission:true};
  const first=await call("admin/seed",200,data);
  const invite=await call("admin/link",200,{id:first._id,action:"replace"});
  await call("invitation",410,{action:"open",code:first.url.split("=")[1]});
  const claim={action:"claim",code:invite.url.split("=")[1]};
  await call("invitation",403,claim);
  const draft=await call("admin/draft",200,data);
  const send={id:draft._id,subject:draft.subject,body:draft.body,confirm:email};
  await call("admin/send",200,send);
  await call("admin/send",409,send);
  assert.equal(sent.length,1);
  assert.ok(sent[0].includes(invite.url));
  cookie="";
  await call("admin",403);
  await call("auth/login",200,creds);
  await call("analytics?domain=one.test",200);
  await call("analytics?domain=four.test",403);
  await call("submit",409,{domain:"newproduct.com"});
  await call("invitation",200,{...claim,action:"open"});
  await call("invitation",409,claim);
  assert.equal(await db.collection("productInvites").countDocuments({_id:invite._id,usedAt:{$exists:true}}),0);
  // Simulate removal of the original listing before claiming the still-unused invitation.
  await db.collection("founders").updateOne({_id:email},{$set:{domains:[]}});
  await call("invitation",200,claim);
  await call("analytics?domain=newproduct.com",200);
  await call("invitation",403,claim);
  await call("feed?domain=newproduct.com",200);
  cookie=adminCookie;
  const dashboard=await call("admin",200);
  assert.equal(dashboard.links[0].status,"Linked");
  assert.equal(dashboard.links[0].linkedTo,email);
  assert.equal(dashboard.messages[0].state,"Sent");
  const {product}=await call("admin/product?domain=newproduct.com",200);
  const details={domain:product.domain,version:product.updatedAt,changes:{name:"Updated app",needs:["Analytics"],offers:["SEO"],plans:[{name:"Pro",price:"$20",period:"month"}]}};
  await call("admin/product",200,details,"PATCH");
  await call("admin/product",409,details,"PATCH");
  const edited=(await call("admin/product?domain=newproduct.com",200)).product;
  assert.equal(edited.name,"Updated app");
  assert.equal(edited.plans[0].price,"$20");
  await call("admin/product",400,{...details,version:edited.updatedAt},"DELETE");
  await call("admin/product",200,{...details,version:edited.updatedAt,confirm:edited.domain},"DELETE");
  const after=await call("admin",200);
  assert.equal(after.links[0].status,"Deleted");
  assert.ok(!after.founders.find(f=>f._id===email).domains.includes(edited.domain));
  await call("admin/product?domain=newproduct.com",404);
  const other="expired@example.org";
  await call("auth/signup",200,{...creds,email:other});
  await db.collection("founderCodes").updateMany({},{$set:{expiresAt:new Date(0)}});
  await call("auth/verify",400,{email:other,code});
});
