/**
 * The order of "Tools for you", in blocks of 15. Every load builds a new order, so products take turns:
 * whoever this founder has seen least goes first, then whoever all founders have seen least, then chance.
 */
export const BLOCK=15;
// P paid, B best match, T least shown so far, N new. Free products fill any spot its own group can't.
const SPOTS=["P","P","P","B","T","N","B","T","B","N","T","B","N","T","B"];
export const PAID=SPOTS.filter(s=>s==="P").length;
export const NEW_DAYS=7;

/** `items`: {domain,score,reverse,fresh,mine,total}. `paid`: domains that may take a paid spot. Returns domains in order. */
export function arrange(items,paid=new Set(),random=Math.random){
  const luck=new Map(items.map(i=>[i,random()]));
  const turn=(a,b)=>a.mine-b.mine||a.total-b.total||luck.get(a)-luck.get(b);
  const strong=(a,b)=>b.score-a.score||b.reverse-a.reverse||turn(a,b);
  const matches=items.filter(i=>i.score>0),free=matches.filter(i=>!paid.has(i.domain));
  const groups={P:matches.filter(i=>paid.has(i.domain)).sort(turn),B:[...free].sort(strong),T:[...free].sort(turn),N:free.filter(i=>i.fresh).sort(turn)};
  const order=[],used=new Set(),at={P:0,B:0,T:0,N:0};
  const next=group=>{
    const list=groups[group];
    while(at[group]<list.length&&used.has(list[at[group]]))at[group]++;
    return list[at[group]];
  };
  while(used.size<matches.length){
    for(const spot of SPOTS){
      // Paid products pass their own spots only when no free match is left.
      const pick=next(spot)||next("B")||next("P");
      if(!pick)break;
      used.add(pick);order.push(pick.domain);
    }
  }
  const others=items.filter(i=>!i.score).sort((a,b)=>b.reverse-a.reverse||turn(a,b));
  return [...order,...others.map(i=>i.domain)];
}
