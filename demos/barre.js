// Rappel « fausses données » et retour au portfolio, communs à toutes les démos.
// Isolé dans un shadow DOM pour ne rien changer au style des applis.
(() => {
  const here = document.currentScript.src, box = document.createElement('div'), root = box.attachShadow({mode: 'open'});
  const bilingual = /\/(mymoney|myyear|trente-ans|sites)\//.test(location.pathname); // les autres applis n'existent qu'en français
  let chosen = 'en';
  try { if (localStorage.getItem('portfolio-lang') === 'fr') chosen = 'fr'; } catch {}
  root.innerHTML = `<style>
    div{position:fixed;left:12px;bottom:12px;z-index:2147483000;display:flex;align-items:center;gap:12px;max-width:calc(100vw - 24px);box-sizing:border-box;padding:6px 14px 6px 6px;border-radius:6px;background:#2b1230;color:#f6effc;font:500 14px/1.3 "Trebuchet MS",sans-serif;box-shadow:0 4px 18px #0005}
    a{flex:none;display:flex;align-items:center;gap:8px;min-height:40px;padding:0 14px 0 10px;border-radius:4px;background:#f6cf4b;color:#2b1230;font-weight:700;text-decoration:none}
    a:hover{background:#ffe07a}
    a:focus-visible{outline:3px solid #f6effc;outline-offset:2px}
    svg{width:18px;height:18px;fill:none;stroke:currentColor;stroke-width:2.5;stroke-linecap:round;stroke-linejoin:round}
    @media print{div{display:none}}
  </style><div><a><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 12H5M11 5l-7 7 7 7"/></svg><b></b></a><span></span></div>`;
  const link = root.querySelector('a'), back = root.querySelector('b'), note = root.querySelector('span');
  link.href = new URL('../index.html', here).href;
  function write() {
    const fr = (bilingual ? document.documentElement.lang : chosen) === 'fr';
    box.lang = fr ? 'fr' : 'en';
    back.textContent = fr ? 'Retour au portfolio' : 'Back to portfolio';
    note.textContent = fr ? 'Démo, fausses données' : bilingual ? 'Demo, fake data' : 'Demo, fake data. App in French';
  }
  write();
  new MutationObserver(write).observe(document.documentElement, {attributes: true, attributeFilter: ['lang']});
  document.body.append(box);
})();
