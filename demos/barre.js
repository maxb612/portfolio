// Rappel « démo » commun à toutes les applis : isolé dans un shadow DOM pour ne rien changer à leur style.
(() => {
  const here = document.currentScript.src, box = document.createElement('div'), root = box.attachShadow({mode: 'open'});
  root.innerHTML = `<style>
    div{position:fixed;left:12px;bottom:12px;z-index:2147483000;display:flex;align-items:center;gap:12px;max-width:calc(100vw - 24px);padding:6px 6px 6px 14px;border-radius:6px;background:#2b1230;color:#f6effc;font:500 14px/1.3 "Trebuchet MS",sans-serif;box-shadow:0 4px 18px #0005}
    a{flex:none;display:flex;align-items:center;min-height:36px;padding:0 12px;border-radius:4px;background:#f6cf4b;color:#2b1230;font-weight:700;text-decoration:none}
    a:focus-visible{outline:3px solid #f6effc;outline-offset:2px}
    @media print{div{display:none}}
  </style><div><span>Démo, données inventées</span><a>Portfolio</a></div>`;
  root.querySelector('a').href = new URL('../index.html', here).href;
  document.body.append(box);
})();
