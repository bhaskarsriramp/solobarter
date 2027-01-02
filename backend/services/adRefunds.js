import {randomUUID} from "node:crypto";
import {transaction} from "./adPayments.js";

/** The rule on /refunds: a wallet with no paid click and no top-up for this many days is refunded in full. */
export const REFUND_DAYS=30;
const day=86400000;

/** Spending uses the oldest top-up first, so what is left belongs to the newest payments. Null if payments can't cover it. */
export function splitRefund(balance,payments){
  const parts=[];
  let left=balance;
  for(const p of payments){
    const amount=Math.min(left,p.amount-(p.refunded||0));
    if(amount>0){parts.push({paymentId:p.paymentId,order:p._id,amount});left-=amount}
    if(!left)return parts;
  }
  return null;
}

/** Moves idle balances out of wallets. The money itself is sent by sendRefunds, which can safely be repeated. */
export async function queueIdleRefunds(db,now=Date.now()){
  const wallets=db.collection("adAccounts"),ledger=db.collection("adLedger"),payments=db.collection("adPayments");
  const cutoff=new Date(now-REFUND_DAYS*day);
  for(const {_id:email,balance} of await wallets.find({balance:{$gt:0}}).toArray()){
    try{
      await transaction(db,async session=>{
        // Clicks paid by the Pro credit don't touch the wallet, so they don't keep its money here.
        const last=await ledger.findOne({email,credit:{$ne:true}},{sort:{at:-1},session});
        if(!last||last.at>cutoff)return;
        const parts=splitRefund(balance,await payments.find({email,paid:true},{session}).sort({at:-1}).toArray());
        if(!parts){console.error("Wallet refund needs review: balance is more than its payments");return}
        // Fails to match if a click or top-up changed the balance meanwhile.
        const debit=await wallets.updateOne({_id:email,balance},{$set:{balance:0}},{session});
        if(!debit.modifiedCount)return;
        for(const {paymentId,order,amount} of parts){
          const id=randomUUID(),at=new Date(now);
          await db.collection("adRefunds").insertOne({_id:id,email,paymentId,amount,state:"pending",attempts:0,at},{session});
          await payments.updateOne({_id:order},{$inc:{refunded:amount}},{session});
          await ledger.insertOne({_id:"refund:"+id,email,type:"refund",cents:-amount,at},{session});
        }
        if(!await wallets.findOne({_id:email,credit:{$gt:0},creditUntil:{$gt:new Date(now)}},{session}))
          await db.collection("adCampaigns").updateMany({owner:email},{$set:{active:false}},{session});
      });
    }catch(e){console.error("Wallet refund not queued",e.name)}
  }
}

export async function sendRefunds(db,client){
  const refunds=db.collection("adRefunds");
  for(const r of await refunds.find({state:"pending"}).toArray()){
    try{
      // A crash after sending must not send the same refund twice.
      const {items=[]}=await client.payments.fetchMultipleRefund(r.paymentId,{count:100});
      const sent=items.find(i=>i.notes?.solosaas_refund===r._id)||
        await client.payments.refund(r.paymentId,{amount:r.amount,speed:"normal",notes:{solosaas_refund:r._id}});
      await refunds.updateOne({_id:r._id},{$set:{state:"sent",refundId:sent.id,sentAt:new Date()}});
    }catch(e){
      console.error("Wallet refund will be retried",e.statusCode||e.name);
      await refunds.updateOne({_id:r._id},{$inc:{attempts:1}});
    }
  }
}

export function startRefunds(db,client){
  let busy=false;
  const run=async()=>{
    if(busy)return;
    busy=true;
    try{await queueIdleRefunds(db);await sendRefunds(db,client)}
    catch(e){console.error("Wallet refunds paused",e.name)}
    finally{busy=false}
  };
  setTimeout(run,10*60000).unref();
  setInterval(run,6*3600000).unref();
}
