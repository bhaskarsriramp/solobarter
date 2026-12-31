import React,{useEffect,useRef,useState} from "react";
import {ArrowUpRight,Bookmark,Eye,MapPin,RefreshCw,Layers,Users} from "lucide-react";
import "./productAnalytics.css";

const regions=new Intl.DisplayNames(["en"],{type:"region"});
const country=code=>/^[A-Z]{2}$/.test(code)?regions.of(code):"Unknown";
const ranges={today:"Today","7d":"Last 7 days","30d":"Last 30 days",all:"All time"};
const metrics=[["impression","Impressions","#8944b8"],["view","Page views","#394be1"],["viewers","Unique visitors","#ab2466"],["save","Saves","#00826e"],["visit","Visit clicks","#c35911"]];
function ActivityChart({series,hourly}){
  const host=useRef(null);
  const [width,resize]=useState(600);
  const [hover,setHover]=useState(null);
  const [hidden,hide]=useState([]);
  useEffect(()=>{
    const observer=new ResizeObserver(([entry])=>resize(Math.max(190,entry.contentRect.width)));
    observer.observe(host.current);
    return ()=>observer.disconnect();
  },[]);
  const visible=metrics.filter(([key])=>!hidden.includes(key));
  const max=series.reduce((n,p)=>Math.max(n,...visible.map(([key])=>p[key])),0);
  const magnitude=10**Math.floor(Math.log10(Math.max(1,max/4)));
  const unit=Math.ceil(Math.max(1,max/4)/magnitude)*magnitude;
  const ticks=Math.max(2,Math.ceil(max/unit));
  const left=12+String(ticks*unit).length*7,right=width-26;
  const x=i=>series.length===1?width/2:left+(right-left)*i/(series.length-1);
  const y=n=>173-154*n/(ticks*unit);
  const formatter=new Intl.DateTimeFormat("en-US",hourly?{timeZone:"UTC",hour:"2-digit",minute:"2-digit",hourCycle:"h23"}:{timeZone:"UTC",month:"short",day:"numeric"});
  const selected=hover??series.length-1;
  const point=series[selected];
  const labels=Math.min(series.length,Math.max(2,Math.floor((right-left)/74)+1));
  return <section className="pa-chart">
    <div className="pa-row"><h3>{hourly?"Hourly":"Daily"} activity</h3><small>UTC</small></div>
    <div className="pa-legend">{metrics.map(([key,name,color])=>
      <button key={key} aria-pressed={!hidden.includes(key)} onClick={()=>hide(hidden.includes(key)?hidden.filter(h=>h!==key):visible.length>1?[...hidden,key]:[])}>
        <i style={{background:color}}/>{name}
      </button>)}</div>
    <div ref={host}>
      <svg role="img" aria-label="Product activity over time" width="100%" height="205" viewBox={"0 0 "+width+" 205"}
        onPointerLeave={()=>setHover(null)} onPointerMove={e=>{
          const rect=e.currentTarget.getBoundingClientRect();
          const ratio=((e.clientX-rect.left)*width/rect.width-left)/(right-left);
          setHover(Math.round(Math.max(0,Math.min(1,ratio))*(series.length-1)));
        }}>
        {Array.from({length:ticks+1},(_,i)=><g key={i}>
          <line x1={left} x2={right} y1={y(i*unit)} y2={y(i*unit)} stroke="#e5e9f2"/>
          <text x={left-8} y={y(i*unit)+4} textAnchor="end">{i*unit}</text>
        </g>)}
        {Array.from({length:labels},(_,j)=>{
          const i=labels===1?0:Math.round(j*(series.length-1)/(labels-1));
          return <text key={i} x={x(i)} y="195" textAnchor="middle">{formatter.format(new Date(series[i].time))}</text>;
        })}
        <line x1={x(selected)} x2={x(selected)} y1={12} y2={173} stroke="#a3aec5" strokeDasharray="4 4"/>
        {visible.map(([key,,color],j)=><g key={key}>
          <polyline points={series.map((p,i)=>x(i)+","+y(p[key])).join(" ")} fill="none" stroke={color} strokeWidth="2.5" strokeLinejoin="round" strokeDasharray={["none","7 4","2 4","10 3 2 3","5 3"][j]}/>
          <circle cx={x(selected)} cy={y(point[key])} r={6-j} fill={color} stroke="white"/>
        </g>)}
      </svg>
    </div>
    <div className="pa-readout"><b>{point.time.slice(0,10)} {hourly&&formatter.format(new Date(point.time))}</b>
      {visible.map(([key,name,color])=><span key={key} style={{color}}>{name} <b>{point[key]}</b></span>)}
    </div>
    {series.length>1&&<input type="range" aria-label="Inspect activity by date" min="0" max={series.length-1} value={selected} onChange={e=>setHover(Number(e.target.value))}/>}
    {!max&&<p>No activity for the selected metrics in this period.</p>}
  </section>
}
function Locations({rows,cities}){
  return <div className="pa-table"><table><thead><tr>
    <th>{cities?"City":"Country"}</th><th>Impressions</th><th>Page views</th><th>Unique visitors</th><th>Saves</th><th>Visit clicks</th>
  </tr></thead><tbody>{rows.map(r=><tr key={r.country+"-"+r.city}>
    <td>{cities?r.city+", ":""}{country(r.country)}</td>
    <td>{r.impression}</td><td>{r.view}</td><td>{r.viewers}</td><td>{r.save}</td><td>{r.visit}</td>
  </tr>)}</tbody></table>
    {!rows.length&&<p>{cities?"No city data available.":"No activity recorded yet."}</p>}
  </div>
}

