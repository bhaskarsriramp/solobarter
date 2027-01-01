import test from "node:test";
import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";
import express from "express";
import mongoose from "mongoose";
import {installConversations} from "./services/conversations.js";
import {installMessageAlerts,messageEmail} from "./services/messageMail.js";
import {installPreferences} from "./services/communityNotify.js";

test("Message emails escape text, drop links and keep the subject on one line",()=>{
  const m=messageEmail({name:"Ravi\r\nBcc: a@b.c",product:"<b>Mail</b>",kind:"message",link:"https://solosaas.co/?a=1&b=2",mute:"https://m",stop:"https://s",
    posts:[{kind:"text",body:"<script>x</script> https://bad.example/a"},{kind:"email",body:"ravi@secret.test"},{kind:"call",body:"https://cal.example/x"}]});
  assert.ok(!/[\r\n]/.test(m.subject)&&m.subject.endsWith("sent you 3 messages"));
  assert.ok(!m.html.includes("<script>")&&!m.html.includes("<b>Mail")&&!m.html.includes("bad.example")&&!m.text.includes("cal.example"));
  assert.ok(!(m.html+m.text).includes("secret.test"));
});
test("Requests, conversations, limits, privacy, alerts and reports",{skip:!process.env.TEST_MONGO_URI},async t=>{
  const c=await mongoose.createConnection(process.env.TEST_MONGO_URI,{dbName:"talk_test_"+randomUUID().slice(0,8)}).asPromise();
  t.after(async()=>{await c.dropDatabase();await c.close()});
  const db={getClient:()=>c.getClient(),collection:n=>c.db.collection(n)},col=db.collection,admin="techiebhaskar7@gmail.com",sent=[];
  let broken=false;
  const now=new Date(),names=["mail","bill","cafe","kite","note","form","desk","late"];
  await col("listings").insertMany([...names.map((d,i)=>({domain:d+".test",name:d,contactEmail:"hi@"+d+".test",scannedAt:now,offers:i?["Forms"]:["Email marketing"],needs:i?["Email marketing"]:["Payments"]})),
    {domain:"nomatch.test",name:"nomatch",scannedAt:now,needs:["SEO"]},{domain:"alone.test",name:"alone",scannedAt:now,needs:["Email marketing"]},
    ...["s1","s2","s3","s4"].map(d=>({domain:d+".test",name:d,scannedAt:now,offers:["Email marketing"],needs:[]}))]);
  const own=[...names,"nomatch","s1","s2","s3","s4"].map(d=>({_id:"me@"+d+".test",domains:[d+".test"],verifiedAt:now}));
  await col("founders").insertMany([...own,{_id:admin,domains:[],verifiedAt:now},{_id:"fake@x.test",domains:["mail.test"],verifiedAt:now}]);
  const alerts=installMessageAlerts({db,sender:"S <u@x.test>",mail:{sendMail:async m=>{if(broken)throw Object.assign(new Error(),{code:"EAUTH"});sent.push(m)}}});
  const app=express(),wrap=f=>(q,r,n)=>f(q,r,n).catch(n);
  installPreferences(app,{users:()=>col("founders"),talks:()=>col("conversations"),wrap});
  app.use(express.json(),(q,r,n)=>{col("founders").findOne({_id:q.get("actor")||""}).then(u=>{q.founder=u;n()},n)});
  await installConversations(app,{db,permitted:async()=>true,wrap,fail:(r,error,s=400)=>r.status(s).json({error}),alert:alerts.alert});
  const server=app.listen(0,"127.0.0.1");await new Promise(r=>server.once("listening",r));t.after(()=>server.close());
  const root="http://127.0.0.1:"+server.address().port,all=[];
  const raw=async(who,path,body)=>{
    const r=await fetch(root+"/api/discovery/"+path,{method:body?"POST":"GET",headers:{actor:who.includes("@")?who:"me@"+who+".test","content-type":"application/json"},body:body&&JSON.stringify(body)});
    const data=await r.json();if(!path.startsWith("admin"))all.push(JSON.stringify(data));return {status:r.status,data};
  };
  const call=async(who,path,status,body)=>{const r=await raw(who,path,body);assert.equal(r.status,status,who+" "+path+" "+JSON.stringify(r.data));return r.data};
  const body="I can send your invoice reminders for you.",ask=(who,to,status=200,extra={})=>call(who,"messages/request",status,{domain:to+".test",body,...extra});
  const name=(who,displayName)=>col("founders").updateOne({_id:who.includes("@")?who:"me@"+who+".test"},displayName?{$set:{displayName}}:{$unset:{displayName:""}});
  for(const who of ["mail","fake@x.test","s1","s2","s3","s4"])await name(who,"Ravi");

  await call("x@x.test","messages",401);
  // Who may send, and to whom
  await ask("fake@x.test","bill",403);
  await ask("mail","nomatch",403);await ask("mail","alone",409);await ask("mail","mail",404);await ask("mail","gone",404);
  await ask("mail","bill",400,{body:"Hi"});await ask("mail","bill",400,{body:"x".repeat(301)});await name("mail");await ask("mail","bill",400,{name:"Typed"});await name("mail","Ravi");
  const {id,left}=await ask("mail","bill");
  assert.equal(left,4);
  await ask("mail","bill",409);
  const near=(who,domain,status=200)=>call(who,"messages/with?from="+who+".test&domain="+domain+".test",status);
  const sentOne=await near("mail","bill");assert.deepEqual([sentOne.talk.state,sentOne.talk.incoming,sentOne.left,sentOne.joined],["waiting",false,4,true]);
  assert.ok((await near("bill","mail")).talk.incoming);
  assert.equal((await near("mail","alone")).joined,false);assert.deepEqual((await near("mail","nomatch")).need,[]);
  assert.deepEqual(await near("mail","mail"),{need:[]});await call("cafe","messages/with?from=mail.test&domain=bill.test",403);
  // Before a yes: one note only, and no stranger gets in
  const send=(who,status=200,text="Hello",kind)=>call(who,"messages/send",status,{id,body:text,kind});
  await send("mail",409);await send("cafe",404);await send("bill",400);
  for(const path of ["talk?id="+id,"talk","talk?id[$ne]=x"])await call("cafe","messages/"+path,404);
  for(const [p,b] of [["read",{}],["set",{field:"star",on:true}],["block",{on:true}],["report",{reason:"Spam"}]])await call("cafe","messages/"+p,404,{id,...b});
  await call("bill","messages/answer",404,{id,yes:true}).catch(e=>{if(!(e instanceof SyntaxError))throw e});
  assert.equal((await call("bill","messages/unread",200)).count,1);
  // A request sends no email of its own: it waits for the daily one. One planned by an older version is dropped
  const min=60000,start=Date.now();
  await alerts.sendDue(start+3*min);assert.equal(sent.length,0);
  await col("conversations").updateOne({_id:id},{$set:{"sides.1.mailDue":new Date(start)}});
  await alerts.sendDue(start+3*min);assert.equal(sent.length,0);
  assert.ok(!(await col("conversations").findOne({_id:id})).sides[1].mailDue);
  // Reading shows the sender a read mark, and they still can't write again
  await call("bill","messages/read",200,{id});
  let talk=await call("mail","messages/talk?id="+id,200);
  assert.ok(talk.state==="waiting"&&talk.messages[0].readAt);assert.ok((await call("mail","messages",200)).rows[0].last.read);await send("mail",409);
  // The first reply opens the conversation for both
  await name("bill","Sara");await send("bill",200,"Yes, tell me more");
  await alerts.sendDue(start+3*min);assert.deepEqual(sent.splice(0).map(m=>[m.to,m.subject]),[["me@mail.test","Sara replied to your request"]]);
  talk=await call("mail","messages/talk?id="+id,200);
  assert.deepEqual([talk.state,talk.with.name,talk.unread,talk.messages.map(m=>m.kind).join()],["open","Sara",1,"text,text"]);
  // Three in a row, even when sent together
  await call("mail","messages/read",200,{id});
  const burst=await Promise.all([1,2,3,4,5].map(n=>raw("mail","messages/send",{id,body:"Message "+n})));
  assert.deepEqual(burst.map(r=>r.status).sort(),[200,200,200,409,409]);
  talk=await call("mail","messages/talk?id="+id,200);
  assert.ok(talk.locked&&talk.messages.length===5&&!talk.messages.at(-1).readAt);
  const box=(await call("bill","messages",200)).rows[0];
  assert.deepEqual([box.unread,box.locked,box.last.mine],[3,false,false]);
  // One email for the three, and the sender already read the yes, so none for them
  await alerts.sendDue(start+min);assert.equal(sent.length,0);
  broken=true;await alerts.sendDue(start+3*min);broken=false;assert.equal(sent.length,0);
  await Promise.all([alerts.sendDue(start+15*min),alerts.sendDue(start+15*min)]);
  assert.deepEqual(sent.map(m=>[m.to,m.subject]),[["me@bill.test","Ravi sent you 3 messages"]]);assert.ok(sent[0].text.includes("Message 1"));
  assert.ok(sent[0].text.includes("tab=messages&chat="+id));
  // Read marks show only to the writer
  await call("bill","messages/read",200,{id});
  talk=await call("mail","messages/talk?id="+id,200);assert.ok(talk.messages.at(-1).readAt);
  assert.ok((await call("mail","messages",200)).rows[0].last.read);
  assert.ok((await call("bill","messages/talk?id="+id,200)).messages.filter(m=>!m.mine).every(m=>!m.readAt));
  // A reply unlocks. Emails leave only when shared
  await send("bill",200,"Yes please");await send("mail");
  assert.ok(!all.some(s=>/me@|hi@/.test(s)),"an email leaked");
  await send("bill",200,"Two");await send("bill",200,"Three");
  for(const bad of [""," ","x".repeat(2001)])await send("bill",400,bad);
  await call("bill","messages/send",400,{id,body:"x",images:["a"]});
  // Personal settings stay personal
  for(const field of ["star","muted","archived"])await call("mail","messages/set",200,{id,field,on:true});
  const own1=(await call("mail","messages",200)).rows[0],own2=(await call("bill","messages",200)).rows[0];
  assert.deepEqual([own1.star,own1.muted,own1.archived,own2.star,own2.muted,own2.archived],[true,true,true,false,false,false]);
  assert.equal((await call("mail","messages/unread",200)).count,0);
  await call("mail","messages/set",400,{id,field:"email",on:true});await call("mail","messages/set",400,{id,field:"unread",on:true});
  // Muting stops emails. The email links work and belong to one person
  const before=sent.length;await alerts.sendDue(start+200*min);
  assert.ok(!sent.slice(before).some(m=>m.to==="me@mail.test"));
  const mute=new URL(sent[0].text.match(/Mute this conversation: (\S+)/)[1]),visit=(u,method="GET")=>fetch(root+u.pathname+u.search,{method});
  assert.equal((await visit(mute)).status,200);assert.ok(!(await call("bill","messages",200)).rows[0].muted);
  assert.equal((await visit(mute,"POST")).status,200);assert.ok((await call("bill","messages",200)).rows[0].muted);
  const other=new URL(mute);other.searchParams.set("k",randomUUID());assert.equal((await visit(other)).status,404);
  await visit(new URL(sent[0].text.match(/messages: (\S+)/)[1]),"POST");
  assert.equal((await col("founders").findOne({_id:"me@bill.test"})).messageEmails,false);
  // Admin sees nothing until a report, and nothing written after it
  await call("bill","admin/messages",403);
  assert.equal((await call(admin,"admin/messages",200)).rows.length,0);
  await call("bill","messages/report",400,{id,reason:"Other"});await call("bill","messages/report",200,{id,reason:"Spam"});
  await new Promise(r=>setTimeout(r,20));await send("mail",200,"After the report");
  const [report]=(await call(admin,"admin/messages",200)).rows;
  assert.ok(report.messages.length>5&&!report.messages.some(m=>m.body==="After the report"));
  await call(admin,"admin/messages",200,{id,action:"messaging",email:"me@mail.test",on:false});await send("mail",403);
  await call(admin,"admin/messages",200,{id,action:"messaging",email:"me@mail.test",on:true});
  await call(admin,"admin/messages",200,{id,action:"dismiss"});assert.equal((await call(admin,"admin/messages",200)).rows.length,0);
  await call(admin,"admin/messages",404,{id,action:"close"});
  // Blocking is silent and only the blocker can undo it
  await call("bill","messages/block",200,{id,on:true});await send("mail",409);await send("bill",409);
  assert.equal((await call("mail","messages",200)).rows[0].state,"closed");
  await call("mail","messages/block",200,{id,on:false});await send("mail",409);
  await call("bill","messages/block",200,{id,on:false});await send("bill");
  // Five a month, even when sent together
  const many=await Promise.all(["cafe","kite","note","form","desk","late"].map(d=>raw("mail","messages/request",{domain:d+".test",body})));
  assert.deepEqual(many.map(r=>r.status).sort(),[200,200,200,200,409,409]);
  assert.equal((await call("mail","messages",200)).left,0);
  // At most three a week reach one founder, and a refused one costs nothing
  await col("conversations").deleteMany({});
  const crowd=await Promise.all(["s1","s2","s3","s4"].map(d=>raw(d,"messages/request",{domain:"bill.test",body,name:"Sam"})));
  assert.deepEqual(crowd.map(r=>r.status).sort(),[200,200,200,409]);
  const refused="s"+(crowd.findIndex(r=>r.status===409)+1);
  assert.equal((await call(refused,"messages",200)).left,5);
  // Needs come only from reading the website: nobody is asked, and nothing else is shown
  for(const method of ["GET","POST"])assert.equal((await fetch(root+"/api/discovery/messages/wants",{method,headers:{actor:"me@bill.test"}})).status,404);
  await col("listings").updateOne({domain:"bill.test"},{$set:{needs:[]}});await col("conversations").deleteMany({});await ask("mail","bill",403);
});
