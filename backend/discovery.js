import {installFounders} from "./services/founders.js";
import {installAdWebhook} from "./services/adPayments.js";
import express from "express";
import cookieParser from "cookie-parser";
import mongoose from "mongoose";
import { randomBytes, createHmac } from "node:crypto";
import config from "./config.js";
import { scan } from "./services/discoveryScan.js";
import {installOutreach,startOutreach} from "./services/discoveryOutreach.js";
import {isAdmin} from "./services/discoveryAdmin.js";
import { isAllowedUrl } from "./services/netGuard.js";
import {connectCache,cachedProfile,forgetProfile} from "./services/cache.js";
import {installPreferences} from "./services/communityNotify.js";
import {installPublicPages} from "./services/publicPages.js";
import {installLogos} from "./services/logos.js";
import {bucketStore} from "./services/imageStore.js";

const app = express();
app.disable("x-powered-by");
app.set("trust proxy", "loopback");
installAdWebhook(app,mongoose.connection);
app.use("/api/discovery/admin",express.json({limit:"160kb"}));
app.use(["/api/discovery/community","/api/discovery/messages"],express.json({limit:"16kb"}));
app.use(express.json({limit:"4kb"}), cookieParser());
const origin = "https://solosaas.co";
const digest = value => createHmac("sha256",process.env.JWT_SECRET).update(value).digest("hex");
const cookie = "__Host-solo";
const db = mongoose.connection;
const access = () => db.collection("listings");
const fail = (res,error,status=400)=>res.status(status).json({error});
const wrap = fn => (req,res,next)=>Promise.resolve(fn(req,res,next)).catch(next);
// Contact emails stay on the server: founders reach each other with a request.
const fullProfile = {_id:0,owner:0,seededBy:0,submittedAt:0,contactEmail:0};
let active = 0;

app.get("/api/health",(_,res)=>res.status(db.readyState===1?200:503).json({ready:db.readyState===1}));
connectCache(config.redisUrl);
installLogos(app,{listings:access,wrap});
installPublicPages(app,{db,wrap});
installPreferences(app,{users:()=>db.collection("founders"),talks:()=>db.collection("conversations"),wrap});
app.use("/api/discovery",(req,res,next)=>{
  res.set("Cache-Control","no-store");
  if(req.method!=="GET" && (req.get("origin")!==origin || !req.is(req.path==="/messages/image"?["image/jpeg","image/png","image/webp"]:"application/json")))
    return fail(res,"Please submit from SoloSaaS.",403);
  const token = req.cookies[cookie];
  const id = /^[a-f\d]{64}$/.test(token||"")?token:randomBytes(32).toString("hex");
  if(id!==token) res.cookie(cookie,id,{httpOnly:true,secure:true,sameSite:"lax",path:"/",maxAge:180*86400000});
  req.owner = digest(id);
  next();
});
try{
  await mongoose.connect(config.mongoUri,{dbName:"SolosaasDiscovery",autoIndex:false,autoCreate:false,maxPoolSize:10,serverSelectionTimeoutMS:12000});
  await installFounders(app,{db,digest,wrap,fail,scan,store:config.imageBucket?bucketStore(config.imageBucket):null});
  await installOutreach(app);
}catch(e){console.error("Connection failed",e.name,e.code);process.exit(1)}
app.get("/api/discovery",wrap(async(req,res)=>{
  const domains=req.founder?.domains || [];
  const items=await access().find({$or:[{owner:req.owner},{domain:{$in:domains}}]},{projection:fullProfile}).sort({updatedAt:-1}).limit(60).toArray();
  res.json({items,account:req.founder?{email:req.founder._id,domains,name:req.founder.displayName||"",admin:isAdmin(req.founder)}:null,signupEnabled:req.signupEnabled});
}));
app.get("/api/discovery/profile",wrap(async(req,res)=>{
  const domain=String(req.query.domain);
  if(domain.length>253)return fail(res,"Product not found.",404);
  const row=await cachedProfile(domain,()=>access().findOne({domain,scannedAt:{$exists:true}},{projection:fullProfile}));
  if(!row)return fail(res,"Product not found.",404);
  // Needs and detected tools can show a product's gaps, so only founders who are logged in see them.
  // A copy cached before contact emails were hidden may still hold one.
  const {needs,stack,contactEmail,...open}=row;
  res.json(req.founder?{...open,needs,stack,saved:!!req.founder.bookmarks?.includes(domain)}:open);
}));
async function withinBudget(ip){
  const hour=Math.floor(Date.now()/3600000);
  for(const [bucket,max] of [[digest(ip),8],["global",80]]){
    const counter=await db.collection("limits").findOneAndUpdate(
      {_id:hour+"-"+bucket},{$inc:{count:1},$setOnInsert:{expiresAt:new Date((hour+2)*3600000)}},
      {upsert:true,returnDocument:"after",includeResultMetadata:false});
    if(counter.count>max) return false;
  }
  return true;
}
app.post("/api/discovery",wrap(async(req,res)=>{
  const raw=String(req.body.url||"").trim();
  const url=/^https?:\/\//i.test(raw)?raw:"https://"+raw;
  if(!isAllowedUrl(url)) return fail(res,"Enter a public website, like yourproduct.com.");
  const domain=new URL(url).hostname.replace(/^www\./,"");
  const existing=await access().findOne({domain});
  if(existing?.scannedAt)return res.json({...existing,...Object.fromEntries(Object.keys(fullProfile).map(k=>[k,undefined]))});
  if(req.founder?.domains.length&&!req.founder.domains.includes(domain))
    return fail(res,"Each account can have only one product.",409);
  if(existing && existing.owner!==req.owner) return fail(res,"This website has already been listed from another browser.",409);
  if(active>=4 || !(await withinBudget(req.ip))) return fail(res,"Scan limit reached. Please try again later.",429);
  if(!existing && await access().countDocuments({owner:req.owner})>=30) return fail(res,"Your listing limit is 30.",409);
  active++;
  let p;
  try {p=await scan(domain)} catch {return fail(res,"We couldn't read this website. Check the URL or try later.",422)}
  finally {active--}
  const {categories,...profile}=p;
  delete p.contactEmail;
  if(existing){
    if(existing.categoriesEdited || (!existing.scannedAt && existing.createdAt?.getTime()!==existing.updatedAt?.getTime())){
      delete profile.offers;
      delete profile.needs;
    }
    const row=await access().findOneAndUpdate({_id:existing._id,owner:req.owner,updatedAt:existing.updatedAt},
      {$set:{...profile,updatedAt:new Date()}},{projection:fullProfile,returnDocument:"after",includeResultMetadata:false});
    if(!row) return fail(res,"Listing changed during the scan. Please reload.",409);
    await forgetProfile(domain);
    return res.json({...row,categories});
  }
  const now=new Date();
  const row={...profile,owner:req.owner,createdAt:now,updatedAt:now};
  await access().insertOne(row);
  res.status(201).json(p);
}));
app.use((err,req,res,next)=>{
  if(err.code===11000) return fail(res,"Already saved. Please reload or log in.",409);
  console.error("Discovery request failed",err.name,err.code);
  fail(res,"Please try again later.",503);
});
  app.listen(5017,"127.0.0.1",startOutreach);
