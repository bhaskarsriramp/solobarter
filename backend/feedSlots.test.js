import {randomUUID,createHmac} from "node:crypto";
import test from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import {arrange,BLOCK,PAID} from "./services/feedSlots.js";
import {toolsFeed} from "./services/founders.js";
import {timesShown} from "./services/productAnalytics.js";

const item=(domain,more)=>({domain,score:1,reverse:0,fresh:false,mine:0,total:0,...more});
const many=(n,prefix,more)=>Array.from({length:n},(_,i)=>item(prefix+i,more));
const blocks=order=>Array.from({length:Math.ceil(order.length/BLOCK)},(_,i)=>order.slice(i*BLOCK,(i+1)*BLOCK));

test("Each 15 has 3 paid, 5 best, 3 new and 4 least-shown products",()=>{
  const items=[...many(10,"ad"),...many(10,"best",{score:3,mine:9}),...many(10,"new",{fresh:true,mine:5}),...many(10,"quiet",{mine:1}),...many(30,"old",{mine:7}),...many(5,"other",{score:0})];
  const paid=new Set(many(10,"ad").map(i=>i.domain)),order=arrange(items,paid),first=order.slice(0,BLOCK);
  const has=p=>first.filter(d=>d.startsWith(p)).length;
  assert.deepEqual([has("ad"),has("best"),has("new"),has("quiet")],[PAID,5,3,4]);
  assert.ok(first.slice(0,PAID).every(d=>paid.has(d)));
  assert.equal(new Set(order).size,items.length);assert.equal(order.length,items.length);
  for(const b of blocks(order.slice(0,60)))assert.ok(b.filter(d=>paid.has(d)).length<=PAID);
  assert.ok(order.slice(-5).every(d=>d.startsWith("other")));
});
test("Spare spots go to free products, and a paid one that matches nothing gets no spot",()=>{
  const order=arrange([...many(20,"free"),item("ad"),item("offtopic",{score:0})],new Set(["ad","offtopic"]));
  assert.equal(order[0],"ad");assert.equal(order.at(-1),"offtopic");assert.equal(order.length,22);
  assert.deepEqual(arrange([]),[]);
  // No free match left: the remaining paid matches still come before products that don't match.
  const few=arrange([...many(8,"ad"),...many(2,"free"),item("other",{score:0})],new Set(many(8,"ad").map(i=>i.domain)));
  assert.equal(few.length,11);assert.equal(few.at(-1),"other");
});
test("Paid products never change the order of free ones",()=>{
  const free=many(20,"f",{}).map((f,i)=>({...f,score:1+i%3,mine:i}));
  const ads=many(4,"ad"),names=new Set(ads.map(a=>a.domain)),fixed=()=>.5;
  const best=o=>o.filter(d=>d.startsWith("f"));
  const turned=arrange([...free,...ads],names,fixed);
  assert.equal(best(turned).length,20);
  assert.equal(best(turned)[0],best(arrange(free,new Set(),fixed))[0]);
});
test("80 paid and 74 free matches, 13 founders, 8 visits each: every paid product gets an even share",()=>{
  const paid=many(80,"ad"),free=many(74,"free").map((f,i)=>({...f,score:i<22?2:1})),names=new Set(paid.map(p=>p.domain));
  const all=[...paid,...free],total=new Map(),mine=new Map();
  for(let v=0;v<13*8;v++){
    const founder=v%13,key=d=>founder+d;
    const order=arrange(all.map(i=>({...i,mine:mine.get(key(i.domain))||0,total:total.get(i.domain)||0})),names);
    for(const d of order.slice(0,30)){total.set(d,(total.get(d)||0)+1);mine.set(key(d),(mine.get(key(d))||0)+1)}
  }
  const ads=paid.map(p=>total.get(p.domain)||0),others=free.map(p=>total.get(p.domain)||0);
  assert.equal(ads.reduce((a,b)=>a+b),624);
  assert.ok(Math.min(...ads)>=7&&Math.max(...ads)<=8,Math.min(...ads)+"-"+Math.max(...ads));
  assert.ok(Math.min(...others)>=5,"least seen free product: "+Math.min(...others));
  console.log("paid",Math.min(...ads)+"-"+Math.max(...ads),"free",Math.min(...others)+"-"+Math.max(...others));
});
test("The stored impressions decide the next turn, and the list holds still while scrolling",{skip:!process.env.TEST_MONGO_URI},async t=>{
  const c=await mongoose.createConnection(process.env.TEST_MONGO_URI,{dbName:"slots_test_"+randomUUID().slice(0,8)}).asPromise();
  t.after(async()=>{await c.dropDatabase();await c.close()});
  const db=c.db,listings=db.collection("listings"),activity=db.collection("productActivity"),digest=v=>createHmac("sha256","t").update(v).digest("hex");
  const old=new Date(Date.now()-40*86400000),p={domain:"me.test",needs:["SEO"],offers:["Video"]};
  await listings.insertMany(many(40,"t").map(i=>({domain:i.domain+".test",offers:["SEO"],needs:["SECRET"],scannedAt:old,createdAt:old})));
  const hour=3600000,seen=async(domain,email)=>{const l=await listings.findOne({domain}),bucket=Math.floor(Date.now()/hour)*hour,actor=digest("analytics:"+l._id+":account:"+email);
    await activity.updateOne({_id:actor+":"+bucket+":v2"},{$setOnInsert:{listing:l._id,actor,bucket},$min:{impression:new Date()},$inc:{impressionCount:1}},{upsert:true})};
  const load=(email,wanted)=>toolsFeed(listings,p,{domains:["me.test"],shown:ids=>timesShown(activity,digest,ids,email),wanted});
  const one=await load("a@x.test");
  assert.equal(one.rows.length,BLOCK);assert.equal(one.order.length,40);assert.equal(one.total,40);
  assert.equal(JSON.stringify(one.rows).includes("SECRET"),false);
  const next=await load("a@x.test",one.order.slice(15,30));
  assert.deepEqual(next.rows.map(r=>r.domain),one.order.slice(15,30));assert.equal(next.order,undefined);
  for(const r of one.rows)await seen(r.domain,"a@x.test");
  const before=new Set(one.rows.map(r=>r.domain)),two=await load("a@x.test");
  assert.equal(two.rows.some(r=>before.has(r.domain)),false,"a refresh shows other products");
  // Someone else starts with products that fewer founders have seen.
  assert.equal((await load("b@x.test")).rows.some(r=>before.has(r.domain)),false);
  assert.deepEqual((await load("a@x.test",["me.test","missing.test"])).rows,[]);
});
