import {randomUUID} from "node:crypto";
import test from "node:test";
import assert from "node:assert/strict";
import express from "express";
import mongoose from "mongoose";
import {productPage} from "../web/seo/product.mjs";
import {installPublicPages} from "./services/publicPages.js";

const evil=`"><script>alert(1)</script><img src=x onerror='alert(2)'>`;
test("Text and links from a listed website can't add code to its page",()=>{
  const bad="javascript:alert(3)";
  const page=productPage({domain:"bad.test",name:evil,tagline:evil,description:evil,problem:evil,category:evil,audience:evil,offers:[evil],features:[evil],icp:[evil],integrations:[evil],
    howItWorks:[{title:evil,description:evil}],plans:[{name:evil,price:evil,period:evil,features:[evil]}],screenshots:[bad,'https://x.test/a.png"onload="alert(4)'],logoUrl:bad,ogImage:bad,
    socials:{twitter:bad,github:evil},sourcePages:[{kind:"pricing",url:bad}]},{owned:true,more:[{domain:"ok.test",name:evil}]});
  assert.equal(page.match(/<script>alert|<img src=x|javascript:|"onload="/g),null);
  // Only our own two: the structured data and the share buttons.
  assert.equal(page.match(/<script/g).length,2);
  // Prices stay on the product's own website.
  const priced=productPage({domain:"bare.test",hasFreePlan:true,freeTrialDays:7,plans:[{name:"Gold plan",price:"$9"}],sourcePages:[{kind:"pricing",url:"https://bare.test/cost"}]});
  for(const word of ["Gold plan","$9","Free plan","trial","/cost","Pricing"])assert.equal(priced.includes(word),false,word);
  for(const value of ["null","undefined","NaN"])assert.equal(productPage({domain:"bare.test",plans:[{name:"Pro",price:"$9",period:"null"}]}).replace(/<script>.*?<\/script>/s,"").includes(">"+value),false);
});
test("Who can see a product page, and what it leaves out",{skip:!process.env.TEST_MONGO_URI},async()=>{
  const c=await mongoose.createConnection(process.env.TEST_MONGO_URI,{dbName:"public_test_"+randomUUID().slice(0,8)}).asPromise(),db=c.db;
  const at=new Date(),row=(domain,more)=>({domain,name:"N "+domain,scannedAt:at,updatedAt:at,needs:["SECRETNEED"],stack:[{name:"SECRETSTACK"}],contactEmail:"secret@"+domain,...more});
  await db.collection("listings").insertMany([row("mine.test"),row("seeded.test",{seededAt:at,seededBy:"SECRETADMIN"}),row("scanned.test"),row("gmail-added.test"),{domain:"draft.test"}]);
  await db.collection("founders").insertMany([{_id:"a@mine.test",domains:["mine.test"],verifiedAt:at},{_id:"b@gmail.com",domains:["gmail-added.test"],verifiedAt:at}]);
  const app=express();
  installPublicPages(app,{db,wrap:f=>(q,r,n)=>Promise.resolve(f(q,r,n)).catch(n)});
  const server=app.listen(0);
  const get=async path=>{const r=await fetch("http://127.0.0.1:"+server.address().port+path,{redirect:"manual"});return {status:r.status,to:r.headers.get("location"),cookie:r.headers.get("set-cookie"),body:await r.text()}};
  try{
    const mine=await get("/products/mine.test"),seeded=await get("/products/seeded.test");
    assert.equal(mine.status,200);assert.match(mine.body,/content="index,follow"/);assert.match(mine.body,/canonical" href="https:\/\/solosaas\.co\/products\/mine\.test"/);assert.equal(mine.cookie,null);
    assert.equal(seeded.status,200);assert.match(seeded.body,/content="noindex,follow"/);assert.match(seeded.body,/Is this your product/);
    for(const page of [mine,seeded])assert.doesNotMatch(page.body,/SECRET|secret@/);
    for(const path of ["scanned.test","gmail-added.test","draft.test","missing.test","%3Cscript%3E"]){const r=await get("/products/"+path);assert.equal(r.status,404,path);assert.match(r.body,/noindex/)}
    for(const path of ["MINE.test","mine.test/"]){const r=await get("/products/"+path);assert.equal(r.status,301);assert.equal(r.to,"/products/mine.test")}
    const map=(await get("/sitemap-products.xml")).body;
    assert.deepEqual([...map.matchAll(/<loc>(.*?)<\/loc>/g)].map(m=>m[1]),["https://solosaas.co/products/mine.test"]);
  }finally{server.close();await db.dropDatabase();await c.close()}
});
