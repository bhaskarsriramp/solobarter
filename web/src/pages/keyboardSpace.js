/** Phones lay the keyboard over the page. `--keyboard` is its height, so a window at the bottom can sit above it. */
const view=window.visualViewport,root=document.documentElement;
function measure(){
  // While zoomed in, the visible part is smaller for another reason.
  const hidden=view.scale>1.05?0:Math.round(root.clientHeight-view.height-view.offsetTop);
  root.style.setProperty("--keyboard",(hidden>80?hidden:0)+"px");
}
if(view){view.addEventListener("resize",measure);view.addEventListener("scroll",measure)}
