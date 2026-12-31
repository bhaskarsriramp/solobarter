#!/usr/bin/env node
/** Builds the public pages in memory and stops on mistakes. No npm packages: node seo/check.mjs [--write folder] */
import {mkdirSync,readFileSync,writeFileSync} from "node:fs";
import {dirname,join} from "node:path";
import {publicFiles} from "../web/seo/render.mjs";
import {COMPARE_PAGES} from "../web/seo/compare.mjs";
import {SITE} from "../web/seo/site.mjs";

const files=publicFiles(),problems=[],titles=new Map(),descriptions=new Map();
const llms=readFileSync(new URL("../web/public/llms.txt",import.meta.url),"utf8");
const words=s=>s.toLowerCase().replace(/<[^>]+>/g," ").match(/[a-z0-9$’']+/g)||[];
const runs=p=>{const w=words([p.h1,p.lede,...p.rows.flat(),...(p.pick||[]).flat(2),...p.sections.flat(),...p.faq.flat()].join(" . "));return new Set(w.slice(7).map((_,i)=>w.slice(i,i+8).join(" ")))};
const all=COMPARE_PAGES.map(p=>[p,runs(p)]);
for(const [p,mine] of all){
  for(const [map,key] of [[titles,p.title],[descriptions,p.description]]){if(map.has(key))problems.push(`${p.path} repeats the title or description of ${map.get(key)}`);map.set(key,p.path)}
  if(!/^\d{4}-\d\d-\d\d$/.test(p.updated)||!p.seen)problems.push(`${p.path} needs "updated" (YYYY-MM-DD) and "seen"`);
  if(!p.sources?.length)problems.push(`${p.path} has no sources`);
  if(p.faq.length<2||p.faq.length>6)problems.push(`${p.path} should have 2 to 6 questions`);
  if(!llms.includes(SITE+p.path))problems.push(`${p.path} is missing from web/public/llms.txt`);
  const others=new Set(all.filter(([o])=>o!==p).flatMap(([,r])=>[...r])),shared=[...mine].filter(r=>others.has(r)).length/mine.size;
  if(shared>.1)problems.push(`${p.path}: ${Math.round(shared*100)}% of its wording is on other pages`);
}
const to=process.argv.indexOf("--write");
if(to>0)for(const [name,html] of files){const f=join(process.argv[to+1],name);mkdirSync(dirname(f),{recursive:true});writeFileSync(f,html)}
if(problems.length){console.error(problems.join("\n"));process.exit(1)}
console.log(`${files.size-1} pages are fine.`);
