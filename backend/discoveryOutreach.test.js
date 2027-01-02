import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import nodemailer from 'nodemailer';
import dns from 'node:dns';
import mongoose from 'mongoose';
import {randomUUID} from 'node:crypto';

test("admin campaign queue without delivery",{skip:!process.env.TEST_MONGO_URI},async t=>{
  const prefix="test"+randomUUID().replaceAll("-","")+"_";
  const plural=mongoose.pluralize();
  mongoose.pluralize(name=>prefix+plural(name));
  const {installOutreach}=await import('./services/discoveryOutreach.js');
  const {OutreachMailbox,OutreachLead}=await import('./models/Outreach.js');
  await mongoose.connect(process.env.TEST_MONGO_URI,{dbName:"SolosaasDiscovery",autoIndex:false,autoCreate:false});
  const app=express();
  app.use(express.json(),(req,res,next)=>{
    if(req.headers.test)req.founder={_id:"techiebhaskar7@gmail.com",verifiedAt:new Date()};
    next()
  });
  const server=app.listen(0,"127.0.0.1");
  t.after(async()=>{
    server.close();
    for(const model of Object.values(mongoose.models)){
      if(model.collection.name.startsWith(prefix))await model.collection.drop().catch(e=>{if(e.code!==26)throw e});
    }
    mongoose.pluralize(plural);
    await mongoose.disconnect()
  });
  assert.ok(OutreachLead.collection.name.startsWith(prefix));
  await installOutreach(app);
  const url="http://127.0.0.1:"+server.address().port+"/api/discovery/admin/outreach/";
  assert.equal((await fetch(url+'mailboxes')).status,403);
  async function call(path,body,method=body?"POST":"GET"){
    const r=await fetch(url+path,{method,headers:{test:'1','Content-Type':'application/json'},body:JSON.stringify(body)});
    const data=await r.json();
    assert.ok(r.ok,path+" "+data.error);
    return data
  }
  const {campaign}=await call("campaigns",{name:"Demo"});
  const messages=[];
  t.mock.method(nodemailer,"createTransport",()=>({
    verify:async()=>true,
    sendMail:async message=>{
      messages.push(message);
      return {messageId:"<mock-"+messages.length+"@example.org>"};
    }
  }));
  const lookup=dns.lookup;
  t.mock.method(dns,"lookup",(host,options,cb)=>host==="smtp.example.org"
    ? cb(null,[{address:"1.1.1.1",family:4}])
    : lookup(host,options,cb));
  const {mailbox}=await call("mailboxes",{email:"demo@example.org",smtpHost:"smtp.example.org",smtpPort:465,password:randomUUID()});
  const mb=await OutreachMailbox.findById(mailbox._id);
  assert.ok(mb.pass.codeEnc);
  assert.ok(!mailbox.pass);
  const {mailboxes}=await call("mailboxes");
  assert.equal(mailboxes.length,1);
  assert.ok(!mailboxes[0].pass);
  const lead=await OutreachLead.create({website:"https://example.org",email:"test@example.org",domain:"example.org",subject:"Test",body:"Draft",status:"draft",campaign:campaign._id});
  await call("leads/"+lead.id+"/approve",{});
  assert.equal((await call("send",{campaign:campaign._id,spreadHours:2,mailboxes:[mb.id]})).scheduled,1);
  const other=await OutreachLead.create({website:"https://example.net",domain:"example.net",email:"other@example.net",status:"approved",body:"Test",subject:"Hello"});
  assert.equal((await call("unschedule-all",{campaign:"none"})).moved,0);
  assert.equal((await call("unschedule-all",{campaign:campaign._id})).moved,1);
  assert.equal((await call("send",{campaign:"none",spreadHours:1,mailboxes:[mb.id]})).scheduled,1);
  assert.equal((await OutreachLead.findById(lead.id)).status,"approved");
  assert.equal((await OutreachLead.findById(other.id)).status,"scheduled");
  await call("mailboxes/"+mb.id,{active:false},"PATCH");
  assert.equal((await OutreachLead.findById(other.id)).status,"approved");
  await call("mailboxes/"+mb.id,{active:true,dailyCap:6},"PATCH");
  assert.equal((await call("mailboxes")).mailboxes[0].dailyCap,6);
  assert.equal((await call("stats?range=7d")).perDay.length,7);
  assert.equal((await call("stats?range=28d")).perDay.length,28);
  assert.equal((await fetch(url+"stats?campaign=invalid",{headers:{test:"1"}})).status,400);
  await call("campaigns/"+campaign._id,{archived:true},"PATCH");
  assert.equal((await call("campaigns")).campaigns[0].archived,true);
  await call("optouts",{value:"test@example.org"});
  const [entry]=await call("optouts");
  await call("optouts/"+entry._id,{},"DELETE");
  assert.equal((await call("optouts")).length,0);
  const {addOptout}=await import("./services/outreach.js");
  await addOptout("gone@example.com","bounced");
  const [stuck]=await call("optouts");
  assert.equal((await fetch(url+"optouts/"+stuck._id,{method:"DELETE",headers:{test:"1"}})).status,400);
  assert.equal((await call("optouts")).length,1);
  await call("settings",{followUpEnabled:true,followUpDays:3},"PUT");
  await call("leads/"+lead.id,{subject:"Revised",body:"Founder discovery",followUpBody:"Hello again",followUpEnabled:true},"PATCH");
  await call("leads/"+lead.id+"/test",{mailboxId:mb.id,to:"qa@example.org"});
  assert.equal(messages[0].to,"qa@example.org");
  assert.equal((await OutreachLead.findById(lead.id)).status,"approved");
  await call("leads/"+lead.id+"/send-now",{mailboxId:mb.id});
  assert.equal(messages[1].subject,"Revised");
  assert.equal((await OutreachLead.findById(lead.id)).followUp.status,"pending");
  const {handleMessage,sendLeadNow}=await import("./services/outreach.js");
  await handleMessage(mb,{from:{value:[{address:lead.email}]},text:"Interested",inReplyTo:"<mock-2@example.org>"});
  assert.equal((await OutreachLead.findById(lead.id)).followUp.status,"cancelled");
  assert.equal((await call("sent")).rows[0].status,"replied");
  assert.equal((await call("sent")).rows[0].reply.yes,false);
  await handleMessage(mb,{from:{value:[{address:lead.email}]},text:"YES\n\nThanks,\nAnna",inReplyTo:"<mock-2@example.org>"});
  assert.equal((await call("sent")).rows[0].reply.yes,true);
  assert.match((await call("settings")).guidance,/reply YES or NO/);
  await call("optouts",{value:other.email});
  assert.equal((await sendLeadNow(other.id,mb.id)).status,"optout");
  assert.equal(messages.length,2);
  const {imapClient,recoverInterrupted}=await import("./services/outreach.js");
  const imap=await imapClient({email:"demo@example.org",imapHost:"smtp.example.org",imapPort:993,pass:mb.pass});
  imap.emit("error",new Error("Socket timeout"));
  imap.close();
  await OutreachLead.updateOne({_id:lead.id},{status:"researching"});
  await OutreachLead.updateOne({_id:other.id},{status:"sending"});
  await recoverInterrupted();
  assert.equal((await OutreachLead.findById(lead.id)).status,"new");
  assert.equal((await OutreachLead.findById(other.id)).status,"failed");
  await call("mailboxes/"+mb.id,{},"DELETE");
  assert.equal((await call("mailboxes")).mailboxes.length,0);
  for(const path of ['campaigns','stats','sent','settings','leads?group=review','optouts'])await call(path);
});

