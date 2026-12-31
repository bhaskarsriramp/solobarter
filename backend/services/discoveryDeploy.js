import {createRemoteJWKSet,jwtVerify} from "jose";
import {writeFile,rename} from "node:fs/promises";
import {randomUUID} from "node:crypto";

const issuer="https://token.actions.githubusercontent.com";
const keys=createRemoteJWKSet(new URL(issuer+"/.well-known/jwks"));
const repo="bhaskarsriramp/solobarter";
const ref="refs/heads/discovery-production";
const required={
  repository:repo,repository_id:"1464382359",repository_owner_id:"195995783",
  ref,event_name:"push",
  workflow_ref:repo+"/.github/workflows/discovery.yml@"+ref
};

export async function verifiedRevision(token,verifyWith=keys){
  const {payload}=await jwtVerify(token,verifyWith,{
    issuer,audience:"https://solosaas.co/api/deploy/discovery",
    algorithms:["RS256"],maxTokenAge:"5m",requiredClaims:["exp"]
  });
  if(Object.entries(required).some(([key,v])=>payload[key]!==v) ||
     typeof payload.sha!=="string" || !/^[a-f0-9]{40}$/.test(payload.sha) ||
     payload.workflow_sha!==payload.sha)throw new Error("Wrong deployment identity");
  return payload.sha;
}

// The web service can only signal the independent VM worker with a commit ID.
export async function queueDiscovery(req,res){
  res.set("Cache-Control","no-store");
  const match=/^Bearer (\S+)$/.exec(req.get("authorization")||"");
  if(!match)return res.sendStatus(401);
  let sha;
  try{sha=await verifiedRevision(match[1])}catch{return res.sendStatus(403)}
  const tmp="/run/solo-deploy/"+randomUUID();
  await writeFile(tmp,sha+"\n",{flag:"wx",mode:0o600});
  await rename(tmp,"/run/solo-deploy/pending");
  res.status(202).json({sha});
}
