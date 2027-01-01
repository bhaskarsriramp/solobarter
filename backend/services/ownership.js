import {FREE_EMAIL_PROVIDERS} from "./emailAuth.js";
import {isDisposableDomain} from "./disposableEmail.js";
import {isAdmin} from "./discoveryAdmin.js";

// Anyone can get an address here, so one never proves ownership of the provider's own website.
const shared=new Set([...FREE_EMAIL_PROVIDERS,"zoho.in","zohomail.com","zohomail.in","yahoo.co.in","yahoo.co.uk","yahoo.in","rediffmail.com","hey.com","fastmail.com",
  "pm.me","tuta.com","tutanota.com","tuta.io","yandex.ru","mail.ru","gmx.net","gmx.de","web.de","qq.com","163.com","126.com","naver.com","hotmail.co.uk","outlook.in","duck.com"]);

/** True when a verified address is on the product's own domain. An address on example.com also covers app.example.com, never the other way round. */
export function provesDomain(email,domain){
  const host=String(email||"").split("@")[1];
  return !!host&&host.includes(".")&&!shared.has(host)&&!isDisposableDomain(host)&&(domain===host||domain.endsWith("."+host));
}

/** The login alone is enough: an address on the domain, or the SoloSaaS admin. */
export const provenByLogin=(u,domain)=>isAdmin(u)||provesDomain(u._id,domain);

/** Confirmed owners of each product: a login email on the domain, a claimed invitation or an admin grant. Being connected to a product is not proof. */
export async function ownersOf(db,products,session){
  const domains=products.map(p=>p.domain);
  const claims=await db.collection("productInvites").find({domain:{$in:domains},usedAt:{$exists:true},deletedAt:{$exists:false},linkedTo:{$exists:true}},{projection:{domain:1,linkedTo:1},session}).toArray();
  const grants=await db.collection("productAnalyticsAccess").find({_id:{$in:products.map(p=>p._id)}},{session}).toArray();
  const people=await db.collection("founders").find({domains:{$in:domains},verifiedAt:{$type:"date"}},{projection:{domains:1,verifiedAt:1},session}).toArray();
  return new Map(products.map(p=>[p.domain,new Set([
    ...claims.filter(c=>c.domain===p.domain).map(c=>c.linkedTo),
    ...grants.filter(g=>String(g._id)===String(p._id)).map(g=>g.email),
    ...people.filter(u=>u.domains.includes(p.domain)&&provenByLogin(u,p.domain)).map(u=>u._id)])]));
}
export async function isOwner(db,email,domain,session){
  const p=await db.collection("listings").findOne({domain},{projection:{domain:1},session});
  return !!p&&(await ownersOf(db,[p],session)).get(domain).has(email);
}
