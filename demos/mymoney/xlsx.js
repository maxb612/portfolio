// Lecteur .xlsx minimal, sans dépendance (navigateur et Node) : valeurs calculées + formules.
const td = new TextDecoder();

async function inflate(bytes) {
  const s = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  return new Uint8Array(await new Response(s).arrayBuffer());
}

function unzip(u8) {
  const dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
  let e = u8.length - 22;
  while (e >= 0 && dv.getUint32(e, true) !== 0x06054b50) e--;
  if (e < 0) throw new Error('not-xlsx');
  const files = new Map();
  let p = dv.getUint32(e + 16, true);
  for (let i = dv.getUint16(e + 10, true); i > 0; i--) {
    const method = dv.getUint16(p + 10, true), size = dv.getUint32(p + 20, true);
    const nl = dv.getUint16(p + 28, true), xl = dv.getUint16(p + 30, true), cl = dv.getUint16(p + 32, true);
    const off = dv.getUint32(p + 42, true);
    const start = off + 30 + dv.getUint16(off + 26, true) + dv.getUint16(off + 28, true);
    const raw = u8.subarray(start, start + size);
    files.set(td.decode(u8.subarray(p + 46, p + 46 + nl)), async () => td.decode(method === 8 ? await inflate(raw) : raw));
    p += 46 + nl + xl + cl;
  }
  return files;
}

const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
const unesc = s => s.replace(/&(#x[\da-f]+|#\d+|\w+);/gi, (m, k) =>
  k[0] === '#' ? String.fromCodePoint(k[1].toLowerCase() === 'x' ? parseInt(k.slice(2), 16) : +k.slice(1)) : ENT[k] ?? m);
const attr = (s, k) => { const m = s.match(new RegExp(`(?:^|\\s)${k}="([^"]*)"`)); return m ? unesc(m[1]) : undefined; };
const texts = x => [...x.matchAll(/<t(?:\s[^>]*)?>([^<]*)<\/t>/g)].map(m => unesc(m[1])).join('');

export const colNum = c => [...c].reduce((a, x) => a * 26 + x.charCodeAt(0) - 64, 0);
export const colName = n => { let s = ''; while (n) { n--; s = String.fromCharCode(65 + n % 26) + s; n = Math.floor(n / 26); } return s; };

/** Renvoie { nomOnglet: Map(ref -> {v, f?, err?}) } */
export async function readWorkbook(u8) {
  const z = unzip(u8), get = async n => (await z.get(n)?.()) ?? '';
  const wb = await get('xl/workbook.xml');
  if (!wb) throw new Error('not-xlsx');
  const shared = [...(await get('xl/sharedStrings.xml')).matchAll(/<si>([\s\S]*?)<\/si>/g)].map(m => texts(m[1]));
  const rels = {};
  for (const m of (await get('xl/_rels/workbook.xml.rels')).matchAll(/<Relationship [^>]*>/g)) {
    const t = attr(m[0], 'Target');
    rels[attr(m[0], 'Id')] = t[0] === '/' ? t.slice(1) : 'xl/' + t;
  }
  const sheets = {};
  for (const m of wb.matchAll(/<sheet [^>]*>/g)) {
    const cells = new Map();
    for (const c of (await get(rels[attr(m[0], 'r:id')])).matchAll(/<c ([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      if (!c[2]) continue;
      const t = attr(c[1], 't'), raw = c[2].match(/<v(?:\s[^>]*)?>([^<]*)<\/v>/)?.[1], f = c[2].match(/<f[^>]*>([^<]*)<\/f>/)?.[1];
      let v = raw;
      if (t === 's') v = shared[+raw];
      else if (t === 'inlineStr') v = texts(c[2]);
      else if (t === 'str' || t === 'e') v = raw === undefined ? undefined : unesc(raw);
      else if (raw !== undefined) v = +raw;
      if (v === undefined || v === '') { if (!f) continue; v = null; }
      const o = { v };
      if (f) o.f = unesc(f);
      if (t === 'e') o.err = true;
      cells.set(attr(c[1], 'r'), o);
    }
    sheets[attr(m[0], 'name')] = cells;
  }
  return sheets;
}
