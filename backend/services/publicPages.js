import {ownersOf} from "./ownership.js";
import {productPage,missingPage,productSitemap} from "../../web/seo/product.mjs";

/** Public product pages: /products/example.com, and the sitemap that lists the confirmed ones. */
export function installPublicPages(app,{db,wrap}){
  const listings=db.collection("listings");
  let recent={at:0,rows:[]};
  /** Products whose founder confirmed them, newest first. Kept for a minute, so many visits cost one lookup. */
  async function confirmed(){
    if(Date.now()-recent.at<60000)return recent.rows;
    const rows=await listings.find({scannedAt:{$exists:true}},{projection:{domain:1,name:1,category:1,offers:1,updatedAt:1}}).sort({updatedAt:-1}).limit(5000).toArray();
    const owners=await ownersOf(db,rows);
    recent={at:Date.now(),rows:rows.filter(p=>owners.get(p.domain).size)};
    return recent.rows;
  }
  const html=(res,status,page,seconds)=>res.status(status).set("Cache-Control",seconds?"public, max-age="+seconds:"no-store").type("html").send(page);
  app.get("/products/:domain",wrap(async(req,res)=>{
    const domain=req.params.domain.toLowerCase();
    if(!/^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(domain)||domain.length>253)return html(res,404,missingPage());
    if(req.path!=="/products/"+domain)return res.redirect(301,"/products/"+domain);
    const p=await listings.findOne({domain,scannedAt:{$exists:true}});
    const owned=!!p&&(await ownersOf(db,[p])).get(domain).size>0;
    // Anyone can scan any website, so a scan alone never publishes a page.
    if(!p||!(owned||p.seededAt))return html(res,404,missingPage());
    const shared=m=>(m.category===p.category?1:0)+(m.offers||[]).filter(o=>p.offers?.includes(o)).length;
    const more=(await confirmed()).filter(m=>m.domain!==domain).sort((a,b)=>shared(b)-shared(a)).slice(0,6);
    html(res,200,productPage(p,{owned,more}),300);
  }));
  app.get("/sitemap-products.xml",wrap(async(req,res)=>{
    res.set("Cache-Control","public, max-age=3600").type("application/xml").send(productSitemap(await confirmed()));
  }));
}
