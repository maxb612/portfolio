(function (app) {
  "use strict";

  const ALCOHOL_COLUMN = "Alcool (0/1/NA)";
  const MEAT_COLUMN = "Viande rouge (0/1/NA)";

  function hourColumns() {
    return Array.from({ length: app.config.HOURS }, (_, i) => `${String(i).padStart(2, "0")}h`);
  }

  function invalidFileError(message) {
    const error = new Error(message);
    error.code = "INVALID_FILE";
    return error;
  }

  function parseRows(text) {
    const clean = text.replace(/^\uFEFF/, "");
    const rows = [];
    let row = [];
    let field = "";
    let quoted = false;

    for (let i = 0; i < clean.length; i++) {
      const ch = clean[i];
      if (quoted) {
        if (ch === '"' && clean[i + 1] === '"') {
          field += '"';
          i++;
        } else if (ch === '"') {
          quoted = false;
        } else {
          field += ch;
        }
      } else if (ch === '"') {
        quoted = true;
      } else if (ch === ",") {
        row.push(field);
        field = "";
      } else if (ch === "\n") {
        row.push(field.replace(/\r$/, ""));
        rows.push(row);
        row = [];
        field = "";
      } else {
        field += ch;
      }
    }

    if (field.length || row.length) {
      row.push(field.replace(/\r$/, ""));
      rows.push(row);
    }
    return rows;
  }

  // Préserve "NA" et les cases vides comme "NA" pour ne jamais les convertir en "0".
  function normalizeFlag(raw) {
    const value = (raw ?? "").trim();
    return value === "0" || value === "1" ? value : "NA";
  }

  function parse(text) {
    if (typeof text !== "string") throw invalidFileError("Contenu CSV invalide.");
    const rows = parseRows(text);
    if (!rows.length) throw invalidFileError("Fichier CSV vide.");

    const headers = rows.shift();
    const indexByName = new Map(headers.map((name, index) => [name, index]));
    const hoursCols = hourColumns();
    const required = ["Date", "Année", "Mois", ...hoursCols, ALCOHOL_COLUMN, MEAT_COLUMN, "Statut"];

    for (const column of required) {
      if (!indexByName.has(column)) {
        throw invalidFileError(`Colonne manquante : ${column}`);
      }
    }

    const dataRows = rows.filter(r => r.length > 1 || r[0]);
    if (!dataRows.length) throw invalidFileError("Aucune ligne de données.");

    const idxDate = indexByName.get("Date");
    const idxYear = indexByName.get("Année");
    const idxMonth = indexByName.get("Mois");
    const idxStatus = indexByName.get("Statut");
    const idxAlcohol = indexByName.get(ALCOHOL_COLUMN);
    const idxMeat = indexByName.get(MEAT_COLUMN);
    const idxNote = indexByName.get("Note"); // absente des anciens fichiers
    const idxHours = hoursCols.map(name => indexByName.get(name));

    const days = dataRows.map(values => ({
      date: (values[idxDate] ?? "").trim(),
      year: Number(values[idxYear]),
      month: Number(values[idxMonth]),
      status: values[idxStatus] ?? "",
      hours: idxHours.map(idx => (values[idx] ?? "").trim()),
      alcohol: normalizeFlag(values[idxAlcohol]),
      redMeat: normalizeFlag(values[idxMeat]),
      note: (values[idxNote] ?? "").trim()
    }));

    return days.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
  }

  app.csv = { parse };
})(globalThis.MyYear ??= {});
