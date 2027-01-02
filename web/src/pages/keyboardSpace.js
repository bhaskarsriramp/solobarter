/**
 * Phones lay the keyboard over the page and slide the page around to show the cursor. If a window reaches under
 * the keyboard, iPhones slide it again on every letter. So while the keyboard is open, html has `is-typing`, and
 * windows use these to fit the part that can be seen:
 *   --view-top, --view-height  the visible part of the screen
 *   --keyboard                 the covered part below it
 *   --key-bar                  room for the buttons iOS 26 floats over the page, just above the keyboard
 */
const view=window.visualViewport,root=document.documentElement,names=["--view-top","--view-height","--keyboard","--key-bar"];
const safari=Number(navigator.userAgent.match(/Version\/(\d+)/)?.[1]||26);
const bar=window.CSS?.supports("-webkit-touch-callout","none")&&safari>=26?60:0;
function measure(){
  // While zoomed in, the visible part is smaller for another reason.
  const open=view.scale<=1.05&&root.clientHeight-view.height>120;
  const opened=open&&!root.classList.contains("is-typing");
  root.classList.toggle("is-typing",open);
  if(!open)return names.forEach(n=>root.style.removeProperty(n));
  const top=Math.max(0,Math.round(view.offsetTop)),height=Math.round(view.height);
  [top,height,Math.max(0,root.clientHeight-top-height),bar].forEach((n,i)=>root.style.setProperty(names[i],n+"px"));
  // The window just got shorter. Bring the field into view now, not on the first letter.
  const field=document.activeElement;
  if(opened&&field?.closest("dialog"))field.scrollIntoView({block:"nearest"});
}
if(view){view.addEventListener("resize",measure);view.addEventListener("scroll",measure)}
