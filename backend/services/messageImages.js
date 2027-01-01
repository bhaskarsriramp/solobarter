import {randomUUID} from "node:crypto";
import {pipeline} from "node:stream/promises";
import express from "express";
import {imageType} from "./logos.js";

export const IMAGES=7,IMAGE_BYTES=10*1024*1024;
const allowed=["image/jpeg","image/png","image/webp"],day=86400000;
const side=n=>Math.min(10000,Math.max(1,Math.round(Number(n))||1));

/** Pictures in conversations. Each is uploaded first, then belongs to exactly one message that also has text. */
export async function installMessageImages({db,store,refuse}){
  const images=db.collection("messageImages");
  await images.createIndex({message:1,at:1});
  await images.createIndex({email:1,at:-1});
  const body=express.raw({type:()=>true,limit:IMAGE_BYTES});
  let busy=0;
  return {
    async upload(req,res,talk){
      const email=req.founder._id,large="Each image must be under 10 MB.";
      if(Number(req.get("content-length"))>IMAGE_BYTES)refuse(large,413);
      if(await images.countDocuments({email,message:null,at:{$gte:new Date(Date.now()-3600000)}})>=IMAGES*3)refuse("Too many unsent images. Try again in an hour.",429);
      // Each upload is held in memory for a moment, so only a few run at once.
      if(busy>=8)refuse("Images are busy right now. Try again.",503);
      busy++;
      try{
        await new Promise((done,stop)=>body(req,res,e=>e?stop(e):done())).catch(e=>refuse(e.status===413?large:"This image didn’t arrive. Try again.",e.status===413?413:400));
        const type=Buffer.isBuffer(req.body)?imageType(req.body):null;
        if(!allowed.includes(type))refuse("Use JPG, PNG or WebP images.",415);
        const image={_id:randomUUID(),talk:talk._id,email,message:null,type,size:req.body.length,w:side(req.query.w),h:side(req.query.h),at:new Date()};
        await images.insertOne(image);
        try{await store.save(image._id,req.body,type)}
        catch(e){console.error("Message image not stored",e.message);await images.deleteOne({_id:image._id});refuse("This image couldn’t be saved. Try again.",503)}
        return {id:image._id};
      }finally{busy--}
    },
    /** Ties uploaded pictures to one message, in the order the founder chose. */
    async attach(ids,{talk,email,message,at},session){
      const found=new Map((await images.find({_id:{$in:ids},talk,email,message:null},{session}).toArray()).map(i=>[i._id,i]));
      if(found.size!==ids.length)refuse("An image is no longer available. Add it again.",409);
      await images.updateMany({_id:{$in:ids}},{$set:{message,sentAt:at}},{session});
      return ids.map(id=>({id,w:found.get(id).w,h:found.get(id).h}));
    },
    find:id=>typeof id==="string"?images.findOne({_id:id,message:{$type:"string"}}):null,
    async show(image,res){
      const file=await store.read(image._id);
      if(!file)return refuse("This image is no longer available.",404);
      res.set({"Content-Type":image.type,"Cache-Control":"private, max-age=31536000, immutable","X-Content-Type-Options":"nosniff","Content-Security-Policy":"default-src 'none'; sandbox","Content-Disposition":"inline"});
      await pipeline(file,res).catch(()=>res.destroy());
    },
    /** Removes pictures that were uploaded but never sent. */
    async tidy(now=Date.now()){
      for(const {_id} of await images.find({message:null,at:{$lt:new Date(now-day)}},{projection:{_id:1}}).limit(200).toArray()){
        await store.remove(_id);await images.deleteOne({_id,message:null});
      }
    }
  };
}
