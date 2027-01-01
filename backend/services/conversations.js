import {randomUUID} from "node:crypto";
import {isAdmin} from "./discoveryAdmin.js";
import {ownersOf,isOwner} from "./ownership.js";
import {transaction} from "./adPayments.js";
import {cleanName} from "./community.js";
import {createLive} from "./live.js";
import {installMessageImages,IMAGES} from "./messageImages.js";

const base="/api/discovery/messages",day=86400000;
export const MONTHLY=5,WEEKLY=3,NOTE=300,LONGEST=2000,ROW=3;
const text=(value,max)=>typeof value==="string"?value.replace(/\r\n?/g,"\n").replace(/\n{3,}/g,"\n\n").trim().slice(0,max+1):"";
const monthStart=(now=new Date())=>new Date(Date.UTC(now.getUTCFullYear(),now.getUTCMonth(),1));
const both=(a,b)=>(a||[]).filter(x=>b?.includes(x));
const reasons=["Spam","Rude or threatening","Scam or unsafe link","Something else"];
class Refused extends Error{constructor(message,status=400){super(message);this.status=status}}

/**
 * Requests and private conversations. One conversation per pair of products: `sides[0]` sent the request, `sides[1]` received it.
 * state: waiting → open or declined. `blocked` and `closed` can follow any of them.
 * Emails never leave the server. Founders can write their own in a message.
 */
