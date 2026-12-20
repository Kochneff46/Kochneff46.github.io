(() => {
  'use strict';
  const scene = document.querySelector('.agp-gate-scene');
  if (!scene) return;
  const canvas = scene.querySelector('canvas'), still = scene.querySelector('img');
  const media = matchMedia('(prefers-reduced-motion: reduce)');
  const connection = navigator.connection;
  if (!canvas || connection?.saveData) return;
  const ctx = canvas.getContext('2d', {alpha:false});
  const count = Number(scene.dataset.count);
  if (!ctx || !Number.isInteger(count) || count < 2) return;
  const roi = (scene.dataset.roi || '').split(',').map(Number);
  const patchMode = roi.length === 4 && roi.every(Number.isFinite);
  const prefix = scene.dataset.dir, cache = new Map(), pending = new Set(), failed = new Set();
  const radius = 3;
  const url = i => prefix + '/' + String(i).padStart(2,'0') + '.webp' + (scene.dataset.revision ? '?v=' + encodeURIComponent(scene.dataset.revision) : '');
  const offsets = {"sectional":[0,3928,7722,11642,15618,19592,23668,27854,32138,36496,40882,45340,49850,54362,59122,63816,68596,73322,78150,83038,87986,92906,97624,102580,107518,112514,117502,122436,127464,132528,137656,142438,147208,152080,156960,161846,166870,171932,177006,182360,187704,192994,198252,203408,208528,213716,218848,224002,229190],"swing":[0,26264,53588,81356,109664,138376,167428,197124,227560,258510,289560,320840,352850,384784,416304,448702,480856,513764,547494,580480,615050,649566,685270,721636,757180,790538,824060,860634,897130,933832,971284,1010536,1050312,1089696,1128772,1169438,1209966,1251830,1294152,1337700,1381546,1425554,1471524,1516094,1558128,1602854,1646648,1692316,1735800],"sliding":[0,21468,42928,64294,85860,107376,129204,151034,173008,195130,217320,239392,261762,284268,306574,328956,351616,374132,397002,419888,443064,466414,489818,513322,536568,560286,584104,607976,632128,656370,680518,704888,729334,753840,778246,802652,827088,851792,876344,900884,925576,950286,975018,999684,1024522,1049330,1074130,1099124,1123922]}[prefix.split('/').pop()];
  let framePack;
  function setFrameSource(frame,i) {
    if (!offsets || i === 0) { frame.src = url(i); return; }
    framePack ||= fetch(prefix + '/frames.bin?v=20261220').then(r => {
      if (!r.ok) throw new Error('Frame file unavailable');
      return r.arrayBuffer();
    });
    framePack.then(data => {
      const start = offsets[i-1], end = offsets[i];
      if (!Number.isInteger(start) || !Number.isInteger(end) || end > data.byteLength) {
        frame.onerror();
        return;
      }
      const objectUrl = URL.createObjectURL(new Blob([data.slice(start,end)], {type:'image/webp'}));
      frame.addEventListener('load', () => URL.revokeObjectURL(objectUrl), {once:true});
      frame.addEventListener('error', () => URL.revokeObjectURL(objectUrl), {once:true});
      frame.src = objectUrl;
    }, () => frame.onerror());
  }
  let raf = 0, target = 0, displayed = -1, active = 0, direction = 1;
  let policyPrefetch = !(connection && /(^|-)2g$/.test(connection.effectiveType || ''));
  function fetchFrame(i) {
    if (i < 0 || i >= count || active >= 4 || cache.has(i) || pending.has(i) || failed.has(i)) return;
    if (!policyPrefetch && i !== target && i !== 0) return;
    active++; pending.add(i);
    const frame = new Image();
    frame.decoding = 'async';
    frame.onload = () => {active--;pending.delete(i);cache.set(i,frame);schedule();};
    frame.onerror = () => {active--;pending.delete(i);failed.add(i);schedule();};
    setFrameSource(frame,i);
  }
  function draw() {
    raf = 0;
    if (media.matches) {
      canvas.classList.remove('agp-ready');displayed = -1;
      scene.dataset.rendered = 'still';return;
    }
    const root = document.scrollingElement || document.documentElement;
    const available = Math.max(1,root.scrollHeight - root.clientHeight);
    const progress = Math.max(0,Math.min(1,root.scrollTop / available));
    const nextTarget = Math.round(progress * (count - 1));
    if (nextTarget !== target) direction = nextTarget > target ? 1 : -1;
    target = nextTarget;
    scene.dataset.target = String(target);
    if (still.complete && still.naturalWidth && !cache.has(0)) cache.set(0,still);
    fetchFrame(target);
    for (const i of cache.keys()) {
      if (i !== 0 && i !== displayed && Math.abs(i-target) > radius + 1) cache.delete(i);
    }
    for (let d=1;d<=radius && active<4;d++) {
      fetchFrame(target+d*direction);fetchFrame(target-d*direction);
      if (!policyPrefetch) break;
    }
    let nearest = -1, distance = Infinity;
    for (const i of cache.keys()) {
      if (Math.abs(i-target) < distance) {distance=Math.abs(i-target);nearest=i;}
    }
    if (nearest === -1 || nearest === displayed) return;
    const frame = cache.get(nearest);
    const base = cache.get(0);
    if (patchMode && (!base || (nearest !== 0 && (frame.naturalWidth !== roi[2] || frame.naturalHeight !== roi[3])))) return;
    const full = patchMode ? base : frame;
    if (canvas.width !== full.naturalWidth || canvas.height !== full.naturalHeight) {
      canvas.width=full.naturalWidth;canvas.height=full.naturalHeight;
    }
    ctx.drawImage(full,0,0,canvas.width,canvas.height);
    if (patchMode && nearest !== 0) ctx.drawImage(frame,roi[0],roi[1],roi[2],roi[3]);
    canvas.classList.add('agp-ready');
    displayed = nearest;
    scene.dataset.rendered = String(displayed);
  }
  function schedule() {if (!raf) raf = requestAnimationFrame(draw);}
  still.addEventListener('load',schedule);
  addEventListener('scroll',schedule,{passive:true});
  addEventListener('resize',schedule,{passive:true});
  addEventListener('pageshow',schedule);
  media.addEventListener?.('change',schedule);
  schedule();
})();
