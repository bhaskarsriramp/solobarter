import router from "../routes/adminOutreach.js";
import {isAdmin} from "./discoveryAdmin.js";
import {recoverInterrupted,processNewLeads,sendDue,checkReplies} from "./outreach.js";
import {OutreachLead, OutreachMailbox, OutreachCampaign, OutreachOptout, OutreachSettings, DEFAULT_GUIDANCE, DEFAULT_FOLLOWUP} from "../models/Outreach.js";

export async function installOutreach(app) {
  // The production API uses autoIndex:false. Only create indexes belonging to this module.
  for(const model of [OutreachLead,OutreachMailbox,OutreachCampaign,OutreachOptout,OutreachSettings]){
    await model.createIndexes();
  }
  await OutreachSettings.updateOne({key:"main"},{$setOnInsert:{
    key:"main",followUpEnabled:false,
    guidance:DEFAULT_GUIDANCE,
    followUpGuidance:DEFAULT_FOLLOWUP
  }},{upsert:true});
  app.use("/api/discovery/admin/outreach",(req,res,next)=>{
    if(!isAdmin(req.founder))return res.status(403).json({error:"Admin access required."});
    req.user={email:req.founder._id,role:"admin"};
    next();
  },router);
}

// Single-instance systemd service. Do not overlap ticks of the same job.
export function startOutreach(){
  recoverInterrupted().catch(e=>console.error("[outreach] recover",e.name,e.code));
  for(const [job,delay] of [[processNewLeads,30000],[sendDue,60000],[checkReplies,600000]]){
    let busy=false;
    setInterval(async()=>{
      if(busy)return;
      busy=true;
      try{await job()}catch(e){console.error("[outreach]",job.name,e.name,e.code)}
      finally{busy=false}
    },delay).unref();
  }
}
