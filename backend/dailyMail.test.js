import test from "node:test";
import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";
import express from "express";
import mongoose from "mongoose";
import {dailyEmail,hint,installDailyMail,localTime} from "./services/dailyMail.js";
import {timezoneFor} from "./services/productAnalytics.js";
import {installPreferences} from "./services/communityNotify.js";

test("9 AM follows the founder's own clock, also when clocks change",()=>{
  const at=(zone,iso)=>{const t=localTime(zone,Date.parse(iso));return t.date+" "+t.hour+":"+t.minute};
  assert.equal(at("Asia/Kolkata","2027-01-05T03:30:00Z"),"2027-01-05 9:0");
  assert.equal(at("America/New_York","2027-01-05T14:00:00Z"),"2027-01-05 9:0");
  assert.equal(at("America/New_York","2027-07-05T13:00:00Z"),"2027-07-05 9:0");
  assert.equal(at("Pacific/Auckland","2027-01-04T20:00:00Z"),"2027-01-05 9:0");
  assert.equal(at("Asia/Kolkata","2027-01-04T18:30:00Z"),"2027-01-05 0:0");
  for(const zone of [null,"","No/Where"])assert.equal(at(zone,"2027-01-05T09:00:00Z"),"2027-01-05 9:0");
  assert.equal(timezoneFor("127.0.0.1"),"");assert.match(timezoneFor("::ffff:49.37.0.1"),/^Asia\//);
});
test("The daily email leaves out empty cards, counts well and escapes what founders write",()=>{
  const links={needLink:"https://solosaas.co/?a=1&tab=demand",requestLink:"https://solosaas.co/?tab=messages",stop:"https://solosaas.co/stop"},own="Tesser";
  const need=n=>({name:n,about:"Tool",need:"Hosting"}),ask=n=>({name:n,product:"Mail",body:"Hello there"});
  const both=dailyEmail({...links,own,name:"Sam",needs:["A","B","C"].map(need),needCount:5,requests:[ask("Ravi"),ask("Nia")],requestCount:2});
  assert.equal(both.subject,"5 new leads and 2 requests for Tesser");
  for(const s of ["Good morning, Sam","And 2 more on SoloSaaS","See all 5 leads","Read all 2 requests","2 founders want to help you","a=1&amp;tab=demand"])assert.ok(both.html.includes(s),s);
  const one=dailyEmail({...links,own,needs:[need("A")],needCount:1});
  assert.equal(one.subject,"A may need Tesser");
  assert.ok(!/Requests for you|want.? to help|more on SoloSaaS/i.test(one.html+one.text)&&one.html.includes(">Good morning<"));
  const only=dailyEmail({...links,own,requests:[ask("Ravi")],requestCount:1});
  assert.equal(only.subject,"Mail wants to help Tesser");assert.ok(!/may need|Who needs you/i.test(only.html+only.text));
  const bad=dailyEmail({...links,own:"T\r\nBcc: a@b.c",name:"<i>x",needs:[need("<script>x</script>")],needCount:1,requests:[{name:"<b>R",product:"<u>M",body:"<img src=x> https://bad.example/a"}],requestCount:1});
  assert.ok(!/[\r\n]/.test(bad.subject)&&!/<script>|<i>x|<b>R|<u>M|<img src=x|bad\.example/.test(bad.html));
});
test("The daily email shows only the start of a request",()=>{
  assert.equal(hint("Hey,\n\nI can actually help you host your tool completely free."),"I can actually help you host…");
  assert.equal(hint("Hi Sam, your help pages could answer most questions."),"Your help pages could…");
  for(const s of ["Hey","Hello there","We can host it","x".repeat(300),"Hi, we help.","🙂🙂🙂🙂"])assert.ok(hint(s).endsWith("…")&&[...hint(s)].length<=33&&!s.startsWith(hint(s)),s);
  const secret="We can host your whole product for free, and here is the best part: SECRET";
  const mail=dailyEmail({own:"T",requests:[{name:"R",product:"M",body:secret}],requestCount:1,needLink:"n",requestLink:"r",stop:"s"});
  assert.ok(!(mail.subject+mail.html+mail.text).includes("SECRET")&&!(mail.html+mail.text).includes("best part"));
});
test("One daily email, at 9 AM local time, with new items only",{skip:!process.env.TEST_MONGO_URI},async t=>{
  const c=await mongoose.createConnection(process.env.TEST_MONGO_URI,{dbName:"daily_test_"+randomUUID().slice(0,8)}).asPromise();
  t.after(async()=>{await c.dropDatabase();await c.close()});
  const db={collection:n=>c.db.collection(n)},col=db.collection,sent=[];let broken=false;
  const at=s=>Date.parse("2027-01-"+s+":00Z"),old=new Date(at("01T00:00")),Z="Asia/Kolkata"; // 9 AM in India is 03:30 UTC
  const L=(d,offers,needs,createdAt=old,extra={})=>({domain:d+".test",name:d,tagline:"About "+d,scannedAt:createdAt,createdAt,offers,needs,...extra});
  await col("listings").insertMany([L("host",["Hosting"],[]),L("ny",["Hosting"],[]),L("lone",["Nothing"],[]),L("off",["Hosting"],[]),L("late",["Hosting"],[]),L("other",["Hosting"],[]),
    L("a",[],["Hosting","SEO"]),L("b",[],["Hosting"]),L("nope",[],["SEO"]),{...L("unscanned",[],["Hosting"]),scannedAt:undefined}].map(({scannedAt,...l})=>scannedAt?{...l,scannedAt}:l));
  const F=(d,timezone,extra={})=>({_id:"me@"+d+".test",domains:[d+".test"],verifiedAt:old,displayName:d,...(timezone?{timezone}:{}),...extra});
  await col("founders").insertMany([F("host",Z),F("ny","America/New_York"),F("lone",Z),F("off",Z,{dailyEmails:false}),F("late",Z,{verifiedAt:new Date(at("05T05:00"))}),
    {_id:"fake@x.test",domains:["other.test"],verifiedAt:old,timezone:Z},{_id:"empty@x.test",domains:[],verifiedAt:old,timezone:Z}]);
  const make=()=>installDailyMail({db,sender:"S <u@x.test>",mail:{sendMail:async m=>{if(broken)throw Object.assign(new Error(),{code:"EAUTH"});sent.push(m)}}});
  const daily=await make(),twin=await make(),take=()=>sent.splice(0).map(m=>m.to.slice(3,-5)+": "+m.subject).sort();
  const listing=async d=>(await col("listings").findOne({domain:d+".test"}))._id;
  const request=async(from,to,when,extra={})=>{
    const id=randomUUID();
    await col("conversations").insertOne({_id:id,sides:[{email:"me@"+from+".test",listing:await listing(from),product:from,unread:0},{email:"me@"+to+".test",listing:await listing(to),product:to,unread:1,...extra}],state:"waiting",at:new Date(at(when))});
    await col("messages").insertOne({talk:id,email:"me@"+from+".test",kind:"text",body:"We can host it",at:new Date(at(when))});return id;
  };
  await daily.sendDue(at("05T03:29"));assert.deepEqual(take(),[]);
  // Two servers at once, and again later that morning: still one email. Everyone so far is in the first one
  await Promise.all([daily.sendDue(at("05T03:30")),twin.sendDue(at("05T03:30"))]);
  assert.ok(sent[0].text.includes("discover=host.test&tab=demand")&&sent[0].headers["List-Unsubscribe"].includes("&k=daily"));
  const stop=new URL(sent[0].headers["List-Unsubscribe"].slice(1,-1));
  assert.deepEqual(take(),["host: 2 new leads for host"]);
  await daily.sendDue(at("05T04:30"));await daily.sendDue(at("05T06:00"));assert.deepEqual(take(),[]);
  // Noon in India and 9 AM in New York are different moments
  await daily.sendDue(at("05T14:00"));assert.deepEqual(take(),["ny: 2 new leads for ny"]);
  // Nothing new: no email. The founder who joined at 10:30 yesterday gets the first one today
  await daily.sendDue(at("06T03:30"));assert.deepEqual(take(),["late: 2 new leads for late"]);
  // Requests wait for the morning, and only unread, unmuted ones count
  const id=await request("ny","host","06T08:00");await request("late","lone","06T08:00",{unread:0});await request("ny","lone","06T08:00",{muted:true});
  await daily.sendDue(at("06T08:30"));assert.deepEqual(take(),[]);
  await daily.sendDue(at("07T03:31"));
  assert.ok(sent[0].text.includes("chat="+id)&&sent[0].text.includes("We can…")&&!sent[0].text.includes("We can host it"));
  assert.deepEqual(take(),["host: ny wants to help host"]);
  // A new product and a new request together. Products they already talk to are left out
  await col("listings").insertMany([L("c",[],["Hosting"],new Date(at("07T10:00"))),L("d",[],["Hosting"],new Date(at("07T10:00")))]);
  await request("host","d","07T11:00");await request("late","host","07T12:00");
  // A failed send is tried again 10 minutes later, three times at most, and never doubles
  broken=true;await daily.sendDue(at("08T03:30"));await daily.sendDue(at("08T03:35"));broken=false;
  await daily.sendDue(at("08T03:38"));assert.deepEqual(take(),[]);
  await daily.sendDue(at("08T03:41"));await daily.sendDue(at("08T03:55"));
  assert.deepEqual(take(),["host: 1 new lead and 1 request for host","late: 2 new leads for late"]);
  // Three failures: it gives up for the day, and the items are still new tomorrow
  await col("listings").insertOne(L("e",[],["Hosting"],new Date(at("08T10:00"))));
  broken=true;for(const m of ["30","41","52"])await daily.sendDue(at("09T03:"+m));broken=false;
  for(const m of ["04:10","05:00"])await daily.sendDue(at("09T"+m));assert.deepEqual(take(),[]);
  await daily.sendDue(at("10T05:59"));assert.deepEqual(take(),["host: e may need host","late: e may need late"]);
  // The server was down all morning: wait for the next day. A new timezone never brings a second email the same day
  await col("listings").insertOne(L("f",[],["Hosting"],new Date(at("10T10:00"))));
  await daily.sendDue(at("11T06:31"));assert.deepEqual(take(),[]);
  await daily.sendDue(at("12T03:30"));assert.equal(take().length,2);
  await col("listings").insertOne(L("g",[],["Hosting"],new Date(at("12T05:00"))));
  await col("founders").updateOne({_id:"me@host.test"},{$set:{timezone:"America/New_York"}});
  await daily.sendDue(at("12T14:00"));assert.deepEqual(take(),["ny: 7 new leads for ny".replace("7",String(5))]);
  // The link in the email stops it, opening the link alone doesn't, and it can be turned back on
  const app=express();installPreferences(app,{users:()=>col("founders"),talks:()=>col("conversations"),wrap:f=>(q,r,n)=>f(q,r,n).catch(n)});
  const server=app.listen(0,"127.0.0.1");await new Promise(r=>server.once("listening",r));t.after(()=>server.close());
  const visit=async(method,x="")=>(await fetch("http://127.0.0.1:"+server.address().port+stop.pathname+stop.search+x,{method})).text(),on=async()=>(await col("founders").findOne({_id:"me@host.test"})).dailyEmails;
  assert.match(await visit("GET"),/Stop the daily email\?/);assert.equal(await on(),undefined);
  await visit("POST");assert.equal(await on(),false);assert.equal((await col("founders").findOne({_id:"me@host.test"})).messageEmails,undefined);
  await daily.sendDue(at("13T14:00"));assert.ok(!take().some(s=>s.startsWith("host")));
  await visit("POST","&on=1");assert.equal(await on(),true);
  await daily.sendDue(at("14T14:00"));assert.deepEqual(take(),["host: g may need host"]);
});
