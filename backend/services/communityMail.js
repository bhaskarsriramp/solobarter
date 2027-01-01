/** The email a maker gets about new comments and reviews: subject, plain text and HTML. */
const site="https://solosaas.co";
export const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[c]);
const line=s=>String(s??"").replace(/[\r\n\t]+/g," ").trim();
/** Anyone can post, so links are left out of our emails and stay on the site. */
export function excerpt(value,max=320){
  const s=String(value??"").replace(/(?:https?:\/\/|www\.)\S+/gi,"[link]").replace(/\b[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,}\/\S*/gi,"[link]").trim();
  const letters=[...s];
  return letters.length>max?letters.slice(0,max).join("").trimEnd()+"…":s;
}
export const font="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;";

export function productLink(domain,section){
  return site+"/?"+new URLSearchParams({discover:domain,view:domain,section});
}
function card(p){
  const stars=p.kind==="review"?`<div style="font-size:18px;line-height:1;letter-spacing:2px;margin:0 0 10px" role="img" aria-label="${p.rating} out of 5 stars"><span style="color:#f5a524">${"★".repeat(p.rating)}</span><span style="color:#d3d9e6">${"★".repeat(5-p.rating)}</span></div>`:"";
  const extra=[["What works",p.good],["Could be better",p.better]].filter(([,v])=>v)
    .map(([k,v])=>`<div style="margin-top:12px;font-size:14px;color:#5b687f">${k}<div style="font-size:15px;color:#14213b;font-weight:600">${esc(excerpt(v,160))}</div></div>`).join("");
  return `<tr><td style="padding:0 0 14px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td style="background:#f6f7fb;border-radius:12px;padding:18px 20px;${font}">
<div style="font-size:15px;color:#14213b;margin:0 0 8px"><strong>${esc(p.name)}</strong>${p.product?`<span style="color:#5b687f"> · ${esc(p.product)}</span>`:""}</div>${stars}
<div style="font-size:16px;line-height:1.55;color:#14213b;white-space:pre-line;word-break:break-word">${esc(excerpt(p.body))}</div>${extra}</td></tr></table></td></tr>`;
}

/** The shared frame of every notice. `body` is ready-made rows; everything else is escaped here. Without `link`, `body` brings its own buttons. */
export function mailLayout({title,preview,intro,body,more="",link,action,why,links}){
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>${esc(title)}</title></head>
<body style="margin:0;padding:0;background:#eef0f5"><div style="display:none;max-height:0;overflow:hidden;opacity:0">${esc(preview)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#eef0f5"><tr><td align="center" style="padding:32px 14px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:16px">
<tr><td style="padding:24px 28px 0;${font}"><table role="presentation" cellpadding="0" cellspacing="0"><tr><td><img src="${site}/logo-128.png" width="32" height="32" alt="" style="display:block;border:0"></td><td style="padding-left:9px;font-size:18px;font-weight:700;letter-spacing:-.4px;color:#101116;${font}">SoloSaaS</td></tr></table></td></tr>
<tr><td style="padding:26px 28px 4px;${font}"><h1 style="margin:0 0 8px;font-size:24px;line-height:1.25;letter-spacing:-.5px;color:#101116">${esc(title)}</h1><p style="margin:0 0 22px;font-size:16px;line-height:1.55;color:#454f63">${esc(intro)}</p></td></tr>
<tr><td style="padding:0 28px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0">${body}</table>${more?`<p style="margin:0 0 14px;font-size:14px;color:#5b687f;${font}">${esc(more)}</p>`:""}</td></tr>
${link?`<tr><td style="padding:8px 28px 30px"><table role="presentation" cellpadding="0" cellspacing="0"><tr><td style="background:#343aff;border-radius:10px"><a href="${esc(link)}" style="display:inline-block;padding:13px 24px;font-size:16px;font-weight:600;color:#ffffff;text-decoration:none;${font}">${esc(action)}</a></td></tr></table></td></tr>`:`<tr><td style="height:14px"></td></tr>`}
<tr><td style="border-top:1px solid #e6e9f1;padding:18px 28px 24px;font-size:13px;line-height:1.55;color:#5b687f;${font}">${esc(why)}<br>${links.map(([label,url])=>`<a href="${esc(url)}" style="color:#5b687f">${esc(label)}</a>`).join(" · ")}</td></tr>
</table></td></tr></table></body></html>`;
}
/** One message in a grey box. */
export const mailNote=words=>`<tr><td style="padding:0 0 12px"><div style="background:#f6f7fb;border-radius:12px;padding:16px 20px;font-size:16px;line-height:1.55;color:#14213b;white-space:pre-line;word-break:break-word;${font}">${esc(words)}</div></td></tr>`;

export function communityEmail({product,domain,posts,unsubscribe}){
  const name=line(product||domain),shown=posts.slice(0,5),more=posts.length-shown.length;
  const reviews=posts.filter(p=>p.kind==="review").length,comments=posts.length-reviews;
  const count=(n,word)=>n?n+" new "+word+(n>1?"s":""):"";
  const only=posts.length===1?posts[0]:null;
  const title=only?line(only.name)+(only.kind==="review"?" reviewed ":" commented on ")+name:
    [count(comments,"comment"),count(reviews,"review")].filter(Boolean).join(" and ")+" on "+name;
  const intro=only?.kind==="review"?"A founder shared their experience with your product.":
    only?"A quick answer helps them, and every founder who reads it later.":"Here is what founders posted since our last email.";
  const link=productLink(domain,comments?"comments":"reviews");
  const action=only?.kind==="review"?"Read the review":only?"Reply to "+[...line(only.name)].slice(0,24).join(""):"See what they said";
  const preview=only?excerpt(only.body,100):intro;
  const text=[title,"",intro,"",...shown.flatMap(p=>[line(p.name)+(p.product?" ("+line(p.product)+")":"")+(p.kind==="review"?" - "+p.rating+" out of 5 stars":""),excerpt(p.body),
    ...(p.good?["What works: "+excerpt(p.good,160)]:[]),...(p.better?["Could be better: "+excerpt(p.better,160)]:[]),""]),
    ...(more>0?["And "+more+" more on SoloSaaS.",""]:[]),action+": "+link,"",
    "You get this email because "+name+" is connected to your SoloSaaS account.","Stop these emails: "+unsubscribe].join("\n");
  const html=mailLayout({title,preview,intro,body:shown.map(card).join(""),more:more>0?"And "+more+" more on SoloSaaS.":"",link,action,
    why:"You get this email because "+name+" is connected to your SoloSaaS account.",links:[["Stop emails about comments and reviews",unsubscribe]]});
  return {subject:title.slice(0,150),text,html};
}
