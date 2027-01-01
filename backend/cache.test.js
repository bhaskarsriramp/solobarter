import test from "node:test";
import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";
import express from "express";
import mongoose from "mongoose";
import {connectCache,closeCache,cacheReady,cachedProfile,forgetProfile,enqueue,drainQueue} from "./services/cache.js";
import {imageType,installLogos} from "./services/logos.js";
import {storeBatch} from "./services/productAnalytics.js";
import {rankInterests} from "./services/founderInsights.js";

const png=Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==","base64");
const wrap=f=>(req,res,next)=>f(req,res,next).catch(next);
async function serve(t,fetchImage){
  const app=express();
  installLogos(app,{wrap,fetchImage,listings:()=>({findOne:async({domain})=>domain==="missing.com"?null:{logoUrl:domain==="local.com"?"http://127.0.0.1/a.png":"https://"+domain+"/a.png"}})});
  const server=app.listen(0,"127.0.0.1");
  await new Promise(r=>server.once("listening",r));
  t.after(()=>server.close());
  return domain=>fetch("http://127.0.0.1:"+server.address().port+"/api/discovery/logo?domain="+domain,{redirect:"manual"});
}
test("Images are recognised by content",()=>{
  assert.equal(imageType(png),"image/png");
  assert.equal(imageType(Buffer.from('<?xml version="1.0"?><svg xmlns="x"></svg>')),"image/svg+xml");
  assert.equal(imageType(Buffer.from("<!doctype html><html><svg></svg></html>")),null);
  assert.equal(imageType(Buffer.from("x")),null);
});
test("Interests rank website clicks above opens",()=>{
  const ranked=rankInterests([{category:"Email",offers:["Email"],view:2},{category:"SEO",offers:["Ads"],visit:1}]);
  assert.deepEqual(ranked.map(k=>[k.name,k.score,k.products]),[["Ads",3,1],["SEO",3,1],["Email",2,1]]);
});
test("Everything works without Redis",async t=>{
  assert.equal(cacheReady(),false);
  let loads=0;
  for(let i=0;i<2;i++)assert.equal((await cachedProfile("a.com",async()=>{loads++;return {name:"A"}})).name,"A");
  assert.equal(loads,2);
  assert.equal(await enqueue({}),false);
  const get=await serve(t,async()=>assert.fail("must not download"));
  const res=await get("a.com");
  assert.equal(res.status,302);
  assert.equal(res.headers.get("location"),"https://a.com/a.png");
  assert.equal((await get("missing.com")).status,404);
  assert.equal((await get("local.com")).status,404);
});
test("Redis caches profiles and logos and hands visitor events to MongoDB once",{skip:!process.env.TEST_REDIS_URL},async t=>{
  connectCache(process.env.TEST_REDIS_URL);
  t.after(closeCache);
  for(let i=0;i<50&&!cacheReady();i++)await new Promise(r=>setTimeout(r,50));
  assert.ok(cacheReady());
  const id=randomUUID(),domain=id+".com";
  let name="Old",loads=0;
  const load=()=>cachedProfile(domain,async()=>{loads++;return {name}});
  await load();name="New";
  assert.equal((await load()).name,"Old");
  assert.equal(loads,1);
  await forgetProfile(domain);
  assert.equal((await load()).name,"New");
  let downloads=0;
  const get=await serve(t,async url=>{downloads++;return url.includes("bad")?Buffer.from("<html>not an image</html>"):png});
  const replies=await Promise.all([get(domain),get(domain)]);
  assert.deepEqual(replies.map(r=>r.status),[200,200]);
  assert.equal((await get(domain)).headers.get("content-type"),"image/png");
  assert.equal(downloads,1);
  for(let i=0;i<2;i++)assert.equal((await get("bad"+domain)).status,302);
  assert.equal(downloads,2);
  for(const n of [1,2,3])assert.equal(await enqueue({n}),true);
  const got=[];
  await assert.rejects(drainQueue(async()=>{throw new Error("database down")}));
  assert.equal(await drainQueue(async rows=>{got.push(rows[0].n);return 1}),1);
  assert.equal(await drainQueue(async rows=>{got.push(...rows.map(r=>r.n));return rows.length}),2);
  assert.deepEqual(got,[1,2,3]);
  assert.equal(await drainQueue(async()=>assert.fail("queue should be empty")),0);
});
test("Batches add up impressions by visitor and place",{skip:!process.env.TEST_MONGO_URI},async t=>{
  const c=await mongoose.createConnection(process.env.TEST_MONGO_URI,{dbName:"cache_test_"+randomUUID().slice(0,8)}).asPromise();
  t.after(async()=>{await c.dropDatabase();await c.close()});
  const col=c.db.collection("productActivity"),listing=new mongoose.Types.ObjectId().toString();
  const e={key:"k",listing,actor:"v",bucket:0,at:Date.now(),action:"impression",country:"IN",city:"Hyderabad"};
  assert.equal(await storeBatch(col,[e,e,{...e,action:"visit"},{...e,action:"visit"}]),4);
  const row=await col.findOne({_id:"k"});
  assert.deepEqual([row.impressionCount,row.visitCount,row.country,row.city,row.visit instanceof Date,String(row.listing)],[2,2,"IN","Hyderabad",true,listing]);
});
