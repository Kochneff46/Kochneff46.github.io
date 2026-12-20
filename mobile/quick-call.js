(() => {
  'use strict';
  const floating=document.querySelector('.agp-quick-call');
  if (!floating || !('IntersectionObserver' in window)) return;
  const inline=Array.from(document.querySelectorAll('a[href^="tel:"]')).filter(a=>a!==floating);
  if (!inline.length) return;
  let observer, pending=0;
  const visible=new Set();
  const sync=()=>{floating.hidden=visible.size>0 && document.activeElement!==floating;};
  function scan(){
    pending=0;
    observer?.disconnect();
    visible.clear();
    const stage=document.querySelector('.agp-gate-scene');
    const height=stage && getComputedStyle(stage).position==='sticky' ? stage.offsetHeight : 0;
    const inset=Math.min(height,Math.max(0,innerHeight-100));
    observer=new IntersectionObserver(entries=>{
      for(const entry of entries){
        if(!entry.isIntersecting || entry.intersectionRatio<.98) visible.delete(entry.target);
        else visible.add(entry.target);
      }
      sync();
    },{threshold:[0,.98,1],rootMargin:`-${inset}px 0px -12px 0px`});
    inline.forEach(a=>observer.observe(a));
  }
  const schedule=()=>{if(!pending) pending=requestAnimationFrame(scan);};
  addEventListener('resize',schedule,{passive:true});
  floating.addEventListener('blur',sync);
  scan();
})();
