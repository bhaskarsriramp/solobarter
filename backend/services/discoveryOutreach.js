import router from "../routes/adminOutreach.js";
import {isAdmin} from "./discoveryAdmin.js";
import {processNewLeads,sendDue,checkReplies} from "./outreach.js";
import {OutreachLead, OutreachMailbox, OutreachCampaign, OutreachOptout, OutreachSettings} from "../models/Outreach.js";

export async function installOutreach(app) {
  // The production API uses autoIndex:false. Only create indexes belonging to this module.
  for(const model of [OutreachLead,OutreachMailbox,OutreachCampaign,OutreachOptout,OutreachSettings]){
    await model.createIndexes();
  }
  await OutreachSettings.updateOne({key:"main"},{$setOnInsert:{
    key:"main",followUpEnabled:false,
    guidance:"Write a short, specific note to another founder. Mention one real feature and explain how listing on solosaas.co can help them discover relevant products and get discovered. End with a simple invitation. No promises of traction or free access.",
    followUpGuidance:"Write a short, friendly check-in. Ask whether the product is a fit for founder discovery. Do not imply a prior reply."
  }},{upsert:true});
  app.use("/api/discovery/admin/outreach",(req,res,next)=>{
    if(!isAdmin(req.founder))return res.status(403).json({error:"Admin access required."});
    req.user={email:req.founder._id,role:"admin"};
    next();
  },router);
}

// Single-instance systemd service. Do not overlap ticks of the same job.
export function startOutreach(){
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
