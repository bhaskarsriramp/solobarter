import test from "node:test";
import assert from "node:assert/strict";
import {Readable} from "node:stream";
import express from "express";
import mongoose from "mongoose";
import {installConversations} from "./services/conversations.js";
import {installMessageImages} from "./services/messageImages.js";
import {bucketStore} from "./services/imageStore.js";

const png=(size=200)=>Buffer.concat([Buffer.from([0x89,0x50,0x4e,0x47,13,10,26,10]),Buffer.alloc(size-8,1)]);
test("The image store saves, reads and removes one private file",async()=>{
  const seen=[],answers=[200,200,404,404,500];
  const store=bucketStore("my-bucket",{token:async()=>"t",fetcher:async(url,o)=>{seen.push([o.method||"GET",url,o.headers.Authorization]);return new Response("data",{status:answers.shift()})}});
  await store.save("a b",png(),"image/png");
  let text="";for await(const c of await store.read("a"))text+=c;assert.equal(text,"data");
  assert.equal(await store.read("gone"),null);await store.remove("gone");await assert.rejects(store.save("x",png(),"image/png"));
  assert.deepEqual(seen.slice(0,2),[["POST","https://storage.googleapis.com/upload/storage/v1/b/my-bucket/o?uploadType=media&name=a%20b","Bearer t"],["GET","https://storage.googleapis.com/storage/v1/b/my-bucket/o/a?alt=media","Bearer t"]]);
});