test("pasted emails, the listing question and short answers",async()=>{
  const {importRows,askProblems,plainAsk,quickAnswer,firstNameOf}=await import("./services/outreach.js");
  const sites=text=>importRows(text).map(r=>r.email+">"+r.site);
  assert.deepEqual(sites("a@one.ai, b@two.com;c@three.co.uk"),["a@one.ai>one.ai","b@two.com>two.com","c@three.co.uk>three.co.uk"]);
  assert.deepEqual(sites("a@one.ai\tb@two.com\nC@Three.dev\t\n\t\n"),["a@one.ai>one.ai","b@two.com>two.com","c@three.dev>three.dev"]);
  assert.deepEqual(sites("Ann <ann@one.ai>, <b@two.com>."),["ann@one.ai>one.ai","b@two.com>two.com"]);
  assert.deepEqual(sites("one.ai, ann@gmail.com\nbob@gmail.com\nhttps://two.com x@two.com"),["ann@gmail.com>one.ai","bob@gmail.com>","x@two.com>https://two.com"]);
  assert.deepEqual(importRows("bad@\njust-words").map(r=>r.email),["",""]);
  for(const source of ["Product Hunt","BetaList",""]){
    const d=plainAsk("Acme",source);
    assert.deepEqual(askProblems(d.body,{name:"Acme",source}),[]);
    assert.equal(/upvote/.test(d.body),source==="Product Hunt");
  }
  const linked=plainAsk("Acme","").body.replace("SoloSaaS","solosaas.co");
  assert.equal(askProblems(linked,{name:"Acme"}).some(p=>p.includes("link")),true);
  assert.ok(askProblems("Hello there",{name:"Acme",source:"Product Hunt"}).length>=5);
  assert.equal(askProblems(plainAsk("Acme","Product Hunt").body+" Saw it today.",{name:"Acme",source:"Product Hunt"}).length,1);
  for(const [e,n] of [["demo@a.ai",""],["dev@a.ai",""],["privacy@a.ai",""],["support@a.ai",""],["anna@a.ai","Anna"]])assert.equal(firstNameOf(e),n);
  for(const t of ["YES","Yes please!\n\nAnna","Sure, go ahead","ok"])assert.equal(quickAnswer(t),"yes",t);
  for(const t of ["NO\n\nBest,\nAnna","No, thanks.","no thank you\nSent from my iPhone"])assert.equal(quickAnswer(t),"no",t);
  for(const t of ["No idea what this is, tell me more","Yes, but is it free?","What is SoloSaaS?",""])assert.equal(quickAnswer(t),"",t);
});

