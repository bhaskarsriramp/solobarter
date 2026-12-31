import test from "node:test";
import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";
import mongoose from "mongoose";
import {splitRefund,queueIdleRefunds,sendRefunds} from "./services/adRefunds.js";

test("What is left is refunded to the newest payments first",()=>{
  const pay=(paymentId,amount,refunded)=>({_id:"o"+paymentId,paymentId,amount,refunded});
  assert.deepEqual(splitRefund(1000,[pay("a",1000)]).map(p=>p.amount),[1000]);
  assert.deepEqual(splitRefund(1200,[pay("b",1000),pay("a",1000)]).map(p=>[p.paymentId,p.amount]),[["b",1000],["a",200]]);
  assert.deepEqual(splitRefund(500,[pay("b",1000,1000),pay("a",1000)]).map(p=>[p.paymentId,p.amount]),[["a",500]]);
  assert.equal(splitRefund(1500,[pay("a",1000)]),null);
});
test("Only idle wallets are refunded, once, even after a crash",{skip:!process.env.TEST_MONGO_URI},async t=>{
  const c=await mongoose.createConnection(process.env.TEST_MONGO_URI,{dbName:"refund_test_"+randomUUID().slice(0,8)}).asPromise();
  t.after(async()=>{await c.dropDatabase();await c.close()});
  const db=c.db;db.getClient=()=>c.getClient();
  const now=Date.now(),ago=d=>new Date(now-d*86400000),col=n=>db.collection(n);
  for(const n of ["adAccounts","adLedger","adPayments","adRefunds","adCampaigns"])await db.createCollection(n);
  const fund=async(email,paidDaysAgo,clickDaysAgo)=>{
    await col("adPayments").insertOne({_id:"order_"+email,email,amount:1000,paid:true,paymentId:"pay_"+email,at:ago(paidDaysAgo)});
    await col("adLedger").insertOne({_id:"topup:"+email,email,type:"topup",cents:1000,at:ago(paidDaysAgo)});
    if(clickDaysAgo!==undefined)await col("adLedger").insertOne({_id:"click:"+email,email,type:"click",cents:-25,at:ago(clickDaysAgo)});
    await col("adAccounts").insertOne({_id:email,balance:clickDaysAgo===undefined?1000:975});
    await col("adCampaigns").insertOne({_id:email,owner:email,active:true});
  };
  await fund("untouched",31);await fund("recent",29);await fund("clicked",60,5);await fund("stopped",60,31);
  await col("adAccounts").insertOne({_id:"nopayment",balance:300});
  await col("adLedger").insertOne({_id:"x",email:"nopayment",type:"topup",cents:300,at:ago(90)});
  await Promise.all([queueIdleRefunds(db,now),queueIdleRefunds(db,now)]);
  const balance=async id=>(await col("adAccounts").findOne({_id:id})).balance;
  assert.deepEqual(await Promise.all(["untouched","recent","clicked","stopped","nopayment"].map(balance)),[0,1000,975,0,300]);
  assert.equal((await col("adCampaigns").findOne({_id:"untouched"})).active,false);
  assert.equal((await col("adCampaigns").findOne({_id:"recent"})).active,true);
  const made=[];let broken=true;
  const client={payments:{fetchMultipleRefund:async id=>({items:made.filter(m=>m.payment===id)}),
    refund:async(payment,{amount,notes})=>{
      if(broken)throw Object.assign(new Error(),{statusCode:502});
      made.push({id:"rfnd_"+made.length,payment,amount,notes});return made.at(-1);
    }}};
  const errors=console.error;console.error=()=>{};
  await sendRefunds(db,client);console.error=errors;
  assert.equal(await col("adRefunds").countDocuments({state:"pending"}),2);
  broken=false;await sendRefunds(db,client);
  assert.deepEqual(made.map(m=>[m.payment,m.amount]).sort(),[["pay_stopped",975],["pay_untouched",1000]]);
  await col("adRefunds").updateMany({},{$set:{state:"pending"}});
  await sendRefunds(db,client);await queueIdleRefunds(db,now);await sendRefunds(db,client);
  assert.equal(made.length,2);
  assert.equal(await col("adRefunds").countDocuments({state:"sent"}),2);
  const rows=await col("adLedger").find({email:"untouched"}).toArray();
  assert.equal(rows.reduce((n,r)=>n+r.cents,0),0);
});
