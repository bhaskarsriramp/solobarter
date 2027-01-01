import test from "node:test";
import assert from "node:assert/strict";
import {provesDomain} from "./services/ownership.js";

test("Only an address on the product's own domain proves ownership",()=>{
  for(const [email,domain] of [["a@tool.com","tool.com"],["a@tool.com","app.tool.com"],["a@tool.co.uk","tool.co.uk"]])assert.equal(provesDomain(email,domain),true,email+" "+domain);
  for(const [email,domain] of [["a@other.com","tool.com"],["a@mytool.com","tool.com"],["a@tool.com","mytool.com"],["a@app.tool.com","tool.com"],["a@tool.com.evil.io","tool.com"],
    ["a@gmail.com","gmail.com"],["a@zoho.com","mail.zoho.com"],["a@yopmail.com","yopmail.com"],["a@com","tool.com"],["","tool.com"],[null,"tool.com"]])assert.equal(provesDomain(email,domain),false,email+" "+domain);
});