const uri=process.env.TEST_MONGO_URI;
test("Images need text, stay within limits and open only for the two founders",{skip:!uri&&"TEST_MONGO_URI not set"},async t=>{
  const conn=await mongoose.createConnection(uri,{dbName:"ImageTest"}).asPromise();t.after(()=>conn.close());await conn.dropDatabase();
  const col=n=>conn.db.collection(n),db={getClient:()=>conn.getClient(),collection:col},now=new Date(),files=new Map();let broken=false;
  const store={save:async(n,b)=>{if(broken)throw Error("down");files.set(n,b)},read:async n=>files.has(n)?Readable.from([files.get(n)]):null,remove:async n=>{files.delete(n)}};
  const P=(d,offers,needs)=>({domain:d+".test",name:d,offers,needs,scannedAt:now,submittedAt:now,createdAt:now}),admin="techiebhaskar7@gmail.com";
  await col("listings").insertMany([P("mail",["Email"],[]),P("bill",[],["Email"]),P("cafe",[],["Email"])]);
  await col("founders").insertMany([...["mail","bill","cafe"].map(d=>({_id:"me@"+d+".test",domains:[d+".test"],displayName:d,verifiedAt:now})),{_id:admin,domains:[],verifiedAt:now}]);
  const app=express(),wrap=f=>(q,r,n)=>Promise.resolve(f(q,r,n)).catch(n);
  app.use(express.json(),(q,r,n)=>{col("founders").findOne({_id:q.get("actor")||""}).then(u=>{q.founder=u;n()},n)});
  await installConversations(app,{db,permitted:async()=>true,wrap,store,fail:(r,error,s=400)=>r.status(s).json({error})});
  const server=app.listen(0,"127.0.0.1");await new Promise(r=>server.once("listening",r));t.after(()=>server.close());
  const root="http://127.0.0.1:"+server.address().port+"/api/discovery/",actor=w=>w.includes("@")?w:"me@"+w+".test";
  const call=async(who,path,body,status=200)=>{const r=await fetch(root+path,{method:body?"POST":"GET",headers:{actor:actor(who),"content-type":"application/json"},body:body&&JSON.stringify(body)});const d=await r.json();assert.equal(r.status,status,path+" "+JSON.stringify(d));return d};
  const {id}=await call("mail","messages/request",{domain:"bill.test",body:"I can send your invoice reminders."});
  const up=async(who,body=png(),status=200,talk=id)=>{const r=await fetch(root+"messages/image?w=800&h=600&id="+talk,{method:"POST",headers:{actor:actor(who),"content-type":"image/png"},body});const d=await r.json();assert.equal(r.status,status,JSON.stringify(d));return d.id};
  const open=(who,i)=>fetch(root+"messages/image?id="+i,{headers:{actor:actor(who)}});
  // The sender waits for a reply, the recipient can reply with an image, and strangers get nothing
  await up("mail",png(),409);await up("cafe",png(),404);
  await call("bill","messages/send",{id,body:"Yes, like this one",images:[await up("bill")]});
  // Only real images under 10 MB
  await up("mail",Buffer.from("<svg xmlns='http://www.w3.org/2000/svg'><script/></svg>"),415);await up("mail",Buffer.from("not an image at all"),415);await up("mail",Buffer.alloc(0),415);
  await up("mail",png(10*1024*1024+1),413);const big=await up("mail",png(10*1024*1024));
  broken=true;await up("mail",png(),503);broken=false;assert.equal(await col("messageImages").countDocuments(),2);
  // Never without text, and the refused message leaves the image unsent
  const send=(who,images,status=200,body="Look at this")=>call(who,"messages/send",{id,body,images},status);
  await send("mail",[big],400,"");await send("mail",[big],400,"   ");
  assert.equal((await open("bill",big)).status,404);assert.equal((await open("mail",big)).status,404);
  const eight=[big];for(let i=0;i<7;i++)eight.push(await up("mail"));
  await send("mail",eight,400);await send("mail",[big,big],400);await send("mail",["nope"],409);await send("bill",[big],409);
  assert.equal((await call("mail","messages/talk?id="+id)).messages.length,2);
  const seven=eight.slice(0,7).reverse(),talk=await send("mail",seven);
  assert.deepEqual(talk.messages.at(-1).images.map(i=>i.id),seven);assert.deepEqual([talk.messages.at(-1).images[0].w,talk.last.images],[800,7]);
  // One image belongs to one message, even when sent twice at once
  await send("mail",[big],409);
  const twice=await Promise.all([1,2].map(()=>fetch(root+"messages/send",{method:"POST",headers:{actor:"me@mail.test","content-type":"application/json"},body:JSON.stringify({id,body:"Twice",images:[eight[7]]})}).then(r=>r.status)));
  assert.deepEqual(twice.sort(),[200,409]);
  // The two founders can open it. Nobody else can.
  const seen=await open("bill",big);assert.equal(seen.status,200);assert.equal(seen.headers.get("content-type"),"image/png");assert.match(seen.headers.get("cache-control"),/^private/);
  assert.equal((await seen.arrayBuffer()).byteLength,10*1024*1024);
  for(const who of ["cafe",admin])assert.equal((await open(who,big)).status,404);assert.equal((await fetch(root+"messages/image?id="+big)).status,401);
  assert.equal((await fetch(root+"messages/image?id[$ne]=x",{headers:{actor:"me@bill.test"}})).status,404);
  // Admin sees images sent before a report, not after it
  await call("bill","messages/report",{id,reason:"Spam"});await new Promise(r=>setTimeout(r,15));
  const late=await up("mail");await send("mail",[late]);
  assert.equal((await open(admin,big)).status,200);assert.equal((await open(admin,late)).status,404);
  assert.ok((await call(admin,"admin/messages")).rows[0].messages.some(m=>m.images?.length===7));
  // Three messages without a reply also stops images
  await up("mail",png(),409);
  // An account can't pile up unsent images, and old ones are removed
  await send("bill",[],200,"Nice");for(let i=0;i<21;i++)await up("mail");await up("mail",png(),429);
  const kept=await col("messageImages").countDocuments({message:{$ne:null}}),tidy=await installMessageImages({db,store,refuse(){}});
  await tidy.tidy();assert.equal(files.size,kept+21);await tidy.tidy(Date.now()+25*3600000);assert.equal(files.size,kept);assert.equal(await col("messageImages").countDocuments(),kept);
});