export async function installConversations(app,{db,wrap,fail,permitted,alert=()=>{},live=createLive(),store=null}){
  const users=db.collection("founders"),listings=db.collection("listings");
  const talks=db.collection("conversations"),messages=db.collection("messages");
  await talks.createIndex({pair:1},{unique:true});
  await talks.createIndex({"sides.email":1,lastAt:-1});
  await talks.createIndex({"sides.mailDue":1},{sparse:true});
  await messages.createIndex({talk:1,at:1});
  const refuse=(message,status)=>{throw new Refused(message,status)};
  const pictures=store&&await installMessageImages({db,store,refuse});
  if(pictures)setInterval(()=>pictures.tidy().catch(e=>console.error("Unsent images not removed",e.message)),3600000).unref();
  const route=fn=>wrap(async(req,res)=>{
    try{const answer=await fn(req,res);if(!res.headersSent&&!res.destroyed)res.json(answer||{ok:true})}
    catch(e){if(!(e instanceof Refused))throw e;fail(res,e.message,e.status)}
  });
  const sideOf=(talk,email)=>talk.sides.findIndex(s=>s.email===email);
  async function mine(req,id=req.body?.id){
    const talk=typeof id==="string"&&await talks.findOne({_id:id,"sides.email":req.founder._id});
    if(!talk)refuse("This conversation is no longer available.",404);
    const me=sideOf(talk,req.founder._id);
    return {talk,me,other:1-me};
  }
  const ownProduct=async(req,domain)=>{
    const d=domain===undefined?req.founder.domains?.[0]:domain;
    if(typeof d!=="string"||!req.founder.domains?.includes(d)||!await isOwner(db,req.founder._id,d))refuse("Add your own product first.",403);
    return listings.findOne({domain:d});
  };
  const sentThisMonth=(email,session)=>talks.countDocuments({"sides.0.email":email,at:{$gte:monthStart()}},{session});
  /** Who answers for a product: a confirmed owner who has it in their account. */
  async function contactsOf(products){
    const owners=await ownersOf(db,products);
    const people=await users.find({_id:{$in:[...new Set([...owners.values()].flatMap(s=>[...s]))]},verifiedAt:{$type:"date"}},{projection:{domains:1}}).toArray();
    return new Map(products.map(p=>[p.domain,people.find(u=>owners.get(p.domain).has(u._id)&&u.domains?.includes(p.domain))?._id]));
  }
  async function saveName(req){
    if(req.body.name===undefined)return;
    const name=cleanName(req.body.name);
    if(!name)refuse("Enter your name, 2 to 40 letters. Emails and links aren’t allowed.");
    await users.updateOne({_id:req.founder._id},{$set:{displayName:name}});
  }
  async function canWrite(req){
    const u=await users.findOne({_id:req.founder._id},{projection:{messagingOff:1}});
    if(u?.messagingOff)refuse("Messaging is turned off for your account. Write to hi@solosaas.co.",403);
  }
  /** Names, logos and needs of everyone in these conversations. */
  async function cast(list){
    const sides=list.flatMap(t=>t.sides);
    const [products,people]=await Promise.all([
      listings.find({_id:{$in:sides.map(s=>s.listing)}},{projection:{domain:1,name:1,tagline:1,category:1,logoUrl:1,updatedAt:1}}).toArray(),
      users.find({_id:{$in:sides.map(s=>s.email)}},{projection:{displayName:1}}).toArray()]);
    const byId=new Map(products.map(p=>[String(p._id),p])),names=new Map(people.map(u=>[u._id,u.displayName]));
    return side=>{
      const p=byId.get(String(side.listing));
      return {name:names.get(side.email)||"",product:p?{domain:p.domain,name:p.name||p.domain,tagline:p.tagline||p.category||"",logoUrl:p.logoUrl,updatedAt:p.updatedAt}:{name:side.product,tagline:"",gone:true}};
    };
  }
  /** What one founder may know about a conversation. Being blocked is never announced. */
  function view(talk,email,who){
    const me=sideOf(talk,email),side=talk.sides[me],them=who(talk.sides[1-me]),iBlocked=talk.state==="blocked"&&talk.blockedBy===email;
    const state=talk.state!=="blocked"?talk.state:iBlocked?"blocked":talk.was==="waiting"?"waiting":"closed";
    const run=talk.run?.side===me?talk.run.count:0;
    return {id:talk._id,state,incoming:me===1,need:talk.need,at:talk.lastAt,with:them,unread:side.unread||0,
      star:!!side.star,muted:!!side.muted,archived:!!side.archived,reported:!!talk.reports?.some(r=>r.email===email),
      last:{mine:talk.last?.email===email,kind:talk.last?.kind,body:talk.last?.body||"",images:talk.last?.images||0,read:!!talk.last?.read},
      locked:state==="open"&&run>=ROW};
  }
  const clip=s=>[...s].slice(0,120).join("");
  /** Adds one message, always later than the one before it. `guard` decides, in the same step, whether the conversation still allows it. */
  async function add(talk,me,{kind,body,images=[]},{guard={},set={},row=true}={}){
    const other=1-me,email=talk.sides[me].email,id=randomUUID();
    const saved=await transaction(db,async session=>{
      const fresh=await talks.findOneAndUpdate({_id:talk._id,...guard},[{$set:{
        ...set,lastAt:{$max:["$$NOW",{$add:["$lastAt",1]}]},last:{$literal:{email,kind,body:clip(body),images:images.length}},
        run:row?{side:me,count:{$cond:[{$eq:["$run.side",me]},{$add:["$run.count",1]},1]}}:null,
        sides:{$map:{input:{$range:[0,2]},as:"i",in:{$let:{vars:{s:{$arrayElemAt:["$sides","$$i"]}},in:{$mergeObjects:["$$s",
          {$cond:[{$eq:["$$i",other]},{unread:{$add:[{$ifNull:["$$s.unread",0]},1]},archived:false},{archived:false}]}]}}}}}
      }}],{session,returnDocument:"after",includeResultMetadata:false});
      if(fresh){
        const shown=images.length?await pictures.attach(images,{talk:talk._id,email,message:id,at:fresh.lastAt},session):null;
        await messages.insertOne({_id:id,talk:talk._id,email,kind,body,at:fresh.lastAt,...(shown?{images:shown}:{})},{session});
      }
      return fresh;
    });
    if(saved)await tell(saved,other);
    return saved;
  }
  async function unreadOf(email){
    const [n]=await talks.aggregate([{$match:{"sides.email":email,state:{$nin:["blocked","closed"]}}},{$unwind:"$sides"},
      {$match:{"sides.email":email,"sides.archived":{$ne:true}}},{$group:{_id:null,count:{$sum:{$ifNull:["$sides.unread",0]}}}}]).toArray();
    return n?.count||0;
  }
  /** Tells every open page of this founder, with their new unread count. Never fails the change itself. */
  async function push(email,event){
    if(!live.here(email))return;
    try{live.send(email,{...event,unread:await unreadOf(email)})}catch(e){console.error("Live update not sent",e.name)}
  }
  /** Shows a new request or message to the other side now, and plans the email in case they are away. */
  async function tell(talk,side){
    const {email}=talk.sides[side],them=talk.sides[1-side];
    try{await alert(talk,side)}catch(e){console.error("Message alert not queued",e.name)}
    if(!live.here(email))return;
    const from=await users.findOne({_id:them.email},{projection:{displayName:1}}).catch(()=>null);
    await push(email,{type:"news",id:talk._id,state:talk.state,kind:talk.state==="waiting"?"request":talk.last.kind,from:[from?.displayName,them.product].filter(Boolean).join(" · "),
      text:["waiting","open"].includes(talk.state)&&talk.last.kind==="text"?talk.last.body:""});
  }
  const posts=async(talk,email)=>(await messages.find({talk:talk._id}).sort({at:-1}).limit(300).toArray()).reverse()
    .map(m=>({id:m._id,mine:m.email===email,kind:m.kind,body:m.body,at:m.at,...(m.images?{images:m.images}:{}),...(m.email===email&&m.readAt?{readAt:m.readAt}:{})}));
  const whole=async(talk,email)=>({...view(talk,email,await cast([talk])),pictures:!!pictures,messages:await posts(talk,email)});

  app.use(base,(req,res,next)=>req.founder?.verifiedAt?next():fail(res,"Please log in.",401));
  const list=email=>talks.find({"sides.email":email}).sort({lastAt:-1}).limit(200).toArray();
  app.get(base,route(async req=>{
    const all=await list(req.founder._id),who=await cast(all);
    const me=await users.findOne({_id:req.founder._id},{projection:{displayName:1}});
    return {rows:all.map(t=>view(t,req.founder._id,who)),name:me?.displayName||"",left:Math.max(0,MONTHLY-await sentThisMonth(req.founder._id))};
  }));
  app.get(base+"/unread",route(async req=>{
    return {count:await unreadOf(req.founder._id)};
  }));
  app.get(base+"/live",wrap(async(req,res)=>{
    const unread=await unreadOf(req.founder._id);
    if(!res.destroyed&&!live.open(req.founder._id,res,{type:"ready",unread}))fail(res,"Too many open pages.",429);
  }));
  /** Nothing is stored. It reaches the other founder only while you may write to them. */
  app.post(base+"/typing",route(async req=>{
    const {talk,me,other}=await mine(req);
    if(talk.state==="open"&&!(talk.run?.side===me&&talk.run.count>=ROW))live.send(talk.sides[other].email,{type:"typing",id:talk._id});
  }));
  app.get(base+"/talk",route(async req=>{
    const {talk}=await mine(req,req.query.id);
    return whole(talk,req.founder._id);
  }));
  /** Marks everything as read and returns the conversation. `seen` says whether anything was new. */
  app.post(base+"/read",route(async req=>{
    const {talk,me,other}=await mine(req),now=new Date(),seen=talk.sides[me].unread>0;
    if(!seen)return whole(talk,req.founder._id);
    await messages.updateMany({talk:talk._id,email:{$ne:req.founder._id},readAt:{$exists:false},at:{$lte:talk.lastAt}},{$set:{readAt:now}});
    // A message that arrived meanwhile stays unread.
    await talks.updateOne({_id:talk._id,lastAt:talk.lastAt},{$set:{["sides."+me+".unread"]:0,...(talk.last?.email!==req.founder._id?{"last.read":true}:{})}});
    if(talk.state!=="blocked")live.send(talk.sides[other].email,{type:"read",id:talk._id,at:now});
    await push(req.founder._id,{type:"count"});
    return {...await whole(await talks.findOne({_id:talk._id}),req.founder._id),seen};
  }));

  app.post(base+"/request",route(async req=>{
    const note=text(req.body.body,NOTE),email=req.founder._id;
    if([...note].length<20)refuse("Write at least 20 characters about how you can help.");
    if([...note].length>NOTE)refuse("Keep your note to "+NOTE+" characters.");
    if(!await permitted("request:"+email,20,3600000))refuse("You’re sending too quickly. Try again later.",429);
    await canWrite(req);
    const from=await ownProduct(req,req.body.from);
    const to=await listings.findOne({domain:String(req.body.domain),scannedAt:{$exists:true}});
    if(!to||to.domain===from.domain||req.founder.domains.includes(to.domain))refuse("Product not found.",404);
    const need=both(to.needs,from.offers);
    if(!need.length)refuse("You can only send a request to a founder who needs what you make.",403);
    const receiver=(await contactsOf([to])).get(to.domain);
    if(!receiver||receiver===email)refuse("This founder hasn’t joined SoloSaaS yet.",409);
    await saveName(req);
    if(!(await users.findOne({_id:email},{projection:{displayName:1}}))?.displayName)refuse("Enter your name, so they know who is writing.");
    const now=new Date(),id=randomUUID();
    const side=(who,p,unread)=>({email:who,listing:p._id,product:p.name||p.domain,unread});
    const talk={_id:id,pair:[String(from._id),String(to._id)].sort().join("|"),sides:[side(email,from,0),side(receiver,to,1)],
      state:"waiting",need,at:now,lastAt:now,last:{email,kind:"text",body:clip(note)},run:null};
    try{
      await transaction(db,async session=>{
        // Both accounts are touched first, so parallel requests are counted one after another.
        for(const who of [email,receiver].sort())await users.updateOne({_id:who},{$inc:{requestTurn:1}},{session});
        if(await talks.findOne({pair:talk.pair},{session,projection:{_id:1}}))refuse("You already have a conversation with this founder. Open Messages to see it.",409);
        if(await sentThisMonth(email,session)>=MONTHLY)refuse("You’ve used your "+MONTHLY+" free requests this month.",409);
        if(await talks.countDocuments({"sides.1.email":receiver,at:{$gte:new Date(+now-7*day)}},{session})>=WEEKLY)
          refuse("This founder already has "+WEEKLY+" requests this week. Try again in a few days. This didn’t use up a request.",409);
        await talks.insertOne(talk,{session});
        await messages.insertOne({_id:randomUUID(),talk:id,email,kind:"text",body:note,at:now},{session});
      });
    }catch(e){if(e.code===11000)refuse("You already have a conversation with this founder. Open Messages to see it.",409);throw e}
    await tell(talk,1);
    return {id,left:Math.max(0,MONTHLY-await sentThisMonth(email))};
  }));
  app.post(base+"/answer",route(async req=>{
    const {talk,me}=await mine(req),yes=req.body.yes;
    if(typeof yes!=="boolean"||me!==1)refuse("Invalid answer.");
    if(!yes){
      const r=await talks.updateOne({_id:talk._id,state:"waiting"},{$set:{state:"declined","sides.1.unread":0}});
      if(!r.matchedCount)refuse("You already answered this request.",409);
      await push(talk.sides[0].email,{type:"state",id:talk._id,state:"declined"});
      return;
    }
    await saveName(req);
    // "Not now" can become a yes later.
    if(!await add(talk,1,{kind:"yes",body:""},{guard:{state:{$in:["waiting","declined"]}},set:{state:"open"},row:false}))refuse("You already answered this request.",409);
  }));
  app.post(base+"/send",route(async req=>{
    const {talk,me}=await mine(req),body=text(req.body.body,LONGEST),images=req.body.images??[];
    if(!Array.isArray(images)||images.some(i=>typeof i!=="string")||new Set(images).size!==images.length||(images.length&&!pictures))refuse("Invalid images.");
    if(images.length>IMAGES)refuse("You can send up to "+IMAGES+" images with a message.");
    if(!body)refuse(images.length?"Write a message to go with your images.":"Write a message first.");
    if([...body].length>LONGEST)refuse("Keep your message to "+LONGEST+" characters.");
    if(!await permitted("message:"+req.founder._id,120,3600000))refuse("You’re sending too quickly. Try again later.",429);
    await canWrite(req);
    const guard={state:"open",$or:[{run:null},{"run.side":{$ne:me}},{"run.count":{$lt:ROW}}]};
    const saved=await add(talk,me,{kind:"text",body,images},{guard});
    if(!saved){
      const now=await talks.findOne({_id:talk._id},{projection:{state:1}});
      refuse(now?.state==="open"?"You’ve sent "+ROW+" messages. You can write again when they reply.":"You can’t write in this conversation.",409);
    }
    return whole(saved,req.founder._id);
  }));
  app.post(base+"/image",route(async(req,res)=>{
    const {talk,me}=await mine(req,req.query.id);
    if(!pictures)refuse("Images can’t be sent right now.",503);
    if(talk.state!=="open"||(talk.run?.side===me&&talk.run.count>=ROW))refuse("You can’t write in this conversation.",409);
    await canWrite(req);
    if(!await permitted("message-image:"+req.founder._id,150,3600000))refuse("You’re sending too many images. Try again later.",429);
    return pictures.upload(req,res,talk);
  }));
  /** Only the two founders can open a picture. Admin can, if it was sent before a report. */
  app.get(base+"/image",route(async(req,res)=>{
    const image=await pictures?.find(req.query.id),talk=image&&await talks.findOne({_id:image.talk});
    const reported=()=>isAdmin(req.founder)&&talk.reports?.some(r=>r.at>=image.sentAt);
    if(!talk||(sideOf(talk,req.founder._id)<0&&!reported()))refuse("This image is no longer available.",404);
    await pictures.show(image,res);
  }));
  app.post(base+"/set",route(async req=>{
    const {talk,me}=await mine(req),{field,on}=req.body;
    if(typeof on!=="boolean"||!["star","muted","archived"].includes(field))refuse("Invalid change.");
    await talks.updateOne({_id:talk._id},{$set:{["sides."+me+"."+field]:on}});
    await push(req.founder._id,{type:"count"});
  }));
  app.post(base+"/block",route(async req=>{
    const {talk}=await mine(req),{on}=req.body,email=req.founder._id;
    if(typeof on!=="boolean")refuse("Invalid change.");
    if(on)await talks.updateOne({_id:talk._id,state:{$nin:["blocked","closed"]}},[{$set:{was:"$state",state:"blocked",blockedBy:{$literal:email}}}]);
    else await talks.updateOne({_id:talk._id,state:"blocked",blockedBy:email},[{$set:{state:"$was"}},{$unset:["was","blockedBy"]}]);
    await push(email,{type:"count"});
  }));
  app.post(base+"/report",route(async req=>{
    const {talk,me}=await mine(req),{reason}=req.body;
    if(!reasons.includes(reason))refuse("Choose a reason.");
    if(!await permitted("message-report:"+req.founder._id,20,3600000))refuse("Too many reports. Try again later.",429);
    await talks.updateOne({_id:talk._id,"reports.email":{$ne:req.founder._id}},{$push:{reports:{email:req.founder._id,against:talk.sides[1-me].email,reason,at:new Date()}}});
  }));

  const adminOnly=(req,res,next)=>isAdmin(req.founder)?next():fail(res,"Admin access required.",403);
  const admin="/api/discovery/admin/messages";
  /** Only reported conversations, and only up to the moment of the last report. */
  app.get(admin,adminOnly,route(async()=>{
    const all=await talks.find({"reports.0":{$exists:true}}).sort({"reports.at":-1}).limit(100).toArray();
    const off=new Set((await users.find({messagingOff:true},{projection:{_id:1}}).toArray()).map(u=>u._id));
    return {rows:await Promise.all(all.map(async t=>{
      const until=new Date(Math.max(...t.reports.map(r=>+r.at)));
      const found=await messages.find({talk:t._id,at:{$lte:until}}).sort({at:-1}).limit(100).toArray();
      return {id:t._id,state:t.state,at:until,reports:t.reports,people:t.sides.map(s=>({email:s.email,product:s.product,off:off.has(s.email)})),
        messages:found.reverse().map(m=>({id:m._id,email:m.email,kind:m.kind,body:m.body,at:m.at,images:m.images}))};
    }))};
  }));
  app.post(admin,adminOnly,route(async req=>{
    const {id,action,email,on}=req.body||{},talk=await talks.findOne({_id:String(id),"reports.0":{$exists:true}});
    if(!talk)refuse("This report is no longer open.",404);
    if(action==="dismiss")await talks.updateOne({_id:talk._id},{$set:{reports:[]}});
    else if(action==="close")await talks.updateOne({_id:talk._id},{$set:{state:"closed"}});
    else if(action==="messaging"&&typeof on==="boolean"&&sideOf(talk,email)>=0)await users.updateOne({_id:email},{$set:{messagingOff:!on}});
    else refuse("Invalid action.");
  }));

  /** What the founder can do with one product: nothing, send a request, or open the conversation. */
  app.get(base+"/with",route(async req=>{
    const from=await ownProduct(req,req.query.from),to=await listings.findOne({domain:String(req.query.domain),scannedAt:{$exists:true}});
    if(!to||to.domain===from.domain||req.founder.domains.includes(to.domain))return {need:[]};
    const [contacts,talk,sent]=await Promise.all([contactsOf([to]),talks.findOne({pair:[String(from._id),String(to._id)].sort().join("|"),"sides.email":req.founder._id}),sentThisMonth(req.founder._id)]);
    return {need:both(to.needs,from.offers),joined:!!contacts.get(to.domain),left:Math.max(0,MONTHLY-sent),
      ...(talk?{talk:(({id,state,incoming})=>({id,state,incoming}))(view(talk,req.founder._id,()=>({})))}:{})};
  }));
  /** Adds to "Who needs you" how many requests are left. */
  return async function withRequests(req,p,page){
    return {...page,left:Math.max(0,MONTHLY-await sentThisMonth(req.founder._id)),canRequest:await isOwner(db,req.founder._id,p.domain)};
  };
}
