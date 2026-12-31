import test from "node:test";
import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";
import express from "express";
import mongoose from "mongoose";
import {communityEmail,excerpt} from "./services/communityMail.js";
import {installNotifications,installPreferences,communityMailer} from "./services/communityNotify.js";

const unsubscribe="https://solosaas.co/api/discovery/email-preferences?t=abc";
test("The email escapes posts, drops links and keeps headers on one line",()=>{
  assert.equal(excerpt("See https://bad.example/x and www.bad.example or bad.co/login now"),"See [link] and [link] or [link] now");
  assert.equal(excerpt("It costs $9.99 and works"),"It costs $9.99 and works");
  const m=communityEmail({product:"Tool\r\nBcc: x@y.z",domain:"tool.com",unsubscribe,posts:[{kind:"comment",name:"<b>Asha</b>",body:"<script>alert(1)</script>"}]});
  assert.ok(!/[\r\n]/.test(m.subject));
  assert.ok(!m.html.includes("<script>")&&!m.html.includes("<b>Asha"));
  assert.ok(m.text.includes("https://solosaas.co/?discover=tool.com&view=tool.com&section=comments"));
  const many=communityEmail({product:"Tool",domain:"tool.com",unsubscribe,posts:[...Array(6)].map((_,i)=>({kind:i?"comment":"review",rating:4,name:"A",body:"Body"}))});
  assert.equal(many.subject,"5 new comments and 1 new review on Tool");
  assert.ok(many.text.includes("And 1 more"));
  assert.equal(communityEmail({product:"Tool",domain:"tool.com",unsubscribe,posts:[{kind:"review",rating:5,name:"Asha",body:"Good"}]}).subject,"Asha reviewed Tool");
});
test("No mailbox means no emails",()=>assert.equal(communityMailer,null));
test("Queue, grouping, deletion, retries and unsubscribe",{skip:!process.env.TEST_MONGO_URI},async t=>{
  const c=await mongoose.createConnection(process.env.TEST_MONGO_URI,{dbName:"notify_test_"+randomUUID().slice(0,8)}).asPromise();
  t.after(async()=>{await c.dropDatabase();await c.close()});
  const db=c.db,col=n=>db.collection(n),sent=[];
  let broken=false;
  const mail={sendMail:async m=>{if(broken)throw Object.assign(new Error(),{code:"EAUTH"});sent.push(m)}};
  await col("listings").insertMany(["tool","ledger"].map(d=>({domain:d+".com",name:d})));
  const product=await col("listings").findOne({domain:"tool.com"});
  await col("founders").insertMany([["maker@x.test","tool.com"],["other@x.test","tool.com"],["asha@x.test","ledger.com"]].map(([_id,d])=>({_id,domains:[d],verifiedAt:new Date(),displayName:_id.split("@")[0]})));
  const n=await installNotifications({db,mail,sender:"SoloSaaS <c@x.test>"});
  const post=async(kind,body,extra={})=>{
    const id=randomUUID();
    await col(kind==="review"?"productReviews":"productComments").insertOne({_id:id,listing:product._id,email:"asha@x.test",body,...extra});
    await n.notify({kind,id,product,author:extra.email||"asha@x.test",owner:"maker@x.test"});
    return id;
  };
  const min=60000,start=Date.now();
  await post("comment","Does it import?");
  await post("review","Solid tool",{rating:4,good:"Speed"});
  const gone=await post("comment","Deleted quickly");
  await post("comment","My own reply",{email:"maker@x.test"});
  await col("productComments").deleteOne({_id:gone});
  await n.sendDue(start+min);
  assert.equal(sent.length,0);
  await n.sendDue(start+6*min);await n.sendDue(start+6*min);
  assert.equal(sent.length,1);
  assert.equal(sent[0].to,"maker@x.test");
  assert.equal(sent[0].subject,"1 new comment and 1 new review on tool");
  assert.ok(!sent[0].text.includes("Deleted quickly")&&!sent[0].html.includes("@x.test"));
  assert.ok(sent[0].html.includes("ledger"));
  // The next email about this product waits an hour, and a failed one is retried.
  await post("comment","Second question");
  await n.sendDue(start+30*min);
  assert.equal(sent.length,1);
  broken=true;await n.sendDue(start+70*min);broken=false;
  await n.sendDue(start+72*min);assert.equal(sent.length,1);
  await n.sendDue(start+90*min);assert.equal(sent.length,2);
  assert.equal(sent[1].subject,"asha commented on tool");
  // Without a confirmed owner, the accounts connected to the product are told.
  const id=randomUUID();
  await col("productComments").insertOne({_id:id,listing:product._id,email:"asha@x.test",body:"Anyone?"});
  await n.notify({kind:"comment",id,product,author:"asha@x.test"});
  await n.sendDue(start+300*min);
  assert.deepEqual(sent.slice(2).map(m=>m.to).sort(),["maker@x.test","other@x.test"]);

  const app=express();installPreferences(app,{users:()=>col("founders"),wrap:f=>(q,r,x)=>f(q,r,x).catch(x)});
  const server=app.listen(0,"127.0.0.1");await new Promise(r=>server.once("listening",r));t.after(()=>server.close());
  const link=new URL(sent[0].headers["List-Unsubscribe"].slice(1,-1)),url="http://127.0.0.1:"+server.address().port+link.pathname+link.search;
  const pref=async()=>(await col("founders").findOne({_id:"maker@x.test"})).communityEmails;
  assert.equal((await fetch(url)).status,200);assert.equal(await pref(),undefined);
  assert.equal((await fetch(url,{method:"POST",body:new URLSearchParams({"List-Unsubscribe":"One-Click"})})).status,200);
  assert.equal(await pref(),false);
  await post("comment","After unsubscribing");await n.sendDue(start+900*min);
  assert.equal(sent.length,4);
  await fetch(url+"&on=1",{method:"POST"});assert.equal(await pref(),true);
  assert.equal((await fetch(url.replace(/t=./,"t=z"))).status,404);
});