test("a bounced address is never emailed again",{skip:!process.env.TEST_MONGO_URI},async t=>{
  const prefix="test"+randomUUID().replaceAll("-","")+"_";
  const dbName=prefix.slice(0,20);
  const {OutreachMailbox,OutreachLead,OutreachOptout,OutreachSettings}=await import("./models/Outreach.js");
  const {addressRefused,handleMessage,importLeads,neverEmail,resendCandidates,sendDue,sendLeadNow,sealPassword}=await import("./services/outreach.js");
  await mongoose.connect(process.env.TEST_MONGO_URI,{dbName,autoIndex:false,autoCreate:false});
  t.after(async()=>{await mongoose.connection.dropDatabase();await mongoose.disconnect()});
  const sent=[];
  let refuse=null;
  t.mock.method(nodemailer,"createTransport",()=>({sendMail:async m=>{if(refuse)throw refuse;sent.push(m.to);return {messageId:`<b-${sent.length}@example.org>`}}}));
  const lookup=dns.lookup;
  t.mock.method(dns,"lookup",(host,o,cb)=>host==="smtp.example.org"?cb(null,[{address:"1.1.1.1",family:4}]):lookup(host,o,cb));
  await OutreachSettings.create({key:"main",followUpEnabled:true});
  const mb=await OutreachMailbox.create({email:"me@example.org",smtpHost:"smtp.example.org",smtpPort:465,pass:sealPassword("x"),active:true,dailyCap:40,startedAt:new Date(0),imapCheckedAt:new Date()});
  const past=new Date(Date.now()-1000);
  const add=(name,more={})=>OutreachLead.create({website:`https://${name}.com`,domain:`${name}.com`,email:`hi@${name}.com`,subject:"Hello",body:"Hi",status:"sent",mailbox:mb._id,messageId:`<${name}@example.org>`,sentAt:past,followUp:{enabled:true,body:"Again",status:"pending",dueAt:past},...more});
  const now=id=>OutreachLead.findById(id).lean();
  const daemon={value:[{address:"mailer-daemon@example.org"}],text:"mailer-daemon@example.org"};

  // A late-delivery notice is not a bounce; the real one is.
  const a=await add("alpha");
  await handleMessage(mb,{from:daemon,subject:"Delivery Status Notification (Delay)",text:"Final-Recipient: rfc822; hi@alpha.com\nAction: delayed"});
  assert.equal(await neverEmail(a.email),"");
  await handleMessage(mb,{from:daemon,subject:"Undelivered",text:"Sorry.",attachments:[{contentType:"message/delivery-status",content:Buffer.from("Final-Recipient: rfc822; hi@alpha.com\nAction: failed\nStatus: 5.1.1")}]});
  assert.equal((await now(a._id)).status,"bounced");
  assert.equal(await neverEmail("HI@alpha.com"),"bounced");
  await sendDue();
  assert.deepEqual(sent,[]);
  assert.equal((await resendCandidates({mailboxId:new mongoose.Types.ObjectId()})).length,0);

  // Even with the old lead gone, a new campaign can't add it, and a queued copy isn't sent.
  await OutreachLead.deleteMany({});
  const again=await importLeads("hi@alpha.com","test");
  assert.equal(again.added,0);
  assert.match(again.skipped[0].why,/Bounced before/);
  const copy=await add("alpha",{status:"approved",followUp:{status:"none"}});
  assert.equal((await sendLeadNow(copy._id,mb._id)).status,"optout");
  const late=await add("alpha");
  await sendDue();
  assert.equal((await now(late._id)).followUp.status,"cancelled");
  assert.deepEqual(sent,[]);

  // Refused while sending: blocked at once, for first emails and follow-ups. Sending limits are not the address's fault.
  refuse=Object.assign(new Error("x"),{responseCode:550,command:"RCPT TO",response:"550 5.1.1 User unknown"});
  const b=await add("beta",{status:"approved",followUp:{status:"none"}}),c=await add("gamma");
  assert.equal((await sendLeadNow(b._id,mb._id)).status,"bounced");
  await sendDue();
  assert.equal((await now(c._id)).status,"bounced");
  assert.equal(await neverEmail(b.email),"bounced");
  assert.equal(await neverEmail(c.email),"bounced");
  assert.equal(addressRefused({responseCode:550,command:"RCPT TO",response:"550 5.4.6 Unusual sending activity detected"}),false);
  assert.equal(addressRefused({responseCode:535,response:"535 Authentication failed"}),false);
  assert.equal(addressRefused({responseCode:450,command:"RCPT TO",response:"450 mailbox unavailable"}),false);
  refuse=null;

  // Follow-ups wait while the inbox can't be read, and go out once it can.
  const d=await add("delta");
  await OutreachMailbox.updateOne({_id:mb._id},{imapCheckedAt:new Date(Date.now()-3*3600e3)});
  await sendDue();
  assert.deepEqual(sent,[]);
  assert.match((await OutreachMailbox.findById(mb._id)).lastError,/Follow-ups are waiting/);
  await OutreachMailbox.updateOne({_id:mb._id},{imapCheckedAt:new Date()});
  await OutreachLead.updateOne({_id:d._id},{"followUp.dueAt":past});
  await sendDue();
  assert.deepEqual(sent,["hi@delta.com"]);

  // Direct email bounces count too, and a bounce replaces an earlier, removable reason.
  await mongoose.connection.collection("founderOutreach").insertOne({email:"hi@epsilon.com",state:"Sent",messageId:"<direct@example.org>",mailbox:mb._id});
  await OutreachOptout.create({email:"hi@epsilon.com",domain:"epsilon.com",reason:"added by admin"});
  mongoose.connection.name="SolosaasDiscovery"; // Only the name: direct emails exist on SoloSaaS alone. The data stays in the test database.
  await handleMessage(mb,{from:daemon,subject:"Undelivered",text:"Final-Recipient: rfc822; hi@epsilon.com\nAction: failed"});
  mongoose.connection.name=dbName;
  assert.equal(await neverEmail("hi@epsilon.com"),"bounced");
});
