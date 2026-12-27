// Notes du Google Sheet. Sans DOM.
(function (app) {
  "use strict";

  // « | » veut dire « suite de la veille » : « Madrid », puis « | Museo naval » donne « Madrid · Museo naval ».
  // days est trié par date ; le résultat ne contient que les jours qui ont une note.
  function resolve(days) {
    const texts = new Map();
    let base = "";
    let previous = NaN;
    for (const { date, note = "" } of days) {
      const time = Date.parse(date);
      const follows = time - previous === 86400000;
      const continues = note.startsWith("|");
      const own = continues ? note.slice(1).replace(/^\s*\+/, "").trim() : note;
      const start = continues && follows ? base : "";
      base = start || own;
      previous = time;
      const text = start && own ? `${start} · ${own}` : base;
      if (text) texts.set(date, text);
    }
    return texts;
  }

  app.notes = { resolve };
})(globalThis.MyYear ??= {});
