import test from "node:test";
import assert from "node:assert/strict";
import {spawnSync} from "node:child_process";
import {mkdtempSync,writeFileSync,unlinkSync,rmdirSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {randomBytes} from "node:crypto";

test("production ignores .env and only uses injected MongoDB and Razorpay settings",t=>{
  const cwd=mkdtempSync(join(tmpdir(),"solo-config-"));
  const file=join(cwd,".env");
  writeFileSync(file,"MONGO_URI=local-only\nRZP_KEY_SECRET=local-only\nADS_PAYMENTS_ENABLED=on\n");
  t.after(()=>{unlinkSync(file);rmdirSync(cwd)});
  const env={NODE_ENV:"production",JWT_SECRET:randomBytes(32).toString("hex"),
    CODE_VAULT_KEY:randomBytes(32).toString("hex")};
  const run=(vars,check)=>spawnSync(process.execPath,["--input-type=module","-e",
    'import c from '+JSON.stringify(new URL("./config.js",import.meta.url).href)+';'+check],
    {cwd,env:{...env,...vars},encoding:"utf8"});
  const missing=run({},"");
  assert.equal(missing.status,1);
  assert.match(missing.stderr,/Missing required setting MONGO_URI/);
  assert.equal(run({MONGO_URI:"server"},"if(c.mongoUri!=='server'||c.ads.secret||c.ads.payments) process.exit(2)").status,0);
  assert.equal(run({MONGO_URI:"server",RZP_KEY_ID:"id",RZP_KEY_SECRET:"secret",RZP_WEBHOOK_SECRET:"hook"},
    "if(c.ads.key!=='id'||c.ads.secret!=='secret'||c.ads.webhook!=='hook') process.exit(2)").status,0);
  assert.equal(run({NODE_ENV:"development"},"if(c.mongoUri!=='local-only') process.exit(2)").status,0);
});
