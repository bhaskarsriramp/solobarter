import mongoose from "mongoose";
import config from "../config.js";
import { isAllowedUrl } from "./netGuard.js";
import { CATEGORIES, readSite } from "./siteReader.js";

export async function scan(domain) {
  if (!isAllowedUrl("https://" + domain)) throw new Error("Invalid domain");
  if (!mongoose.connection.readyState) {
    await mongoose.connect(config.mongoUri, {autoCreate:false, autoIndex:false, serverSelectionTimeoutMS:6000});
  }
  const profile = await readSite(domain, undefined, {discovery:true});
  // Do not expose internal quality notes or email addresses from third-party embeds.
  delete profile.quality;
  profile.screenshots = profile.screenshots.filter(url=>isAllowedUrl(url) && !/og[_-]default|placeholder/i.test(url));
  if (!isAllowedUrl(profile.logoUrl)) profile.logoUrl=null;
  if (!profile.contactEmail?.endsWith("@"+domain)) profile.contactEmail = null;
  return {...profile, source:"TinyFish", categories:CATEGORIES, scannedAt:new Date()};
}
