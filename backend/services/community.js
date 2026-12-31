import {randomUUID} from "node:crypto";
import {isAdmin} from "./discoveryAdmin.js";

const base="/api/discovery";
const text=(value,max)=>typeof value==="string"?value.replace(/\r\n?/g,"\n").replace(/\n{3,}/g,"\n\n").trim().slice(0,max):"";
/** A public name. Emails and links are refused so nobody publishes an address by mistake or advertises here. */
export function cleanName(value){
  const name=text(value,60).replace(/\s+/g," ");
  return name.length>=2&&name.length<=40&&/\p{L}/u.test(name)&&!/[@<>\/\\]|https?:|www\.|solo\s*saas|\badmin\b/i.test(name)?name:null;
}
export function summary(reviews){
  const counts=[5,4,3,2,1].map(stars=>({stars,count:reviews.filter(r=>r.rating===stars).length}));
  const total=reviews.length;
  return {total,average:total?Math.round(reviews.reduce((n,r)=>n+r.rating,0)/total*10)/10:0,counts};
}

export async function installCommunity(app,{db,wrap,fail,permitted,notify}){
  const users=db.collection("founders"),listings=db.collection("listings");
  const kinds={review:db.collection("productReviews"),comment:db.collection("productComments")};
  await kinds.review.createIndex({listing:1,email:1},{unique:true});
  await kinds.comment.createIndex({listing:1,at:-1});

  /** Emails with confirmed ownership of a listing: a claimed invitation or an admin grant. Signing up with a domain is not proof. */
  async function owners(products){
    const [claims,grants]=await Promise.all([
      db.collection("productInvites").find({domain:{$in:products.map(p=>p.domain)},usedAt:{$exists:true},deletedAt:{$exists:false},linkedTo:{$exists:true}},{projection:{domain:1,linkedTo:1}}).toArray(),
      db.collection("productAnalyticsAccess").find({_id:{$in:products.map(p=>p._id)}}).toArray()]);
    return new Map(products.map(p=>[p.domain,claims.find(c=>c.domain===p.domain)?.linkedTo||grants.find(g=>String(g._id)===String(p._id))?.email]));
  }
  const find=domain=>typeof domain==="string"&&domain.length<=253?listings.findOne({domain,scannedAt:{$exists:true}},{projection:{domain:1,name:1}}):null;

  app.use(base+"/community",(req,res,next)=>req.founder?.verifiedAt?next():fail(res,"Please log in.",401));
  app.get(base+"/community",wrap(async(req,res)=>{
    const p=await find(req.query.domain);
    if(!p)return fail(res,"Product not found.",404);
    const me=req.founder._id;
    const [reviews,comments]=await Promise.all([
      kinds.review.find({listing:p._id,hidden:{$ne:true}}).sort({at:-1}).limit(300).toArray(),
      kinds.comment.find({listing:p._id,hidden:{$ne:true}}).sort({at:-1}).limit(500).toArray()]);
    const emails=[...new Set([me,...reviews,...comments].map(r=>r.email||r))];
    const people=new Map((await users.find({_id:{$in:emails}},{projection:{displayName:1,domains:1}}).toArray()).map(u=>[u._id,u]));
    const domains=[...new Set([...people.values()].map(u=>u.domains?.[0]).filter(Boolean))];
    const products=await listings.find({domain:{$in:[...new Set([p.domain,...domains])]}},{projection:{domain:1,name:1}}).toArray();
    const owner=await owners(products);
    const maker=owner.get(p.domain);
    // Emails never leave the server.
    const author=email=>{
      const u=people.get(email),own=products.find(x=>x.domain===u?.domains?.[0]);
      return {name:u?.displayName||"Founder",product:own?.name||own?.domain||"",confirmed:!!own&&owner.get(own.domain)===email,maker:maker===email};
    };
    const view=r=>({id:r._id,at:r.at,edited:!!r.editedAt,author:author(r.email),mine:r.email===me,
      votes:r.votes?.length||0,voted:!!r.votes?.includes(me),reported:!!r.reports?.some(x=>x.email===me)});
    const roots=new Set(comments.filter(c=>!c.parent).map(c=>c._id));
    const visible=comments.filter(c=>!c.parent||roots.has(c.parent));
    res.json({summary:summary(reviews),
      reviews:reviews.map(r=>({...view(r),rating:r.rating,body:r.body,good:r.good,better:r.better})),
      comments:visible.map(c=>c.removed?{id:c._id,at:c.at,removed:true}:{...view(c),parent:c.parent||undefined,body:c.body}),
      commentCount:visible.filter(c=>!c.removed).length,
      me:{name:people.get(me)?.displayName||"",...(({product,maker})=>({product,maker}))(author(me)),canReview:!req.founder.domains.includes(p.domain)&&maker!==me}});
  }));

  /** A failed notification must never fail the post itself. */
  async function tell(kind,id,product,author){
    if(!notify)return;
    try{await notify({kind,id,product,author,owner:(await owners([product])).get(product.domain)})}
    catch(e){console.error("Notification not queued",e.name)}
  }
  /** Saves a first or changed display name, or explains why the post can't go ahead. */
  async function named(req,res){
    if(!await permitted("community:"+req.founder._id,20,3600000)){fail(res,"You’re posting too quickly. Try again later.",429);return false}
    const u=await users.findOne({_id:req.founder._id},{projection:{displayName:1}});
    if(req.body.name===undefined&&u?.displayName)return true;
    const name=cleanName(req.body.name);
    if(!name){fail(res,"Enter your name, 2 to 40 letters. Emails and links aren’t allowed.");return false}
    if(name!==u?.displayName)await users.updateOne({_id:req.founder._id},{$set:{displayName:name}});
    return true;
  }
  app.post(base+"/community/review",wrap(async(req,res)=>{
    const {domain,rating}=req.body||{};
    const p=await find(domain);
    if(!p)return fail(res,"Product not found.",404);
    if(req.founder.domains.includes(domain)||(await owners([p])).get(domain)===req.founder._id)return fail(res,"You can’t review your own product.",403);
    const body=text(req.body.body,1000);
    if(!Number.isInteger(rating)||rating<1||rating>5)return fail(res,"Choose a star rating.");
    if(body.length<10)return fail(res,"Write at least 10 characters about your experience.");
    if(!await named(req,res))return;
    const now=new Date(),key={listing:p._id,email:req.founder._id};
    const values={rating,body,good:text(req.body.good,160),better:text(req.body.better,160)};
    const old=await kinds.review.findOneAndUpdate(key,{$set:{...values,editedAt:now}},{includeResultMetadata:false});
    if(!old){
      const id=randomUUID();
      await kinds.review.insertOne({_id:id,...key,...values,at:now,votes:[]});
      await tell("review",id,p,req.founder._id);
    }
    res.json({ok:true});
  }));
  app.post(base+"/community/comment",wrap(async(req,res)=>{
    const p=await find(req.body?.domain);
    if(!p)return fail(res,"Product not found.",404);
    const body=text(req.body.body,1000);
    if(body.length<2)return fail(res,"Write a comment first.");
    let parent=null;
    if(req.body.parent!==undefined){
      const target=await kinds.comment.findOne({_id:String(req.body.parent),listing:p._id,hidden:{$ne:true},removed:{$ne:true}});
      if(!target)return fail(res,"That comment is no longer available.",404);
      parent=target.parent||target._id;
    }
    if(!await named(req,res))return;
    const id=randomUUID();
    await kinds.comment.insertOne({_id:id,listing:p._id,email:req.founder._id,body,at:new Date(),votes:[],...(parent?{parent}:{})});
    await tell("comment",id,p,req.founder._id);
    res.json({ok:true});
  }));
  const target=req=>({col:Object.hasOwn(kinds,req.body?.type)?kinds[req.body.type]:null,id:String(req.body?.id)});
  app.post(base+"/community/vote",wrap(async(req,res)=>{
    const {col,id}=target(req),{on}=req.body||{};
    if(!col||typeof on!=="boolean")return fail(res,"Invalid vote.");
    if(!await permitted("community-vote:"+req.founder._id,120,3600000))return fail(res,"Too many votes. Try again later.",429);
    const r=await col.updateOne({_id:id,email:{$ne:req.founder._id},hidden:{$ne:true},removed:{$ne:true}},{[on?"$addToSet":"$pull"]:{votes:req.founder._id}});
    if(!r.matchedCount)return fail(res,"You can’t vote on this.",404);
    res.json({ok:true});
  }));
  app.post(base+"/community/report",wrap(async(req,res)=>{
    const {col,id}=target(req);
    if(!col)return fail(res,"Invalid report.");
    if(!await permitted("community-report:"+req.founder._id,20,3600000))return fail(res,"Too many reports. Try again later.",429);
    const row=await col.findOne({_id:id,email:{$ne:req.founder._id}},{projection:{_id:1}});
    if(!row)return fail(res,"This is no longer available.",404);
    await col.updateOne({_id:id,"reports.email":{$ne:req.founder._id}},{$push:{reports:{email:req.founder._id,at:new Date()}}});
    res.json({ok:true});
  }));
  app.post(base+"/community/remove",wrap(async(req,res)=>{
    const {col,id}=target(req),mine={_id:id,email:req.founder._id};
    if(!col)return fail(res,"Invalid request.");
    const row=await col.findOne(mine,{projection:{hidden:1}});
    if(!row)return fail(res,"This is no longer available.",404);
    // Keep the place of a comment that has replies, without its text.
    if(col===kinds.comment&&await col.findOne({parent:id}))await col.updateOne(mine,{$set:{removed:true,body:"",votes:[]}});
    else await col.deleteOne(mine);
    res.json({ok:true});
  }));

  app.get(base+"/admin/community",wrap(async(req,res)=>{
    if(!isAdmin(req.founder))return fail(res,"Admin access required.",403);
    const rows=(await Promise.all(Object.entries(kinds).map(async([type,col])=>
      (await col.find({removed:{$ne:true}}).sort({at:-1}).limit(300).toArray()).map(r=>({type,...r}))))).flat();
    const products=await listings.find({_id:{$in:rows.map(r=>r.listing)}},{projection:{domain:1}}).toArray();
    const names=new Map(products.map(p=>[String(p._id),p.domain]));
    res.json({rows:rows.map(r=>({id:r._id,type:r.type,domain:names.get(String(r.listing))||"Deleted product",email:r.email,rating:r.rating,
      body:[r.body,r.good&&"Works: "+r.good,r.better&&"Better: "+r.better].filter(Boolean).join("\n"),at:r.at,votes:r.votes?.length||0,reports:r.reports?.length||0,hidden:!!r.hidden}))
      .sort((a,b)=>(b.hidden?0:b.reports)-(a.hidden?0:a.reports)||b.at-a.at)});
  }));
  app.post(base+"/admin/community",wrap(async(req,res)=>{
    if(!isAdmin(req.founder))return fail(res,"Admin access required.",403);
    const {col,id}=target(req),{hidden}=req.body||{};
    if(!col||typeof hidden!=="boolean")return fail(res,"Invalid request.");
    // Showing a post again also clears its reports.
    const r=await col.updateOne({_id:id},{$set:{hidden,...(hidden?{}:{reports:[]})}});
    if(!r.matchedCount)return fail(res,"This is no longer available.",404);
    res.json({ok:true});
  }));
}