export default function ProductAnalytics({request,product,products,founders=[]}){
  const [selected,select]=useState("");
  const [range,setRange]=useState("all");
  const [version,refresh]=useState(0);
  const [data,setData]=useState(null);
  const [error,warn]=useState("");
  const [cities,showCities]=useState(false);
  const [busy,setBusy]=useState(false);
  const current=product||products.find(p=>p.domain===selected)||products[0];
  const domain=current?.domain;
  useEffect(()=>{
    let active=true;
    warn("");setData(null);
    if(domain)request("GET",undefined,"/api/discovery/analytics?"+new URLSearchParams({domain,range}))
      .then(r=>{if(active)setData(r)}).catch(e=>{if(active)warn(e.message)});
    return ()=>{active=false};
  },[domain,request,version,products,range]);
  async function grant(e){
    e.preventDefault();
    const email=new FormData(e.currentTarget).get("email");
    setBusy(true);warn("");
    try{
      await request("POST",{domain,email},"/api/discovery/admin/analytics-access");
      refresh(v=>v+1);
    }catch(e){warn(e.message)}
    finally{setBusy(false)}
  }
  if(!domain)return <p>No products available.</p>;
  const candidates=founders.filter(f=>f.verifiedAt&&f.domains.includes(domain));
  return <section className="product-analytics" aria-label="Product analytics">
    <div className="pa-row">
      {products?<select aria-label="Product" disabled={busy} value={domain} onChange={e=>select(e.target.value)}>
        {products.map(p=><option key={p.domain} value={p.domain}>{p.name} · {p.domain}</option>)}
      </select>:<h2>{current.name} analytics</h2>}
      <button aria-label="Refresh analytics" onClick={()=>refresh(v=>v+1)}><RefreshCw size={16}/> Refresh</button>
    </div>
    <div className="pa-ranges" role="group" aria-label="Date range">
      {Object.entries(ranges).map(([id,label])=><button key={id} aria-pressed={range===id} onClick={()=>setRange(id)}>{label}</button>)}
    </div>
    {error&&<p role="alert">{error}</p>}
    {!data&&!error&&<p role="status">Loading analytics…</p>}
    {data&&<>
      <div className="pa-cards">
        {[[Layers,"Impressions",data.totals.impression,"Half the listing visible for 1 second"],
          [Eye,"Page views",data.totals.view,"Opened the full profile or dialog"],
          [Users,"Unique visitors",data.totals.viewers,"Distinct profile viewers"],
          [Bookmark,"Unique savers",data.totals.save,data.current+" currently saved"],
          [ArrowUpRight,"Unique Visit clicks",data.totals.visit,"Clicked through to the website"]].map(([Icon,label,n,note])=>
          <div key={label}><span><Icon size={17}/>{label}</span><strong>{n.toLocaleString()}</strong><small>{note}</small></div>)}
      </div>
      {data.series?.length>0&&<ActivityChart series={data.series} hourly={range==="today"}/>}
      <div className="pa-row"><h3><MapPin size={18}/>Visitor locations</h3>
        <div>{["Countries","Cities"].map((name,i)=><button key={name} aria-pressed={cities===!!i} onClick={()=>showCities(!!i)}>{name}</button>)}</div>
      </div>
      <Locations rows={cities?data.cities:data.countries} cities={cities}/>
      {products&&<div className="pa-access"><h3>Founder access</h3>
        {current.seededAt||data.claimed?<p>{data.owner||"Available once the founder claims their invitation."}</p>:
          <form key={domain+data.owner} onSubmit={grant}>
            <p>Confirm ownership before sharing analytics. Only verified accounts connected to this listing appear here.</p>
            <select name="email" aria-label="Founder account" defaultValue={data.owner}>
              <option value="">Admin only</option>
              {candidates.map(f=><option key={f._id}>{f._id}</option>)}
            </select>
            <button disabled={busy}>Update access</button>
          </form>}
      </div>}
    </>}
  </section>
}
