import test from "node:test";
import assert from "node:assert/strict";
import {generateKeyPair,SignJWT} from "jose";
import {verifiedRevision} from "./services/discoveryDeploy.js";

test("Only a current GitHub push from the pinned Discovery workflow can queue its own SHA",async()=>{
  const {privateKey,publicKey}=await generateKeyPair("RS256");
  const ref="refs/heads/discovery-production",repository="bhaskarsriramp/solobarter";
  const sha="a".repeat(40);
  const claims={
    sha,workflow_sha:sha,ref,repository,event_name:"push",repository_id:"1464382359",
    repository_owner_id:"195995783",sub:"repo:"+repository+":ref:"+ref,
    workflow_ref:repository+"/.github/workflows/discovery.yml@"+ref,
    iss:"https://token.actions.githubusercontent.com",aud:"https://solosaas.co/api/deploy/discovery"
  };
  const sign=changes=>new SignJWT({...claims,...changes}).setProtectedHeader({alg:"RS256"})
    .setIssuedAt().setExpirationTime("5m").sign(privateKey);
  assert.equal(await verifiedRevision(await sign({}),publicKey),sha);
  for(const change of [{ref:"refs/heads/solobranch"},{repository_id:"1"},{event_name:"pull_request"},
    {workflow_ref:"another"},{workflow_sha:"b".repeat(40)},{aud:"another"},{iss:"another"}]){
    await assert.rejects(verifiedRevision(await sign(change),publicKey));
  }
  await assert.rejects(verifiedRevision(await sign({}),(await generateKeyPair("RS256")).publicKey));
});
