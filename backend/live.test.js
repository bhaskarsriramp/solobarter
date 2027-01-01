import test from "node:test";
import assert from "node:assert/strict";
import express from "express";
import mongoose from "mongoose";
import {installConversations} from "./services/conversations.js";
import {createLive} from "./services/live.js";

const uri=process.env.TEST_MONGO_URI;
test("Requests, messages, typing and read marks arrive at once, and only to the right founder",{skip:!uri&&"TEST_MONGO_URI not set"},async t=>{
  const conn=await mongoose.createConnection(uri,{dbName:"LiveTest"}).asPromise();t.after(()=>conn.close());await conn.dropDatabase();
  const col=n=>conn.db.collection(n),now=new Date(),live=createLive({beat:50});
  const P=(d,offers,needs)=>({domain:d+".test",name:d,offers,needs,scannedAt:now,submittedAt:now,createdAt:now});
  await col("listings").insertMany([P("mail",["Email"],[]),P("bill",[],["Email"]),P("cafe",[],["Email"])]);
  await col("founders").insertMany(["mail","bill","cafe"].map(d=>({_id:"me@"+d+".test",domains:[d+".test"],displayName:d,verifiedAt:now})));
  const app=express(),wrap=f=>(q,r,n)=>Promise.resolve(f(q,r,n)).catch(n);
  app.use(express.json(),(q,r,n)=>{col("founders").findOne({_id:q.get("actor")||""}).then(u=>{q.founder=u;n()},n)});
  await installConversations(app,{db:{getClient:()=>conn.getClient(),collection:col},permitted:async()=>true,wrap,live,fail:(r,error,s=400)=>r.status(s).json({error})});
  const server=app.listen(0,"127.0.0.1");await new Promise(r=>server.once("listening",r));t.after(()=>{live.stop();server.close()});
  const root="http://127.0.0.1:"+server.address().port+"/api/discovery/messages";
  const call=async(who,path,body,status=200)=>{const r=await fetch(root+"/"+path,{method:"POST",headers:{actor:"me@"+who+".test","content-type":"application/json"},body:JSON.stringify(body)});assert.equal(r.status,status,path);return r.json()};
  async function listen(who){
    const stop=new AbortController(),r=await fetch(root+"/live",{headers:{actor:"me@"+who+".test"},signal:stop.signal}),seen=[];
    assert.match(r.headers.get("content-type"),/^text\/event-stream/);assert.equal(r.headers.get("x-accel-buffering"),"no");
    (async()=>{let rest="";const d=new TextDecoder();for await(const c of r.body){rest+=d.decode(c,{stream:true});const parts=rest.split("\n\n");rest=parts.pop();for(const p of parts)if(p.startsWith("data: "))seen.push(JSON.parse(p.slice(6)))}})().catch(()=>{});
    return {seen,stop:()=>stop.abort(),next:async type=>{for(let i=0;i<100;i++){const at=seen.findIndex(e=>e.type===type);if(at>=0)return seen.splice(at,1)[0];await new Promise(r=>setTimeout(r,20))}assert.fail("no "+type+" for "+who)}};
  }
  assert.equal((await fetch(root+"/live")).status,401);
  const [mail,bill,cafe]=await Promise.all(["mail","bill","cafe"].map(listen));
  for(const x of [mail,bill,cafe])assert.equal((await x.next("ready")).unread,0);
  const {id}=await call("mail","request",{domain:"bill.test",body:"I can send your invoice reminders."});
  const ask=await bill.next("news");
  assert.deepEqual([ask.id,ask.kind,ask.from,ask.unread,ask.state],[id,"request","mail · mail",1,"waiting"]);
  assert.ok(!JSON.stringify(ask).includes("@"));
  // The sender shows no typing sign before a reply, and never from a stranger
  await call("mail","typing",{id});await call("cafe","typing",{id},404);
  const read=await call("bill","read",{id});assert.ok(read.seen&&read.messages.length===1&&read.unread===0);
  assert.equal((await bill.next("count")).unread,0);assert.equal((await mail.next("read")).id,id);
  assert.ok(!bill.seen.some(e=>e.type==="typing"));
  assert.ok(!(await call("bill","read",{id})).seen);
  await call("bill","typing",{id});assert.equal((await mail.next("typing")).id,id);
  await call("bill","send",{id,body:"Tell me more"});
  const reply=await mail.next("news");assert.deepEqual([reply.kind,reply.state,reply.text],["text","open","Tell me more"]);
  await call("bill","typing",{id});assert.equal((await mail.next("typing")).id,id);
  const sent=await call("bill","send",{id,body:"Hello"});assert.equal(sent.messages.at(-1).body,"Hello");
  assert.deepEqual((({text,unread})=>[text,unread])(await mail.next("news")),["Hello",2]);
  // Blocking is silent: no sign of it, and no typing in either direction
  await call("mail","block",{id,on:true});await call("bill","typing",{id});await call("mail","typing",{id});await new Promise(r=>setTimeout(r,150));
  assert.ok(!mail.seen.some(e=>e.type==="typing")&&!bill.seen.length);
  assert.equal(cafe.seen.length,0);
  // A closed page is forgotten, and one account can't hold endless connections
  for(const x of [mail,bill,cafe])x.stop();
  for(let i=0;i<100&&live.here("me@bill.test");i++)await new Promise(r=>setTimeout(r,20));
  assert.ok(!live.here("me@bill.test"));
  const many=[];for(let i=0;i<10;i++)many.push(await listen("bill"));
  assert.equal((await fetch(root+"/live",{headers:{actor:"me@bill.test"}})).status,429);
  many.forEach(x=>x.stop());
});
