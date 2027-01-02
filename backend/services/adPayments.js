import Razorpay from "razorpay";
import utils from "razorpay/dist/utils/razorpay-utils.js";
import express from "express";
import {randomUUID} from "node:crypto";
import config from "../config.js";
import {syncSubscription} from "./pro.js";

export async function transaction(db,work){
  const session=db.getClient().startSession();
  try{return await session.withTransaction(()=>work(session))}
  finally{await session.endSession()}
}

export function paymentMode(settings){
  return settings.live?"live":"test";
}

export function promotionDb(db,settings){
  return {
    getClient:()=>db.getClient(),
    collection:name=>db.collection(settings.live&&name.startsWith("ad")?"live_"+name:name)
  };
}

export function gateway(settings=config.ads){
  if(!settings.payments||!settings.key.startsWith("rzp_"+paymentMode(settings)+"_")||!settings.secret||!settings.webhook)return null;
  return new Razorpay({key_id:settings.key,key_secret:settings.secret});
}

export async function creditPayment(db,client,orderId,paymentId,email){
  if(!/^order_[a-zA-Z0-9]+$/.test(orderId)||!/^pay_[a-zA-Z0-9]+$/.test(paymentId))return false;
  const orders=db.collection("adPayments");
  const order=await orders.findOne({_id:orderId});
  if(!order||(email&&email!==order.email))return false;
  if(order.paid)return order.paymentId===paymentId;
  const payment=await client.payments.fetch(paymentId);
  if(payment.id!==paymentId||payment.order_id!==orderId||payment.amount!==order.amount||
    payment.currency!=="USD"||payment.status!=="captured"||payment.amount_refunded>0)return false;
  return transaction(db,async session=>{
    const changed=await orders.updateOne({_id:orderId,paid:false},{$set:{paid:true,paymentId}},{session});
    if(!changed.modifiedCount)return !!await orders.findOne({_id:orderId,paymentId},{session});
    await db.collection("adLedger").insertOne({_id:"topup:"+paymentId,email:order.email,at:new Date(),cents:order.amount,type:"topup"},{session});
    await db.collection("adAccounts").updateOne({_id:order.email},{$inc:{balance:order.amount}},{session,upsert:true});
    return true;
  });
}

export function installAdWebhook(app,db,settings=config.ads,client=gateway(settings)){
  app.post("/api/discovery/ads/webhook",express.raw({type:"application/json",limit:"256kb"}),async(req,res)=>{
    if(!client)return res.sendStatus(503);
    const signature=req.get("x-razorpay-signature");
    if(!Buffer.isBuffer(req.body)||!signature||!utils.validateWebhookSignature(req.body,signature,settings.webhook))return res.sendStatus(400);
    try{
      const event=JSON.parse(req.body);
      if(event.event==="payment.captured"){
        const p=event.payload.payment.entity;
        // Another product uses this Razorpay account too, and Pro renewals have no top-up order. Neither is ours to credit.
        const store=promotionDb(db,settings),ours=!!p.order_id&&await store.collection("adPayments").findOne({_id:p.order_id});
        if(ours&&!await creditPayment(store,client,p.order_id,p.id))return res.sendStatus(422);
      }else if(/^subscription\./.test(event.event))await syncSubscription(promotionDb(db,settings),client,event.payload.subscription.entity.id);
      res.sendStatus(200);
    }catch{res.sendStatus(503)}
  });
}

/** Fills in the payment window, so founders don't type these again. Razorpay still asks for a phone number. */
export const payer=founder=>({prefill:{email:founder._id,...(founder.displayName?{name:founder.displayName}:{})}});

export function installCheckout(app,{db,wrap,fail,permitted,settings,client,owned,confirmed}){
  const root="/api/discovery/ads";
  app.post(root+"/order",wrap(async(req,res)=>{
    if(!client||!settings.enabled)return fail(res,"Test checkout is unavailable.",503);
    const {domain,cents}=req.body||{};
    if(!await owned(req,domain))return fail(res,"Founder access required.",403);
    if(!await confirmed(req,domain))return fail(res,"Only the founder who owns this product can promote it.",403);
    if(![1000,2500,5000,10000].includes(cents))return fail(res,"Select a top-up amount.");
    if(!await permitted("orders:"+req.founder._id,10,3600000))return fail(res,"Too many checkout attempts.",429);
    const order=await client.orders.create({amount:cents,currency:"USD",receipt:randomUUID()});
    await db.collection("adPayments").insertOne({_id:order.id,email:req.founder._id,amount:cents,paid:false,at:new Date()});
    res.json({key:settings.key,order_id:order.id,amount:cents,currency:"USD",...payer(req.founder)});
  }));
  app.post(root+"/verify",wrap(async(req,res)=>{
    if(!client||!req.founder?.verifiedAt)return fail(res,"Checkout unavailable.",403);
    const {razorpay_order_id:order_id,razorpay_payment_id:payment_id,razorpay_signature:sig}=req.body||{};
    if(![order_id,payment_id,sig].every(v=>typeof v==="string"&&v)||
      !utils.validatePaymentVerification({order_id,payment_id},sig,settings.secret)||
      !await creditPayment(db,client,order_id,payment_id,req.founder._id))return fail(res,"Payment not verified.");
    res.json({paid:true});
  }));
}
