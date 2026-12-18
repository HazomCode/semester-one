/* شرح — Database practical (العملي)
   Lazy-loaded ONLY on the #practical route; nothing here is in the home payload.
   Students write T-SQL (SQL Server dialect, as in the exam sheet); a small
   translation layer converts the taught subset to SQLite and sql.js (WASM,
   pinned CDN) runs it fully in the browser. No backend, nothing leaves the page.
   The expiry gate lives in app.js (PRACTICAL_END) — this file is only fetched
   while the window is open. Client-side gate only: a static site cannot truly
   hide files from someone who already has the URL. */
(function (root) {
'use strict';

/* ================= T-SQL -> SQLite translation =================
   Supported subset = everything the revision sheet + exam model use:
   CREATE/ALTER/DROP/TRUNCATE, INSERT/UPDATE/DELETE/SELECT, IDENTITY,
   NVARCHAR/VARCHAR/CHAR/DECIMAL/BIT/DATE/DATETIME, N'...', [brackets],
   CREATE DATABASE/USE/GO (friendly no-op), BEGIN TRAN/COMMIT/ROLLBACK,
   SAVE TRAN -> SAVEPOINT, TOP n, GETDATE(), LEN, ISNULL, YEAR/MONTH/DAY,
   EXEC sp_help / sp_rename, PRINT, @@TRANCOUNT, BEGIN TRY/CATCH (runner).
   Known honest limits: NVARCHAR(n) length and "one NULL in UNIQUE" are
   SQL Server rules SQLite does not enforce; ALTER COLUMN type change and
   ADD/DROP CONSTRAINT are accepted with an explanatory note. */

function maskStrings(sql) {
  // Replace string literals + comments with placeholders so keyword rewrites
  // never touch literal text. Returns {masked, restore}.
  const stash = [];
  const masked = sql.replace(/--[^\n]*|\/\*[\s\S]*?\*\/|N?'(?:[^']|'')*'/gi, m => {
    if (m.startsWith('--') || m.startsWith('/*')) return ' ';
    stash.push(m.replace(/^N'/i, "'"));
    return '\u0001' + (stash.length - 1) + '\u0002';
  });
  return { masked, restore: s => s.replace(/\u0001(\d+)\u0002/g, (_, i) => stash[+i]) };
}

function splitStatementsWithLines(code) {
  // Split on semicolons / GO lines, respecting strings and comments.
  // Each statement carries the 1-based line where it starts in the student's
  // code, so errors can be pinpointed in the editor.
  const src = String(code || '');
  const lineAt = idx => src.slice(0, idx).split('\n').length;
  const raw = [];
  let cur = '', curStart = 0, i = 0;
  const push = end => {
    const text = cur.trim();
    if (text) {
      let off = cur.length - cur.trimStart().length;
      // Skip leading comments so the reported line is the code line itself.
      for (;;) {
        const rest = cur.slice(off);
        const cm = rest.match(/^(--[^\n]*\n|\/\*[\s\S]*?\*\/)\s*/);
        if (!cm) break;
        off += cm[0].length;
      }
      raw.push({ text, start: curStart + off });
    }
    cur = ''; curStart = end;
  };
  while (i < src.length) {
    const c = src[i];
    if (c === '-' && src[i + 1] === '-') { const e = src.indexOf('\n', i); const end = e < 0 ? src.length : e; cur += src.slice(i, end); i = end; continue; }
    if (c === '/' && src[i + 1] === '*') { const e = src.indexOf('*/', i + 2); const end = e < 0 ? src.length : e + 2; cur += src.slice(i, end); i = end; continue; }
    if (c === "'") { let j = i + 1; while (j < src.length) { if (src[j] === "'") { if (src[j + 1] === "'") { j += 2; continue; } j++; break; } j++; } cur += src.slice(i, j); i = j; continue; }
    if (c === ';') { push(i + 1); i++; curStart = i; continue; }
    cur += c; i++;
  }
  push(src.length);
  // GO batch separators + BEGIN/END TRY/CATCH markers become own statements
  const final = [];
  for (const st of raw) {
    let offset = 0;
    for (const part of st.text.split(/^\s*GO\s*$/gim)) {
      const p = part.trim();
      const at = st.text.indexOf(part, offset);
      offset = at + part.length;
      if (!p) continue;
      const start = st.start + at + (part.length - part.trimStart().length);
      const m = p.match(/^(BEGIN\s+TRY|END\s+TRY|BEGIN\s+CATCH|END\s+CATCH)\b\s*([\s\S]*)$/i);
      if (m && m[2].trim()) {
        final.push({ text: m[1].replace(/\s+/g, ' ').toUpperCase(), line: lineAt(start) });
        final.push({ text: m[2].trim(), line: lineAt(start + p.indexOf(m[2].trim())) });
      } else final.push({ text: p, line: lineAt(start) });
    }
  }
  return final;
}
function splitStatements(code) { return splitStatementsWithLines(code).map(s => s.text); }

const NOOP_DB = name => 'تمام، اعتبر نفسك شغال على ' + name + ' — هنا كل مسألة ليها داتابيز جاهزة لوحدها، فالأمر ده مش محتاج تنفيذ فعلي.';

function translate(stmt, ctx) {
  ctx = ctx || {};
  const original = stmt.trim();
  const { masked, restore } = maskStrings(original);
  let s = ' ' + masked.replace(/\s+/g, ' ').trim() + ' ';
  const upper = s.toUpperCase();

  let m;
  if ((m = upper.match(/^\s*CREATE\s+DATABASE\s+(\[?\w+\]?)/))) return { noop: NOOP_DB(m[1].replace(/[\[\]]/g, '')) };
  if ((m = upper.match(/^\s*USE\s+(\[?\w+\]?)/))) return { noop: NOOP_DB(m[1].replace(/[\[\]]/g, '')) };
  if (/^\s*DROP\s+DATABASE\b/.test(upper)) return { noop: 'مسح الداتابيز نفسها مش بيتنفذ هنا عشان متضيعش شغلك — في SQL Server لازم تعمل USE master الأول وبعدين DROP DATABASE.' };
  if (/^\s*GO\s*$/.test(upper)) return { noop: null };

  // EXEC sp_help 'Table'  (string was masked; read it back from the original)
  if ((m = original.match(/^\s*(?:EXEC(?:UTE)?\s+)?sp_help\s+N?'([^']+)'/i)))
    return { sql: "PRAGMA table_info('" + m[1].replace(/'/g, "''") + "')", note: 'شكل الجدول (الأعمدة وأنواعها) — في SSMS ده ناتج sp_help.' };
  // EXEC sp_rename 'T.C','New','COLUMN' | 'T','New'
  if ((m = original.match(/^\s*(?:EXEC(?:UTE)?\s+)?sp_rename\s+N?'([^']+)'\s*,\s*N?'([^']+)'(?:\s*,\s*N?'([^']+)')?/i))) {
    if (m[3] && /column/i.test(m[3]) || m[1].includes('.')) {
      const [t, c] = m[1].split('.');
      return { sql: 'ALTER TABLE "' + t + '" RENAME COLUMN "' + c + '" TO "' + m[2] + '"' };
    }
    return { sql: 'ALTER TABLE "' + m[1] + '" RENAME TO "' + m[2] + '"' };
  }
  if (/^\s*PRINT\b/i.test(original)) {
    const msg = original.replace(/^\s*PRINT\s+/i, '').trim();
    return { noop: 'PRINT: ' + msg.replace(/ERROR_MESSAGE\(\)/gi, ctx.lastError || '(رسالة الخطأ)') };
  }
  // ALTER ... ALTER COLUMN / ADD|DROP CONSTRAINT: valid T-SQL, SQLite can't.
  if (/^\s*ALTER\s+TABLE\s+\S+\s+ALTER\s+COLUMN\b/i.test(upper))
    return { noop: 'الأمر صح في SQL Server وبيغيّر نوع العمود. محرك التدريب هنا (SQLite) مش بيغيّر الأنواع بعد إنشاء الجدول، فاعتبرها اتنفذت — المهم الصياغة.' };
  if (/^\s*ALTER\s+TABLE\s+\S+\s+(ADD|DROP)\s+CONSTRAINT\b/i.test(upper))
    return { noop: 'الأمر صح في SQL Server. محرك التدريب هنا مش بيضيف/يمسح Constraint بعد إنشاء الجدول، فاعتبرها اتنفذت — المهم الصياغة واسم الـ Constraint.' };

  // Transactions (depth tracked by the runner so nested BEGIN TRAN behaves)
  if (/^\s*BEGIN\s+(TRAN|TRANSACTION)\b/i.test(upper)) {
    return ctx.tranDepth > 0 ? { noop: 'فيه Transaction مفتوحة أصلًا — الـ BEGIN التانية زوّدت العداد بس (@@TRANCOUNT).' } : { sql: 'BEGIN', tran: 'begin' };
  }
  if (/^\s*COMMIT\b/i.test(upper)) {
    if (!ctx.tranDepth) return { error: 'مفيش Transaction مفتوحة عشان تعملها COMMIT. ابدأ بـ BEGIN TRANSACTION الأول.' };
    return ctx.tranDepth > 1 ? { noop: 'قلّلت عداد الـ Transactions، ولسه فيه واحدة مفتوحة.' } : { sql: 'COMMIT', tran: 'commit' };
  }
  if ((m = s.match(/^\s*ROLLBACK(?:\s+(?:TRAN|TRANSACTION))?(?:\s+(\w+))?\s*$/i))) {
    if (!ctx.tranDepth) return { error: 'مفيش Transaction مفتوحة عشان تعملها ROLLBACK — الأمر اللي اتنفذ لوحده (Autocommit) مينفعش يتلغي بعد ما خلص.' };
    if (m[1]) return { sql: 'ROLLBACK TO "' + m[1] + '"', note: 'رجعنا لنقطة الحفظ «' + m[1] + '» بس، والـ Transaction لسه مفتوحة.' };
    return { sql: 'ROLLBACK', tran: 'rollback' };
  }
  if ((m = s.match(/^\s*SAVE\s+(?:TRAN|TRANSACTION)\s+(\w+)\s*$/i)))
    return { sql: 'SAVEPOINT "' + m[1] + '"', note: 'اتعملت نقطة حفظ اسمها «' + m[1] + '».' };

  // TRUNCATE -> DELETE + identity reset (SQLite keeps sqlite_sequence)
  if ((m = s.match(/^\s*TRUNCATE\s+TABLE\s+(\[?\w+\]?)\s*$/i))) {
    const t = m[1].replace(/[\[\]]/g, '');
    return { sql: 'DELETE FROM "' + t + '"', after: "DELETE FROM sqlite_sequence WHERE name='" + t + "'", note: 'اتمسحت كل الصفوف والجدول نفسه فضل موجود، وترقيم الـ IDENTITY هيرجع من الأول.' };
  }

  let note = null;
  // SQLite cannot ADD a UNIQUE column after creation; T-SQL can. Accept the
  // statement, keep UNIQUE in the attributes registry, note the limit.
  if (/^\s*ALTER\s+TABLE\s+\S+\s+ADD\b/i.test(s) && /\bUNIQUE\b/i.test(s)) {
    s = s.replace(/\bUNIQUE\b/gi, ' ');
    note = 'الأمر صح في SQL Server. محرك التدريب هنا مش بيفرض UNIQUE على عمود اتضاف بعد إنشاء الجدول، بس الـ Attribute باين في شكل الجدول زي ما كتبته.';
  }
  // @@TRANCOUNT -> current depth literal
  s = s.replace(/@@TRANCOUNT/gi, String(ctx.tranDepth || 0));
  // [bracketed] identifiers -> "quoted"
  s = s.replace(/\[([^\]]+)\]/g, '"$1"');
  // IDENTITY(seed,inc): remember, strip, then INT PRIMARY KEY -> INTEGER PRIMARY KEY AUTOINCREMENT
  const hasIdentity = /\bIDENTITY\s*\(\s*\d+\s*,\s*\d+\s*\)/i.test(s);
  s = s.replace(/\bIDENTITY\s*\(\s*\d+\s*,\s*\d+\s*\)/gi, ' ');
  if (hasIdentity) {
    s = s.replace(/\b(?:INT|BIGINT|SMALLINT|TINYINT)\b(\s+PRIMARY\s+KEY)/i, 'INTEGER$1 AUTOINCREMENT');
    if (!/AUTOINCREMENT/i.test(s)) s = s.replace(/\b(?:INT|BIGINT|SMALLINT|TINYINT)\b/i, 'INTEGER');
  }
  // Inline "col INT FOREIGN KEY REFERENCES T(c)" -> SQLite wants REFERENCES only.
  // Table-level "FOREIGN KEY (c) REFERENCES" stays untouched.
  s = s.replace(/\bFOREIGN\s+KEY\s+(?=REFERENCES\b)/gi, '');
  // Types
  s = s.replace(/\bN?(?:VAR)?CHAR\s*\(\s*(?:\d+|MAX)\s*\)/gi, 'TEXT')
       .replace(/\bN?TEXT\b/gi, 'TEXT')
       .replace(/\bDECIMAL\s*\(\s*\d+\s*(?:,\s*\d+\s*)?\)/gi, 'NUMERIC')
       .replace(/\bNUMERIC\s*\(\s*\d+\s*(?:,\s*\d+\s*)?\)/gi, 'NUMERIC')
       .replace(/\bMONEY\b/gi, 'NUMERIC')
       .replace(/\bBIT\b/gi, 'INTEGER')
       .replace(/\bDATETIME2?\b/gi, 'TEXT')
       .replace(/\bDATE\b/gi, 'TEXT')
       .replace(/\bTIME\b/gi, 'TEXT')
       .replace(/\bBIGINT\b|\bSMALLINT\b|\bTINYINT\b/gi, 'INTEGER')
       .replace(/\bFLOAT\b/gi, 'REAL');
  // Functions
  s = s.replace(/\bGETDATE\s*\(\s*\)/gi, "datetime('now','localtime')")
       .replace(/\bSYSDATETIME\s*\(\s*\)/gi, "datetime('now','localtime')")
       .replace(/\bLEN\s*\(/gi, 'LENGTH(')
       .replace(/\bISNULL\s*\(/gi, 'IFNULL(')
       .replace(/\bYEAR\s*\(\s*([^()]+)\)/gi, "CAST(strftime('%Y',$1) AS INTEGER)")
       .replace(/\bMONTH\s*\(\s*([^()]+)\)/gi, "CAST(strftime('%m',$1) AS INTEGER)")
       .replace(/\bDAY\s*\(\s*([^()]+)\)/gi, "CAST(strftime('%d',$1) AS INTEGER)");
  // DEFAULT datetime('now',...) needs parentheses in SQLite
  s = s.replace(/\bDEFAULT\s+(datetime\([^)]*\))/gi, 'DEFAULT ($1)');
  // SELECT TOP n -> LIMIT n at the end
  const top = s.match(/\bSELECT\s+(DISTINCT\s+)?TOP\s+\(?(\d+)\)?\s+/i);
  if (top) {
    s = s.replace(/\bSELECT\s+(DISTINCT\s+)?TOP\s+\(?\d+\)?\s+/i, 'SELECT $1');
    s = s.trim() + ' LIMIT ' + top[2];
    note = 'TOP ' + top[2] + ' يعني أول ' + top[2] + ' صفوف بس.';
  }
  // ALTER TABLE t ADD col ... is fine in SQLite; ADD COLUMN also fine.
  return { sql: restore(s.replace(/\s+/g, ' ').trim()), note };
}

function friendlyError(msg) {
  const m = String(msg || '');
  let hint = '';
  if (/no such table: (\S+)/i.test(m)) hint = 'الجدول «' + m.match(/no such table: (\S+)/i)[1] + '» مش موجود. اتأكد من الاسم، وإنك عملت CREATE TABLE قبله.';
  else if (/no such column: (\S+)/i.test(m)) hint = 'العمود «' + m.match(/no such column: (\S+)/i)[1] + '» مش موجود في الجدول. راجع أسماء الأعمدة حرف حرف.';
  else if (/table (\S+) already exists/i.test(m)) hint = 'الجدول «' + m.match(/table (\S+) already exists/i)[1] + '» موجود أصلًا. امسحه بـ DROP TABLE الأول أو غيّر الاسم.';
  else if (/UNIQUE constraint failed: (\S+)/i.test(m)) hint = 'قيمة مكررة في «' + m.match(/UNIQUE constraint failed: (\S+)/i)[1] + '» — العمود ده عليه UNIQUE أو PRIMARY KEY فمينفعش تتكرر.';
  else if (/NOT NULL constraint failed: (\S+)/i.test(m)) hint = 'العمود «' + m.match(/NOT NULL constraint failed: (\S+)/i)[1] + '» مينفعش يبقى فاضي (NOT NULL) — لازم تدخّل قيمة.';
  else if (/CHECK constraint failed/i.test(m)) hint = 'القيمة كسرت شرط الـ CHECK اللي على العمود. راجع الشرط والقيمة اللي دخلتها.';
  else if (/FOREIGN KEY constraint failed/i.test(m)) hint = 'الـ Foreign Key منع العملية: القيمة اللي بتشاور عليها مش موجودة في الجدول الأب، أو فيه صفوف ابنة مربوطة بالصف اللي بتمسحه.';
  else if (/near "([^"]+)": syntax error/i.test(m)) hint = 'غلطة صياغة (Syntax) حوالين «' + m.match(/near "([^"]+)"/i)[1] + '» — بص على السطر المحدد بالأحمر، غالبًا فاصلة ناقصة/زيادة أو كلمة مكتوبة غلط قبلها.';
  else if (/syntax error/i.test(m)) hint = 'غلطة في صياغة الأمر (Syntax). راجع الفواصل والأقواس وعلامات التنصيص حوالين النصوص.';
  else if (/duplicate column name: (\S+)/i.test(m)) hint = 'العمود «' + m.match(/duplicate column name: (\S+)/i)[1] + '» موجود أصلًا في الجدول.';
  else if (/no such column/i.test(m)) hint = 'فيه عمود مش موجود — راجع أسماء الأعمدة.';
  else if (/has (\d+) columns but (\d+) values/i.test(m)) hint = 'عدد القيم مش قد عدد الأعمدة. اكتب أسماء الأعمدة بعد اسم الجدول، ومتكتبش قيمة لعمود الـ IDENTITY.';
  else if (/datatype mismatch/i.test(m)) hint = 'نوع القيمة مش مناسب للعمود.';
  return { raw: m, hint: hint || 'اقرا رسالة الخطأ كويس — غالبًا بتقولك المشكلة فين بالظبط.' };
}

/* ================= Schema registry (original T-SQL attributes) =================
   SQLite forgets NVARCHAR(50)/DECIMAL(10,2)/IDENTITY/CHECK text, so we parse
   the student's own CREATE/ALTER statements (and the seed DDL) into a
   registry that travels with the session DB. The viz panel merges it with
   PRAGMA info to show every attribute exactly as written. */
const cleanIdent = s => String(s || '').trim().replace(/^\[|\]$/g, '').replace(/^"|"$/g, '');
function splitTopLevel(s) {
  const parts = []; let cur = '', depth = 0, inStr = false;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (inStr) { cur += c; if (c === "'") { if (s[i + 1] === "'") { cur += s[++i]; } else inStr = false; } continue; }
    if (c === "'") { inStr = true; cur += c; continue; }
    if (c === '(') depth++;
    if (c === ')') depth--;
    if (c === ',' && depth === 0) { parts.push(cur.trim()); cur = ''; continue; }
    cur += c;
  }
  if (cur.trim()) parts.push(cur.trim());
  return parts;
}
function parenAt(s, openIdx) {
  let depth = 0, inStr = false;
  for (let i = openIdx; i < s.length; i++) {
    const c = s[i];
    if (inStr) { if (c === "'") { if (s[i + 1] === "'") i++; else inStr = false; } continue; }
    if (c === "'") inStr = true;
    else if (c === '(') depth++;
    else if (c === ')' && --depth === 0) return { inner: s.slice(openIdx + 1, i), end: i };
  }
  return { inner: s.slice(openIdx + 1), end: s.length - 1 };
}
const TYPE_RE = /^(NVARCHAR|VARCHAR|NCHAR|CHAR|DECIMAL|NUMERIC|BIGINT|SMALLINT|TINYINT|INT|BIT|DATETIME2|DATETIME|DATE|TIME|FLOAT|REAL|MONEY|NTEXT|TEXT|UNIQUEIDENTIFIER)\b\s*(\(\s*(?:\d+|MAX)\s*(?:,\s*\d+\s*)?\))?/i;
function parseColumnDef(def) {
  const m = def.match(/^\s*(?:\[([^\]]+)\]|"([^"]+)"|(\w+))\s+([\s\S]+)$/);
  if (!m) return null;
  const col = { name: m[1] || m[2] || m[3], type: '', identity: null, primaryKey: false,
    unique: false, notNull: false, nullable: null, default: null, check: null,
    references: null, constraintNames: [] };
  let rest = m[4].trim();
  const tm = rest.match(TYPE_RE);
  if (tm) {
    col.type = (tm[1] + (tm[2] ? tm[2].replace(/\s+/g, '') : '')).toUpperCase();
    rest = rest.slice(tm[0].length);
  }
  let cm;
  const nameRe = /\bCONSTRAINT\s+(?:\[([^\]]+)\]|(\w+))/gi;
  while ((cm = nameRe.exec(rest))) col.constraintNames.push(cm[1] || cm[2]);
  if ((cm = rest.match(/\bIDENTITY\s*\(\s*(\d+)\s*,\s*(\d+)\s*\)/i))) col.identity = 'IDENTITY(' + cm[1] + ',' + cm[2] + ')';
  else if (/\bIDENTITY\b/i.test(rest)) col.identity = 'IDENTITY(1,1)';
  if (/\bPRIMARY\s+KEY\b/i.test(rest)) col.primaryKey = true;
  if (/\bUNIQUE\b/i.test(rest)) col.unique = true;
  if (/\bNOT\s+NULL\b/i.test(rest)) { col.notNull = true; col.nullable = false; }
  else if (/\bNULL\b/i.test(rest)) col.nullable = true;
  if ((cm = rest.match(/\bDEFAULT\s+(\((?:[^()]|\([^()]*\)) *\)|N?'(?:[^']|'')*'|-?\d+(?:\.\d+)?|\w+\s*\(\s*\)|\w+)/i)))
    col.default = cm[1].replace(/\s+/g, ' ').trim();
  const chk = rest.match(/\bCHECK\s*\(/i);
  if (chk) col.check = parenAt(rest, chk.index + chk[0].length - 1).inner.replace(/\s+/g, ' ').trim();
  if ((cm = rest.match(/\bREFERENCES\s+(?:\[?\w+\]?\.)?\[?(\w+)\]?\s*(?:\(\s*\[?(\w+)\]?\s*\))?/i))) {
    col.references = { table: cm[1], column: cm[2] || null };
    const act = rest.match(/\bON\s+(DELETE|UPDATE)\s+(CASCADE|SET\s+NULL|SET\s+DEFAULT|NO\s+ACTION)/i);
    if (act) col.references.action = 'ON ' + act[1].toUpperCase() + ' ' + act[2].toUpperCase().replace(/\s+/g, ' ');
  }
  return col;
}
function parseTableConstraint(def) {
  let rest = def.trim(), name = null, m;
  if ((m = rest.match(/^CONSTRAINT\s+(?:\[([^\]]+)\]|(\w+))\s+/i))) { name = m[1] || m[2]; rest = rest.slice(m[0].length); }
  const colsOf = s => splitTopLevel(s).map(c => cleanIdent(c.replace(/\b(ASC|DESC)\b/gi, '')));
  if ((m = rest.match(/^PRIMARY\s+KEY\s*(?:CLUSTERED|NONCLUSTERED)?\s*\(/i)))
    return { kind: 'PRIMARY KEY', name, columns: colsOf(parenAt(rest, m[0].length - 1).inner) };
  if ((m = rest.match(/^UNIQUE\s*(?:CLUSTERED|NONCLUSTERED)?\s*\(/i)))
    return { kind: 'UNIQUE', name, columns: colsOf(parenAt(rest, m[0].length - 1).inner) };
  if ((m = rest.match(/^CHECK\s*\(/i)))
    return { kind: 'CHECK', name, check: parenAt(rest, m[0].length - 1).inner.replace(/\s+/g, ' ').trim() };
  if ((m = rest.match(/^FOREIGN\s+KEY\s*\(/i))) {
    const p = parenAt(rest, m[0].length - 1);
    const ref = rest.slice(p.end).match(/\bREFERENCES\s+(?:\[?\w+\]?\.)?\[?(\w+)\]?\s*(?:\(\s*\[?(\w+)\]?\s*\))?/i);
    return { kind: 'FOREIGN KEY', name, columns: colsOf(p.inner),
      references: ref ? { table: ref[1], column: ref[2] || null } : null };
  }
  return null;
}
function applyConstraintToColumns(table, con) {
  const find = n => table.columns.find(c => c.name.toLowerCase() === String(n).toLowerCase());
  if (con.kind === 'PRIMARY KEY') (con.columns || []).forEach(n => { const c = find(n); if (c) { c.primaryKey = true; if (con.name) c.constraintNames.push(con.name); } });
  if (con.kind === 'UNIQUE') (con.columns || []).forEach(n => { const c = find(n); if (c) { c.unique = true; if (con.name) c.constraintNames.push(con.name); } });
  if (con.kind === 'FOREIGN KEY') (con.columns || []).forEach(n => { const c = find(n); if (c) { c.references = con.references; if (con.name) c.constraintNames.push(con.name); } });
  if (con.kind === 'CHECK' && con.check) {
    // Attach a table CHECK to its column when it mentions exactly one.
    const mentioned = table.columns.filter(c => new RegExp('\\b' + c.name + '\\b', 'i').test(con.check));
    if (mentioned.length === 1 && !mentioned[0].check) mentioned[0].check = con.check;
  }
}
function parseCreateTable(stmt) {
  const m = stmt.match(/^\s*CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?(?:\[?\w+\]?\.)?\[?(\w+)\]?\s*\(/i);
  if (!m) return null;
  const body = parenAt(stmt, m[0].length - 1).inner;
  const table = { name: m[1], columns: [], constraints: [] };
  for (const item of splitTopLevel(body)) {
    if (/^\s*(CONSTRAINT\b|PRIMARY\s+KEY\b|UNIQUE\b|CHECK\b|FOREIGN\s+KEY\b)/i.test(item)) {
      const con = parseTableConstraint(item);
      if (con) { table.constraints.push(con); continue; }
    }
    const col = parseColumnDef(item);
    if (col) table.columns.push(col);
  }
  table.constraints.forEach(con => applyConstraintToColumns(table, con));
  return table;
}
function applySchemaStatement(reg, stmt) {
  if (!reg || !reg.tables) return false;
  const s = String(stmt || '').trim();
  const key = n => String(n).toLowerCase();
  let m;
  const created = parseCreateTable(s);
  if (created) { reg.tables[key(created.name)] = created; return true; }
  if ((m = s.match(/^\s*DROP\s+TABLE\s+(?:IF\s+EXISTS\s+)?([\s\S]+)$/i))) {
    splitTopLevel(m[1]).forEach(n => delete reg.tables[key(cleanIdent(n.replace(/^\[?\w+\]?\./, '')))]);
    return true;
  }
  if ((m = s.match(/^\s*(?:EXEC(?:UTE)?\s+)?sp_rename\s+N?'([^']+)'\s*,\s*N?'([^']+)'/i))) {
    if (m[1].includes('.')) {
      const [t, c] = m[1].split('.'); const table = reg.tables[key(t)];
      const col = table && table.columns.find(x => key(x.name) === key(c));
      if (col) col.name = m[2];
    } else if (reg.tables[key(m[1])]) {
      const table = reg.tables[key(m[1])]; delete reg.tables[key(m[1])];
      table.name = m[2]; reg.tables[key(m[2])] = table;
    }
    return true;
  }
  if ((m = s.match(/^\s*ALTER\s+TABLE\s+(?:\[?\w+\]?\.)?\[?(\w+)\]?\s+([\s\S]+)$/i))) {
    const table = reg.tables[key(m[1])] || (reg.tables[key(m[1])] = { name: m[1], columns: [], constraints: [] });
    const rest = m[2].trim(); let a;
    if ((a = rest.match(/^ADD\s+(?:COLUMN\s+)?([\s\S]+)$/i))) {
      for (const item of splitTopLevel(a[1])) {
        if (/^\s*(CONSTRAINT\b|PRIMARY\s+KEY\b|UNIQUE\b|CHECK\b|FOREIGN\s+KEY\b)/i.test(item)) {
          const con = parseTableConstraint(item);
          if (con) { table.constraints.push(con); applyConstraintToColumns(table, con); }
        } else {
          const col = parseColumnDef(item);
          if (col && !table.columns.some(c => key(c.name) === key(col.name))) table.columns.push(col);
        }
      }
      return true;
    }
    if ((a = rest.match(/^DROP\s+CONSTRAINT\s+(?:\[([^\]]+)\]|(\w+))/i))) {
      const nm = a[1] || a[2];
      table.constraints = table.constraints.filter(c => key(c.name || '') !== key(nm));
      table.columns.forEach(c => { c.constraintNames = c.constraintNames.filter(n => key(n) !== key(nm)); });
      return true;
    }
    if ((a = rest.match(/^DROP\s+(?:COLUMN\s+)?\[?(\w+)\]?/i))) {
      table.columns = table.columns.filter(c => key(c.name) !== key(a[1]));
      return true;
    }
    if ((a = rest.match(/^ALTER\s+COLUMN\s+([\s\S]+)$/i))) {
      const col = parseColumnDef(a[1]);
      const old = col && table.columns.find(c => key(c.name) === key(col.name));
      if (old) { if (col.type) old.type = col.type; if (col.nullable !== null) { old.nullable = col.nullable; old.notNull = !col.nullable; } }
      return true;
    }
  }
  return false;
}
function buildSchemaRegistry(code) {
  const reg = { tables: {} };
  for (const { text } of splitStatementsWithLines(code || '')) applySchemaStatement(reg, text);
  return reg;
}

/* ================= Runner (engine-agnostic) =================
   adapter: { exec(sql) -> [{columns, values}], rowsModified() -> n, close() }
   sql.js in the browser, node:sqlite in the automated tests. */
function tableMeta(db, table) {
  try {
    const cols = db.exec("PRAGMA table_info('" + table.replace(/'/g, "''") + "')");
    if (!cols.length || !cols[0].values.length) return null;
    const master = db.exec("SELECT sql FROM sqlite_master WHERE type='table' AND name='" + table.replace(/'/g, "''") + "'");
    const ddl = master.length && master[0].values.length ? String(master[0].values[0][0] || '') : '';
    let fks = [];
    try { const fk = db.exec("PRAGMA foreign_key_list('" + table.replace(/'/g, "''") + "')");
      if (fk.length) fks = fk[0].values.map(r => ({ from: r[3], table: r[2], to: r[4] })); } catch (e) { /* no FK info */ }
    return {
      fks,
      columns: cols[0].values.map(r => ({ name: r[1], type: r[2], notnull: r[3], dflt: r[4], pk: r[5],
        fk: (fks.find(f => f.from === r[1]) || null) })),
      identity: /AUTOINCREMENT/i.test(ddl)
        ? (cols[0].values.find(r => r[5] > 0) || [])[1] : null
    };
  } catch (e) { return null; }
}

// T-SQL lets INSERT without a column list skip the IDENTITY column
// positionally; SQLite does not. Rewrite to an explicit column list.
function fixPositionalInsert(db, sql) {
  const m = sql.match(/^\s*INSERT\s+INTO\s+"?(\w+)"?\s+VALUES\s*(\([\s\S]*)$/i);
  if (!m) return sql;
  const meta = tableMeta(db, m[1]);
  if (!meta || !meta.identity) return sql;
  // count top-level value tuples' arity from the first tuple
  const first = m[2];
  let depth = 0, arity = 1, inStr = false;
  for (let i = 0; i < first.length; i++) {
    const c = first[i];
    if (inStr) { if (c === "'") { if (first[i + 1] === "'") i++; else inStr = false; } continue; }
    if (c === "'") inStr = true;
    else if (c === '(') depth++;
    else if (c === ')') { depth--; if (depth === 0) break; }
    else if (c === ',' && depth === 1) arity++;
  }
  if (arity !== meta.columns.length - 1) return sql;
  const cols = meta.columns.map(c => c.name).filter(n => n !== meta.identity);
  return 'INSERT INTO "' + m[1] + '" (' + cols.map(c => '"' + c + '"').join(', ') + ') VALUES ' + m[2];
}

function runScript(db, code, opts) {
  opts = opts || {};
  const results = [];
  const registry = opts.schemaRegistry || db.schemaRegistry || (db.schemaRegistry = { tables: {} });
  let registryBackup = null;
  let tranDepth = 0, lastError = '', inTry = false, inCatch = false, skipToCatch = false;
  const stmts = splitStatementsWithLines(code);
  for (const { text: stmt, line } of stmts) {
    const up = stmt.replace(/\s+/g, ' ').trim().toUpperCase();
    if (up === 'BEGIN TRY') { inTry = true; continue; }
    if (up === 'END TRY') { inTry = false; continue; }
    if (up === 'BEGIN CATCH') { inCatch = true; if (!skipToCatch) { /* no error happened: skip catch body */ skipToCatch = 'skip-catch'; } continue; }
    if (up === 'END CATCH') { inCatch = false; skipToCatch = false; continue; }
    if (skipToCatch === true && !inCatch) continue;          // error in TRY: jump to CATCH
    if (skipToCatch === 'skip-catch' && inCatch) continue;    // no error: skip CATCH body

    const t = translate(stmt, { tranDepth, lastError });
    if (t.error) {
      results.push({ stmt, line, type: 'error', caught: inTry, error: friendlyError(t.error) });
      lastError = t.error;
      if (inTry) { skipToCatch = true; continue; }
      if (!opts.continueOnError) break; else continue;
    }
    if (t.noop !== undefined) {
      // ALTER COLUMN / ADD|DROP CONSTRAINT are no-ops in SQLite but real
      // schema changes in T-SQL: the attributes panel must still update.
      applySchemaStatement(registry, stmt);
      if (t.noop) results.push({ stmt, line, type: 'msg', text: t.noop });
      if (/^\s*BEGIN\s+(TRAN|TRANSACTION)\b/i.test(stmt)) tranDepth++;
      if (/^\s*COMMIT\b/i.test(stmt) && tranDepth > 1) tranDepth--;
      continue;
    }
    try {
      const sql = fixPositionalInsert(db, t.sql);
      const tables = db.exec(sql);
      if (t.after) { try { db.exec(t.after); } catch (e) { /* sqlite_sequence may not exist yet */ } }
      if (t.tran === 'begin') { tranDepth = 1; registryBackup = JSON.parse(JSON.stringify(registry)); }
      if (t.tran === 'commit') { tranDepth = 0; registryBackup = null; }
      if (t.tran === 'rollback') {
        tranDepth = 0;
        if (registryBackup) { registry.tables = registryBackup.tables; registryBackup = null; }
      }
      applySchemaStatement(registry, stmt);
      if (tables.length) {
        for (const tb of tables) results.push({ stmt, line, type: 'table', columns: tb.columns, values: tb.values, note: t.note });
      } else {
        results.push({ stmt, line, type: 'ok', rows: db.rowsModified ? db.rowsModified() : null, note: t.note });
      }
    } catch (e) {
      const fe = friendlyError(e.message);
      results.push({ stmt, line, type: 'error', caught: inTry, error: fe });
      lastError = e.message;
      if (inTry) { skipToCatch = true; continue; }
      if (!opts.continueOnError) break;
    }
  }
  return { results, tranDepth, hasError: results.some(r => r.type === 'error' && !r.caught) };
}


/* ================= Live visualization: snapshot + diff =================
   snapshotDb captures every table (columns + rows) so the UI can show the
   database state after each run and diff before/after to highlight what
   changed: new tables/columns, inserted/updated/deleted rows. */
function snapshotDb(db, registry) {
  const tables = {};
  const reg = registry || db.schemaRegistry || { tables: {} };
  let names = [];
  try {
    const t = db.exec("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name");
    names = t.length ? t[0].values.map(r => r[0]) : [];
  } catch (e) { return { tables }; }
  for (const name of names) {
    const meta = tableMeta(db, name);
    const regTable = reg.tables[String(name).toLowerCase()] || null;
    const columns = (meta ? meta.columns : []).map(c => {
      const rc = regTable ? regTable.columns.find(x => x.name.toLowerCase() === c.name.toLowerCase()) : null;
      return { ...c,
        tsqlType: rc && rc.type ? rc.type : null,
        displayType: (rc && rc.type) || c.type || '',
        identity: rc ? rc.identity : (meta.identity === c.name ? 'IDENTITY(1,1)' : null),
        unique: rc ? !!rc.unique : false,
        check: rc ? rc.check : null,
        references: (rc && rc.references) || (c.fk ? { table: c.fk.table, column: c.fk.to } : null),
        defaultDisplay: rc && rc.default !== null ? rc.default
          : (c.dflt !== null && c.dflt !== undefined ? String(c.dflt) : null),
        nullable: rc && rc.nullable !== null ? rc.nullable : !(c.notnull || c.pk),
        constraintNames: rc ? rc.constraintNames.slice() : [] };
    });
    let rows = [];
    try { const r = db.exec('SELECT * FROM "' + name.replace(/"/g, '""') + '"'); rows = r.length ? r[0].values : []; }
    catch (e) { rows = []; }
    tables[name] = { name, columns, rows, constraints: regTable ? regTable.constraints : [] };
  }
  return { tables };
}
const rowKey = r => JSON.stringify(r.map(v => v === undefined ? null : v));
function diffSnapshots(before, after) {
  const diff = { created: [], dropped: [], tables: {} };
  for (const name of Object.keys(after.tables)) if (!before.tables[name]) diff.created.push(name);
  for (const name of Object.keys(before.tables)) if (!after.tables[name]) diff.dropped.push(name);
  for (const name of Object.keys(after.tables)) {
    const a = after.tables[name], b = before.tables[name];
    const td = { inserted: [], deleted: [], updated: [], addedColumns: [] };
    if (!b) { td.inserted = a.rows.slice(); diff.tables[name] = td; continue; }
    const bCols = new Set(b.columns.map(c => c.name.toLowerCase()));
    td.addedColumns = a.columns.filter(c => !bCols.has(c.name.toLowerCase())).map(c => c.name);
    // Match by PK when both sides share the same columns; else multiset diff.
    const sameCols = a.columns.length === b.columns.length &&
      a.columns.every((c, i) => c.name.toLowerCase() === b.columns[i].name.toLowerCase());
    const pkIdx = sameCols ? a.columns.map((c, i) => c.pk ? i : -1).filter(i => i >= 0) : [];
    if (pkIdx.length) {
      const bByKey = new Map(b.rows.map(r => [pkIdx.map(i => rowKey([r[i]])).join('|'), r]));
      const aKeys = new Set();
      for (const r of a.rows) {
        const k = pkIdx.map(i => rowKey([r[i]])).join('|'); aKeys.add(k);
        const old = bByKey.get(k);
        if (!old) td.inserted.push(r);
        else if (rowKey(old) !== rowKey(r))
          td.updated.push({ row: r, changed: r.map((v, i) => rowKey([v]) !== rowKey([old[i]]) ? i : -1).filter(i => i >= 0) });
      }
      for (const r of b.rows) if (!aKeys.has(pkIdx.map(i => rowKey([r[i]])).join('|'))) td.deleted.push(r);
    } else {
      const bag = new Map();
      for (const r of b.rows) bag.set(rowKey(r), (bag.get(rowKey(r)) || 0) + 1);
      for (const r of a.rows) {
        const k = rowKey(r);
        if (bag.get(k) > 0) bag.set(k, bag.get(k) - 1); else td.inserted.push(r);
      }
      const bag2 = new Map();
      for (const r of a.rows) bag2.set(rowKey(r), (bag2.get(rowKey(r)) || 0) + 1);
      for (const r of b.rows) {
        const k = rowKey(r);
        if (bag2.get(k) > 0) bag2.set(k, bag2.get(k) - 1); else td.deleted.push(r);
      }
    }
    if (td.inserted.length || td.deleted.length || td.updated.length || td.addedColumns.length)
      diff.tables[name] = td;
  }
  return diff;
}
function summarizeRun(code, diff, run) {
  const out = [];
  const masked = maskStrings(String(code || '')).masked.toUpperCase();
  const hasRollback = /\bROLLBACK\b/.test(masked), hasCommit = /\bCOMMIT\b/.test(masked);
  const hasBegin = /\bBEGIN\s+(TRAN|TRANSACTION)\b/.test(masked);
  for (const t of diff.created) out.push('اتعمل جدول جديد: ' + t);
  for (const t of diff.dropped) out.push('اتمسح جدول: ' + t);
  for (const [name, td] of Object.entries(diff.tables)) {
    if (diff.created.includes(name)) {
      if (td.inserted.length) out.push('وفيه ' + td.inserted.length + ' صف من أول ما اتعمل');
      continue;
    }
    if (td.addedColumns.length) out.push('اتضاف عمود ' + td.addedColumns.join('، ') + ' لجدول ' + name);
    if (td.inserted.length) out.push('اتضاف ' + td.inserted.length + ' صف في ' + name);
    if (td.updated.length) out.push('اتعدّل ' + td.updated.length + ' صف في ' + name);
    if (td.deleted.length) out.push('اتحذف ' + td.deleted.length + ' صف من ' + name);
  }
  if (hasRollback && !out.length)
    out.push('ROLLBACK: التعديل اتلغى والداتابيز رجعت زي ما كانت قبل الـ Transaction');
  else if (hasRollback) out.push('حصل ROLLBACK — اللي اتلغى مش باين في الحالة النهائية دي');
  if (hasBegin && hasCommit) out.push('الـ Transaction اتقفلت بـ COMMIT والتعديل بقى ثابت');
  if (run && run.tranDepth > 0) out.push('لسه فيه Transaction مفتوحة — التعديل مش ثابت لحد ما تعمل COMMIT');
  if (!out.length && run && !run.hasError) out.push('الأمر اتنفذ، وحالة الجداول زي ما هي (مفيش تغيير في البيانات)');
  return out;
}

/* ================= Auto-check ================= */
function normVal(v) {
  if (v === null || v === undefined) return null;
  if (typeof v === 'number') return Math.round(v * 100) / 100;
  const n = Number(v);
  if (String(v).trim() !== '' && !Number.isNaN(n) && /^-?\d+(\.\d+)?$/.test(String(v).trim()))
    return Math.round(n * 100) / 100;
  return String(v).trim();
}
function normRows(rows, ordered) {
  const r = rows.map(row => row.map(normVal));
  if (!ordered) r.sort((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b)));
  return JSON.stringify(r);
}

// check: { queries:[{sql, expect, ordered}], lastSelect:{expect, ordered},
//          schema:{table, cols:[{name,pk,notnull,defaultIncludes}], absent:[names], tables:[names], noTables:[names]},
//          codeMust:[regexSrc], codeMustNot:[regexSrc], allowError:bool }
function checkProblem(db, problem, code, run) {
  const fails = [];
  const check = problem.check || {};
  if (run.hasError && !check.allowError) fails.push('الكود طلّع Error — صلّحه الأول وبعدين اتحقق.');
  for (const re of check.codeMust || [])
    if (!new RegExp(re, 'i').test(code)) fails.push('لسه ناقص تستخدم: ' + re.replace(/\\s\+/g, ' ').replace(/\\/g, ''));
  for (const re of check.codeMustNot || [])
    if (new RegExp(re, 'i').test(code)) fails.push('المطلوب متستخدمش: ' + re.replace(/\\s\+/g, ' ').replace(/\\/g, ''));
  for (const q of check.queries || []) {
    let got;
    try { const t = db.exec(q.sql); got = t.length ? t[0].values : []; }
    catch (e) { fails.push('لسه الجدول/البيانات المطلوبة مش موجودة (' + e.message + ')'); continue; }
    if (normRows(got, q.ordered) !== normRows(q.expect, q.ordered))
      fails.push(q.why || 'النتيجة مش زي المطلوب بالظبط — قارن الصفوف والقيم بالمطلوب في السؤال.');
  }
  if (check.lastSelect) {
    const tables = run.results.filter(r => r.type === 'table');
    const last = tables[tables.length - 1];
    if (!last) fails.push('المطلوب تعرض نتيجة بـ SELECT في الآخر.');
    else if (normRows(last.values, check.lastSelect.ordered) !== normRows(check.lastSelect.expect, check.lastSelect.ordered))
      fails.push(check.lastSelect.why || 'ناتج الـ SELECT مش زي المطلوب — راجع الأعمدة والشرط والترتيب.');
  }
  const sch = check.schema;
  if (sch) {
    for (const name of sch.tables || []) {
      const t = db.exec("SELECT name FROM sqlite_master WHERE type='table' AND name='" + name + "'");
      if (!t.length || !t[0].values.length) fails.push('الجدول «' + name + '» مش موجود.');
    }
    for (const name of sch.noTables || []) {
      const t = db.exec("SELECT name FROM sqlite_master WHERE type='table' AND name='" + name + "'");
      if (t.length && t[0].values.length) fails.push('الجدول «' + name + '» لسه موجود والمفروض يتمسح.');
    }
    if (sch.table) {
      const meta = tableMeta(db, sch.table);
      if (!meta) fails.push('الجدول «' + sch.table + '» مش موجود.');
      else {
        for (const want of sch.cols || []) {
          const col = meta.columns.find(c => c.name.toLowerCase() === want.name.toLowerCase());
          if (!col) { fails.push('العمود «' + want.name + '» مش موجود في جدول ' + sch.table + '.'); continue; }
          if (want.pk && !col.pk) fails.push('العمود «' + want.name + '» لازم يبقى Primary Key.');
          if (want.notnull && !col.notnull && !col.pk) fails.push('العمود «' + want.name + '» لازم يبقى NOT NULL.');
          if (want.defaultIncludes && !String(col.dflt || '').toLowerCase().includes(want.defaultIncludes.toLowerCase()))
            fails.push('العمود «' + want.name + '» لازم يبقى ليه DEFAULT فيه «' + want.defaultIncludes + '».');
        }
        for (const name of sch.absent || [])
          if (meta.columns.some(c => c.name.toLowerCase() === name.toLowerCase()))
            fails.push('العمود «' + name + '» لسه موجود والمفروض يتمسح.');
      }
    }
  }
  return { pass: fails.length === 0, fails };
}

/* ================= Seeds & problems (stamp of the two PDFs) ================= */
const SEED_UNI = `
CREATE TABLE Departments (DeptID INT PRIMARY KEY, DeptName NVARCHAR(50) NOT NULL UNIQUE);
CREATE TABLE Students (
  StudentID INT IDENTITY(1,1) PRIMARY KEY,
  Name NVARCHAR(50) NOT NULL,
  Email NVARCHAR(100) UNIQUE,
  Age INT CHECK (Age >= 17),
  City NVARCHAR(30) DEFAULT N'Cairo',
  GPA DECIMAL(3,2),
  DeptID INT FOREIGN KEY REFERENCES Departments(DeptID)
);
INSERT INTO Departments (DeptID, DeptName) VALUES (1, N'Computer Science'), (2, N'Information Systems');
INSERT INTO Students (Name, Email, Age, City, GPA, DeptID) VALUES
  (N'Ahmed Ali', 'ahmed@mail.com', 20, N'Cairo', 3.20, 1),
  (N'Sara Hassan', 'sara@mail.com', 19, N'Giza', 3.75, 2),
  (N'Omar Khaled', 'omar@mail.com', 21, N'Cairo', 2.40, 1),
  (N'Mona Adel', 'mona@mail.com', 18, N'Alexandria', 3.90, 2),
  (N'Youssef Samy', NULL, 22, N'Giza', 1.80, 1),
  (N'Nour El Din', 'nour@mail.com', 20, N'Cairo', 3.05, 2);`;
const SEED_UNI_EMPTY = `
CREATE TABLE Departments (DeptID INT PRIMARY KEY, DeptName NVARCHAR(50) NOT NULL UNIQUE);
CREATE TABLE Students (
  StudentID INT IDENTITY(1,1) PRIMARY KEY,
  Name NVARCHAR(50) NOT NULL,
  Email NVARCHAR(100) UNIQUE,
  Age INT CHECK (Age >= 17),
  City NVARCHAR(30) DEFAULT N'Cairo',
  GPA DECIMAL(3,2),
  DeptID INT FOREIGN KEY REFERENCES Departments(DeptID)
);
INSERT INTO Departments (DeptID, DeptName) VALUES (1, N'Computer Science'), (2, N'Information Systems');`;
const SEED_DEPT_EMPTY = `CREATE TABLE Departments (DeptID INT PRIMARY KEY, DeptName NVARCHAR(50) NOT NULL UNIQUE);`;
const SEED_ACC = `
CREATE TABLE Accounts (AccID INT PRIMARY KEY, Owner NVARCHAR(50), Balance DECIMAL(10,2) CHECK (Balance >= 0));
INSERT INTO Accounts VALUES (1, N'Ahmed', 5000), (2, N'Mona', 2000);`;
const SEED_DOCTORS = `
CREATE TABLE Doctors (
  DoctorID INT IDENTITY(1,1) PRIMARY KEY,
  Name NVARCHAR(50) NOT NULL,
  Specialty NVARCHAR(50),
  Salary DECIMAL(10,2) CHECK (Salary >= 5000),
  City NVARCHAR(30) DEFAULT N'Cairo'
);
INSERT INTO Doctors (Name, Specialty, Salary) VALUES (N'Ahmed Samir', N'Cardiology', 15000), (N'Mona Adel', N'Pediatrics', 12000);`;
const SEED_PRODUCTS = `
CREATE TABLE Products (ProductID INT IDENTITY(1,1) PRIMARY KEY, ProductName NVARCHAR(50) NOT NULL, Category NVARCHAR(30), Price DECIMAL(10,2) CHECK (Price > 0), Stock INT DEFAULT 0);
INSERT INTO Products (ProductName, Category, Price, Stock) VALUES
  (N'Laptop', N'Electronics', 20000, 5),
  (N'Phone', N'Electronics', 10000, 12),
  (N'Chair', N'Furniture', 1500, 30);`;

const GROUPS = [
  { id: 'ddl', title: 'أوامر DDL', en: 'CREATE · ALTER · DROP · TRUNCATE' },
  { id: 'dml', title: 'أوامر DML', en: 'INSERT · UPDATE · DELETE · SELECT' },
  { id: 'tran', title: 'الـ Transactions', en: 'BEGIN TRAN · COMMIT · ROLLBACK · SAVE TRAN' },
  { id: 'exam', title: 'نموذج امتحان كامل', en: 'سؤالين · الدرجة من 10 · زي الامتحان بالظبط' }
];

const PROBLEMS = [
/* ---------- DDL ---------- */
{ id:'ddl-db-tables', group:'ddl', marks:5, level:'أساسي', title:'اعمل UniversityDB وجدولين مربوطين',
  prompt:'اعمل داتابيز اسمها UniversityDB واشتغل عليها، وبعدين اعمل جدول Departments (DeptID رقم Primary Key، و DeptName نص لحد 50 حرف NOT NULL و UNIQUE) وجدول Students (StudentID ترقيم تلقائي IDENTITY(1,1) Primary Key، Name نص 50 NOT NULL، Email نص 100 UNIQUE، Age رقم بشرط CHECK إنه 17 أو أكتر، City نص 30 قيمتها الافتراضية Cairo، GPA رقم بكسور DECIMAL(3,2)، و DeptID مربوط بـ Departments بالـ Foreign Key).',
  seed:'', starter:'-- اكتب أوامرك هنا\n',
  hint:'لازم تعمل Departments الأول، لأن Students بيشاور عليه بالـ Foreign Key.',
  solution:`CREATE DATABASE UniversityDB;
GO
USE UniversityDB;
GO
CREATE TABLE Departments (
    DeptID INT PRIMARY KEY,
    DeptName NVARCHAR(50) NOT NULL UNIQUE
);
CREATE TABLE Students (
    StudentID INT IDENTITY(1,1) PRIMARY KEY,
    Name NVARCHAR(50) NOT NULL,
    Email NVARCHAR(100) UNIQUE,
    Age INT CHECK (Age >= 17),
    City NVARCHAR(30) DEFAULT N'Cairo',
    GPA DECIMAL(3,2),
    DeptID INT FOREIGN KEY REFERENCES Departments(DeptID)
);`,
  check:{ schema:{ tables:['Departments','Students'], table:'Students', cols:[
    {name:'StudentID',pk:1},{name:'Name',notnull:1},{name:'Email'},{name:'Age'},
    {name:'City',defaultIncludes:'Cairo'},{name:'GPA'},{name:'DeptID'} ] },
    codeMust:['CREATE\\s+DATABASE\\s+UniversityDB','IDENTITY\\s*\\(\\s*1\\s*,\\s*1\\s*\\)','FOREIGN\\s+KEY','CHECK','UNIQUE'] },
  explain:'الجدول الأب (Departments) بيتعمل قبل الابن (Students) دايمًا، عشان الـ Foreign Key يلاقي اللي بيشاور عليه.' },

{ id:'ddl-doctors', group:'ddl', marks:5, level:'امتحان', title:'سؤال الامتحان: جدول Doctors',
  prompt:'اعمل جدول اسمه Doctors فيه الأعمدة دي: DoctorID رقم صحيح بيتولد تلقائيًا (يبدأ من 1 ويزيد 1) وهو Primary Key — Name نص لحد 50 حرف، مينفعش يبقى فاضي — Specialty نص لحد 50 حرف — Salary رقم بكسور، لازم يكون 5000 أو أكتر — City نص لحد 30 حرف، قيمته الافتراضية Cairo.',
  seed:'', starter:'CREATE TABLE Doctors (\n    -- كمّل الأعمدة هنا\n);\n',
  hint:'«بيتولد تلقائيًا» = IDENTITY(1,1)، و«مينفعش يبقى فاضي» = NOT NULL، و«لازم يكون 5000 أو أكتر» = CHECK.',
  solution:`CREATE TABLE Doctors (
    DoctorID INT IDENTITY(1,1) PRIMARY KEY,
    Name NVARCHAR(50) NOT NULL,
    Specialty NVARCHAR(50),
    Salary DECIMAL(10,2) CHECK (Salary >= 5000),
    City NVARCHAR(30) DEFAULT N'Cairo'
);`,
  check:{ schema:{ table:'Doctors', cols:[
    {name:'DoctorID',pk:1},{name:'Name',notnull:1},{name:'Specialty'},{name:'Salary'},
    {name:'City',defaultIncludes:'Cairo'} ] },
    codeMust:['IDENTITY\\s*\\(\\s*1\\s*,\\s*1\\s*\\)','CHECK\\s*\\(\\s*Salary\\s*>=\\s*5000\\s*\\)','DEFAULT\\s+N?\'Cairo\''] },
  explain:'ده السؤال الأول من نموذج الامتحان بالحرف (5 درجات).' },

{ id:'ddl-employees', group:'ddl', marks:5, level:'متوسط', title:'جدول Employees بكل الـ Constraints',
  prompt:'اعمل جدول Employees: EmpID ترقيم تلقائي Primary Key — FullName نص 50 NOT NULL — Email نص 100 UNIQUE — Salary رقم بكسور DECIMAL(10,2) بشرط CHECK إنه 3000 أو أكتر — HireDate تاريخ قيمته الافتراضية تاريخ النهاردة GETDATE() — IsActive قيمة BIT قيمتها الافتراضية 1.',
  seed:'', starter:'-- اكتب أوامرك هنا\n',
  hint:'الـ DEFAULT ممكن يبقى قيمة ثابتة أو دالة زي GETDATE(). والـ BIT بيخزن 0 أو 1 بس.',
  solution:`CREATE TABLE Employees (
    EmpID INT IDENTITY(1,1) PRIMARY KEY,
    FullName NVARCHAR(50) NOT NULL,
    Email NVARCHAR(100) UNIQUE,
    Salary DECIMAL(10,2) CHECK (Salary >= 3000),
    HireDate DATE DEFAULT GETDATE(),
    IsActive BIT DEFAULT 1
);`,
  check:{ schema:{ table:'Employees', cols:[
    {name:'EmpID',pk:1},{name:'FullName',notnull:1},{name:'Email'},{name:'Salary'},
    {name:'HireDate'},{name:'IsActive',defaultIncludes:'1'} ] },
    codeMust:['IDENTITY','UNIQUE','CHECK\\s*\\(\\s*Salary\\s*>=\\s*3000','DEFAULT\\s+GETDATE\\s*\\(','BIT'] },
  explain:'نفس سطمبة سؤال Doctors بس على شركة: كل عمود ليه نوع و Constraint.' },

{ id:'ddl-alter-add', group:'ddl', marks:2, level:'أساسي', title:'ضيف عمود Phone لجدول Students',
  prompt:'جدول Students موجود وجاهز بالبيانات. ضيف ليه عمود جديد اسمه Phone نوعه NVARCHAR(20)، وبعدين اعرض شكل الجدول بـ EXEC sp_help عشان تتأكد.',
  seed:SEED_UNI, starter:'-- اكتب أوامرك هنا\n',
  hint:'في SQL Server بنكتب ALTER TABLE Students ADD Phone ... من غير كلمة COLUMN.',
  solution:`ALTER TABLE Students ADD Phone NVARCHAR(20);
EXEC sp_help 'Students';`,
  check:{ schema:{ table:'Students', cols:[{name:'Phone'}] }, codeMust:['ALTER\\s+TABLE\\s+Students\\s+ADD\\s+Phone'] },
  explain:'ALTER بيغيّر شكل الجدول (DDL)، أما UPDATE فبيغيّر البيانات اللي جواه (DML).' },

{ id:'ddl-alter-drop', group:'ddl', marks:2, level:'أساسي', title:'امسح عمود Phone من Students',
  prompt:'جدول Students فيه عمود Phone مش محتاجينه. امسح العمود ده بس، من غير ما تمسح الجدول ولا بياناته.',
  seed:SEED_UNI + `\nALTER TABLE Students ADD Phone NVARCHAR(20);`, starter:'-- اكتب أوامرك هنا\n',
  hint:'خد بالك: في الإضافة مفيش COLUMN، لكن في المسح لازم تكتب DROP COLUMN.',
  solution:`ALTER TABLE Students DROP COLUMN Phone;`,
  check:{ schema:{ table:'Students', cols:[{name:'Name'}], absent:['Phone'] },
    queries:[{sql:'SELECT COUNT(*) FROM Students', expect:[[6]], why:'البيانات لازم تفضل موجودة — إحنا بنمسح عمود بس.'}],
    codeMust:['DROP\\s+COLUMN\\s+Phone'] },
  explain:'لو العمود عليه Constraint (زي CHECK أو DEFAULT) لازم تمسح الـ Constraint الأول وبعدين العمود.' },

{ id:'ddl-rename', group:'ddl', marks:2, level:'متوسط', title:'غيّر اسم عمود بـ sp_rename',
  prompt:'غيّر اسم عمود Name في جدول Students وخليه FullName، باستخدام EXEC sp_rename زي ما في الشيت.',
  seed:SEED_UNI, starter:'-- اكتب أوامرك هنا\n',
  hint:"الصيغة: EXEC sp_rename 'Students.Name', 'FullName', 'COLUMN';",
  solution:`EXEC sp_rename 'Students.Name', 'FullName', 'COLUMN';`,
  check:{ schema:{ table:'Students', cols:[{name:'FullName'}], absent:['Name'] }, codeMust:['sp_rename'] },
  explain:'تغيير اسم الجدول نفسه بنفس الأمر بس من غير كلمة COLUMN: EXEC sp_rename \'Students\', \'Learners\';' },

{ id:'ddl-truncate', group:'ddl', marks:2, level:'أساسي', title:'امسح كل البيانات من غير ما تمسح الجدول',
  prompt:'امسح كل البيانات من جدول Students من غير ما تمسح الجدول نفسه، وباستخدام TRUNCATE. جدول Departments وبياناته يفضلوا زي ما هما.',
  seed:SEED_UNI, starter:'-- اكتب أوامرك هنا\n',
  hint:'TRUNCATE بيمسح كل الصفوف مرة واحدة ومينفعش معاه WHERE، وترقيم الـ IDENTITY بيرجع يبدأ من الأول.',
  solution:`TRUNCATE TABLE Students;`,
  check:{ schema:{ tables:['Students'] },
    queries:[{sql:'SELECT COUNT(*) FROM Students', expect:[[0]]},
             {sql:'SELECT COUNT(*) FROM Departments', expect:[[2]], why:'جدول Departments ميتلمسش.'}],
    codeMust:['TRUNCATE\\s+TABLE\\s+Students'] },
  explain:'DELETE بيمسح صفوف بشرط و الـ IDENTITY بيكمل من آخر رقم، TRUNCATE أسرع وبيصفّر الترقيم، DROP بيمسح الجدول كله بشكله.' },

{ id:'ddl-drop-if-exists', group:'ddl', marks:2, level:'أساسي', title:'امسح جدول OldStudents بأمان',
  prompt:'فيه جدول قديم اسمه OldStudents. امسحه خالص، واكتب الأمر بصيغة متطلعش Error لو الجدول مش موجود أصلًا.',
  seed:SEED_UNI + `\nCREATE TABLE OldStudents (StudentID INT PRIMARY KEY, Name NVARCHAR(50));`,
  starter:'-- اكتب أوامرك هنا\n',
  hint:'الصيغة الآمنة فيها IF EXISTS.',
  solution:`DROP TABLE IF EXISTS OldStudents;`,
  check:{ schema:{ tables:['Students','Departments'], noTables:['OldStudents'] },
    codeMust:['DROP\\s+TABLE\\s+IF\\s+EXISTS\\s+OldStudents'] },
  explain:'لو حاولت تمسح Departments الأول هيطلع Error، لأن Students بيشاور عليه بـ Foreign Key — امسح الابن الأول.' },

{ id:'ddl-add-constraint', group:'ddl', marks:3, level:'متوسط', title:'ضيف Constraint بعد ما الجدول اتعمل',
  prompt:'جدول Students موجود. ضيف عليه Constraint اسمه CK_Students_GPA يخلي الـ GPA دايمًا بين 0 و 4، وبعدين امسح الـ Constraint ده تاني. (المحرك هنا هيقبل الأمرين ويشرحلك، المهم الصياغة الصح.)',
  seed:SEED_UNI, starter:'-- اكتب أوامرك هنا\n',
  hint:'ALTER TABLE Students ADD CONSTRAINT الاسم CHECK (الشرط); والمسح بـ DROP CONSTRAINT الاسم.',
  solution:`ALTER TABLE Students
ADD CONSTRAINT CK_Students_GPA CHECK (GPA BETWEEN 0 AND 4);

ALTER TABLE Students
DROP CONSTRAINT CK_Students_GPA;`,
  check:{ codeMust:['ADD\\s+CONSTRAINT\\s+CK_Students_GPA\\s+CHECK\\s*\\(\\s*GPA\\s+BETWEEN\\s+0\\s+AND\\s+4\\s*\\)','DROP\\s+CONSTRAINT\\s+CK_Students_GPA'] },
  explain:'تسمية الـ Constraint باسم واضح بتسهّل مسحه أو تعديله بعدين.' },

/* ---------- DML ---------- */
{ id:'dml-insert-dept', group:'dml', marks:2, level:'أساسي', title:'ضيف قسمين في INSERT واحد',
  prompt:'جدول Departments موجود وفاضي. ضيف قسمين في أمر INSERT واحد: (1, Computer Science) و (2, Information Systems).',
  seed:SEED_DEPT_EMPTY, starter:'-- اكتب أوامرك هنا\n',
  hint:'أكتر من صف في INSERT واحد: VALUES (...), (...);',
  solution:`INSERT INTO Departments (DeptID, DeptName)
VALUES (1, N'Computer Science'),
       (2, N'Information Systems');`,
  check:{ queries:[{sql:'SELECT DeptID, DeptName FROM Departments ORDER BY DeptID',
    expect:[[1,'Computer Science'],[2,'Information Systems']], ordered:true}] },
  explain:'النصوص اللي فيها عربي أو حتى إنجليزي بنكتب قبلها N عشان NVARCHAR.' },

{ id:'dml-insert-student', group:'dml', marks:3, level:'أساسي', title:'ضيف طالب — ليه مكتبناش StudentID؟',
  prompt:'ضيف طالب في جدول Students: الاسم Ahmed Ali، الإيميل ahmed@mail.com، السن 20، الـ GPA ‏3.20، والقسم 1. متكتبش StudentID ولا City، وخلّيهم يتمّلوا لوحدهم.',
  seed:SEED_UNI_EMPTY, starter:'-- اكتب أوامرك هنا\n',
  hint:'StudentID عليه IDENTITY فبيتملى لوحده، و City هتاخد Cairo من الـ DEFAULT. ولما تضيف قيم لأعمدة معينة بس، لازم تكتب أسماء الأعمدة بعد اسم الجدول.',
  solution:`INSERT INTO Students (Name, Email, Age, GPA, DeptID)
VALUES (N'Ahmed Ali', 'ahmed@mail.com', 20, 3.20, 1);`,
  check:{ queries:[{sql:'SELECT StudentID, Name, City, GPA, DeptID FROM Students',
    expect:[[1,'Ahmed Ali','Cairo',3.2,1]]}],
    codeMustNot:['INSERT\\s+INTO\\s+Students\\s*\\([^)]*StudentID'] },
  explain:'لو حاولت تكتب قيمة في عمود الـ IDENTITY هيطلعلك Error — سيبه وهو بيتملى لوحده.' },

{ id:'dml-insert-positional', group:'dml', marks:3, level:'متوسط', title:'ضيف طالب من غير ما تكتب أسماء الأعمدة',
  prompt:'ضيف الطالبة Sara Hassan من غير ما تكتب أسماء الأعمدة خالص: الإيميل sara@mail.com، السن 19، المدينة Giza، الـ GPA ‏3.75، والقسم 2. رتّب القيم بنفس ترتيب الأعمدة في الجدول (من غير عمود الـ IDENTITY).',
  seed:SEED_UNI_EMPTY, starter:'INSERT INTO Students\nVALUES ();\n',
  hint:'ترتيب الأعمدة: Name, Email, Age, City, GPA, DeptID — لازم قيمة لكل عمود بنفس الترتيب.',
  solution:`INSERT INTO Students
VALUES (N'Sara Hassan', 'sara@mail.com', 19, N'Giza', 3.75, 2);`,
  check:{ queries:[{sql:'SELECT StudentID, Name, Email, Age, City, GPA, DeptID FROM Students',
    expect:[[1,'Sara Hassan','sara@mail.com',19,'Giza',3.75,2]]}],
    codeMust:['INSERT\\s+INTO\\s+Students\\s+VALUES'] },
  explain:'الطريقة دي خطرة لو ترتيب الأعمدة اتغيّر — في الشغل الحقيقي اكتب أسماء الأعمدة دايمًا.' },

{ id:'dml-select-where', group:'dml', marks:3, level:'أساسي', title:'اعرض اللي GPA بتاعهم أكبر من 3',
  prompt:'اعرض اسم و GPA الطلبة اللي الـ GPA بتاعهم أكبر من 3، مرتبين من الأعلى للأقل.',
  seed:SEED_UNI, starter:'-- اكتب أوامرك هنا\n',
  hint:'الشرط في WHERE، والترتيب ORDER BY GPA DESC — الـ DESC من الأعلى للأقل، و ASC (الافتراضي) من الأقل للأعلى.',
  solution:`SELECT Name, GPA
FROM Students
WHERE GPA > 3
ORDER BY GPA DESC;`,
  check:{ lastSelect:{ expect:[['Mona Adel',3.9],['Sara Hassan',3.75],['Ahmed Ali',3.2],['Nour El Din',3.05]], ordered:true },
    codeMust:['WHERE\\s+GPA\\s*>\\s*3','ORDER\\s+BY\\s+GPA\\s+DESC'] },
  explain:'SELECT * بيعرض كل الأعمدة، لكن في الامتحان اعرض الأعمدة المطلوبة بس.' },

{ id:'dml-select-operators', group:'dml', marks:3, level:'متوسط', title:'علامات WHERE: IN و AND',
  prompt:'اعرض الاسم والمدينة والسن للطلبة اللي مدينتهم Cairo أو Giza وسنهم 20 سنة أو أكتر، مرتبين بالاسم أبجديًا.',
  seed:SEED_UNI, starter:'-- اكتب أوامرك هنا\n',
  hint:"بدل OR OR استخدم IN: WHERE City IN (N'Cairo', N'Giza') AND Age >= 20",
  solution:`SELECT Name, City, Age
FROM Students
WHERE City IN (N'Cairo', N'Giza') AND Age >= 20
ORDER BY Name;`,
  check:{ lastSelect:{ expect:[['Ahmed Ali','Cairo',20],['Nour El Din','Cairo',20],['Omar Khaled','Cairo',21],['Youssef Samy','Giza',22]], ordered:true },
    codeMust:['\\bIN\\s*\\(','\\bAND\\b'] },
  explain:'علامات تانية مهمة: BETWEEN و LIKE N\'A%\' (الاسم بيبدأ بحرف A) و IS NULL و <> (مش بيساوي).' },

{ id:'dml-update-one', group:'dml', marks:2, level:'أساسي', title:'عدّل GPA الطالب رقم 1',
  prompt:'عدّل الـ GPA بتاع الطالب رقم 1 وخليه 3.50. باقي الطلبة ميتلمسوش.',
  seed:SEED_UNI, starter:'-- اكتب أوامرك هنا\n',
  hint:'UPDATE ... SET ... WHERE StudentID = 1 — من غير WHERE هتعدّل كل الصفوف!',
  solution:`UPDATE Students
SET GPA = 3.50
WHERE StudentID = 1;`,
  check:{ queries:[{sql:'SELECT GPA FROM Students WHERE StudentID = 1', expect:[[3.5]]},
                   {sql:'SELECT GPA FROM Students WHERE StudentID = 2', expect:[[3.75]], why:'طالب تاني اتلمس — راجع الـ WHERE.'}],
    codeMust:['UPDATE\\s+Students','WHERE'] },
  explain:'أشهر غلطة في الامتحان: UPDATE أو DELETE من غير WHERE فالأمر يتنفذ على الجدول كله.' },

{ id:'dml-update-multi', group:'dml', marks:2, level:'أساسي', title:'عدّل أكتر من عمود في نفس الوقت',
  prompt:'الطالبة رقم 2 نقلت Alexandria وبقى سنها 21. عدّل المدينة والسن في أمر UPDATE واحد.',
  seed:SEED_UNI, starter:'-- اكتب أوامرك هنا\n',
  hint:'في SET افصل بين الأعمدة بفاصلة: SET City = ..., Age = ...',
  solution:`UPDATE Students
SET City = N'Alexandria', Age = 21
WHERE StudentID = 2;`,
  check:{ queries:[{sql:'SELECT City, Age FROM Students WHERE StudentID = 2', expect:[['Alexandria',21]]}],
    codeMust:['SET[^;]*City[^;]*Age|SET[^;]*Age[^;]*City'] },
  explain:'النص من غير علامات تنصيص غلطة: WHERE City = Cairo غلط، الصح N\'Cairo\'.' },

{ id:'dml-update-dept', group:'dml', marks:3, level:'متوسط', title:'زوّد عمر كل طلبة قسم 1 سنة',
  prompt:'زوّد عمر كل طلبة القسم رقم 1 سنة واحدة، في أمر UPDATE واحد. طلبة القسم 2 ميتلمسوش.',
  seed:SEED_UNI, starter:'-- اكتب أوامرك هنا\n',
  hint:'القيمة الجديدة مبنية على القديمة: SET Age = Age + 1',
  solution:`UPDATE Students
SET Age = Age + 1
WHERE DeptID = 1;`,
  check:{ queries:[{sql:'SELECT StudentID, Age FROM Students ORDER BY StudentID',
    expect:[[1,21],[2,19],[3,22],[4,18],[5,23],[6,20]], ordered:true}],
    codeMust:['Age\\s*=\\s*Age\\s*\\+\\s*1'] },
  explain:'نفس الفكرة بتاعة زيادة المرتبات في سؤال الامتحان: Salary = Salary + 1000.' },

{ id:'dml-delete-rows', group:'dml', marks:3, level:'أساسي', title:'امسح بشروط',
  prompt:'امسح الطالب رقم 2، وبعدين امسح كل الطلبة اللي الـ GPA بتاعهم أقل من 2. في الآخر اعرض أسماء اللي فاضلين مرتبين برقم الطالب.',
  seed:SEED_UNI, starter:'-- اكتب أوامرك هنا\n',
  hint:'أمرين DELETE كل واحد بـ WHERE، وبعدين SELECT.',
  solution:`DELETE FROM Students
WHERE StudentID = 2;

DELETE FROM Students
WHERE GPA < 2;

SELECT Name FROM Students ORDER BY StudentID;`,
  check:{ queries:[{sql:'SELECT StudentID FROM Students ORDER BY StudentID', expect:[[1],[3],[4],[6]], ordered:true}],
    lastSelect:{ expect:[['Ahmed Ali'],['Omar Khaled'],['Mona Adel'],['Nour El Din']], ordered:true },
    codeMust:['DELETE\\s+FROM\\s+Students'] },
  explain:'لو مسحت قسم من Departments وفيه طلبة مربوطين بيه، الـ Foreign Key هيمنعك — امسح الطلبة أو انقلهم الأول.' },

{ id:'dml-aggregates', group:'dml', marks:3, level:'متوسط', title:'عدد الطلبة ومتوسط الـ GPA',
  prompt:'اعرض في صف واحد: عدد الطلبة باسم StudentsCount، ومتوسط الـ GPA باسم AvgGPA، وأعلى عمر MaxAge، وأقل عمر MinAge.',
  seed:SEED_UNI, starter:'-- اكتب أوامرك هنا\n',
  hint:'COUNT(*) و AVG(GPA) و MAX(Age) و MIN(Age)، وكل واحدة ليها اسم مستعار بـ AS.',
  solution:`SELECT COUNT(*) AS StudentsCount,
       AVG(GPA) AS AvgGPA,
       MAX(Age) AS MaxAge,
       MIN(Age) AS MinAge
FROM Students;`,
  check:{ lastSelect:{ expect:[[6,3.02,22,18]] },
    codeMust:['COUNT\\s*\\(\\s*\\*\\s*\\)','AVG\\s*\\(\\s*GPA\\s*\\)','MAX\\s*\\(\\s*Age\\s*\\)','MIN\\s*\\(\\s*Age\\s*\\)'] },
  explain:'دوال التجميع بتلخّص صفوف كتير في قيمة واحدة.' },

{ id:'dml-group-by', group:'dml', marks:3, level:'متوسط', title:'عدد الطلبة في كل قسم',
  prompt:'اعرض رقم كل قسم وعدد الطلبة اللي فيه باسم StudentsCount، مرتبين برقم القسم.',
  seed:SEED_UNI, starter:'-- اكتب أوامرك هنا\n',
  hint:'SELECT DeptID, COUNT(*) ... GROUP BY DeptID',
  solution:`SELECT DeptID, COUNT(*) AS StudentsCount
FROM Students
GROUP BY DeptID
ORDER BY DeptID;`,
  check:{ lastSelect:{ expect:[[1,3],[2,3]], ordered:true }, codeMust:['GROUP\\s+BY\\s+DeptID'] },
  explain:'GROUP BY بيقسّم الصفوف مجموعات، و COUNT بيعدّ كل مجموعة لوحدها.' },

{ id:'dml-top', group:'dml', marks:2, level:'متوسط', title:'أعلى 3 طلبة في الـ GPA',
  prompt:'اعرض اسم و GPA أعلى 3 طلبة بس، مرتبين من الأعلى للأقل، باستخدام TOP.',
  seed:SEED_UNI, starter:'-- اكتب أوامرك هنا\n',
  hint:'SELECT TOP 3 ... ORDER BY GPA DESC — من غير الترتيب، TOP هتجيب أي 3 وخلاص.',
  solution:`SELECT TOP 3 Name, GPA
FROM Students
ORDER BY GPA DESC;`,
  check:{ lastSelect:{ expect:[['Mona Adel',3.9],['Sara Hassan',3.75],['Ahmed Ali',3.2]], ordered:true },
    codeMust:['TOP\\s+3'] },
  explain:'TOP من غير ORDER BY ملوش معنى — الترتيب هو اللي بيحدد «الأعلى».' },

{ id:'dml-products', group:'dml', marks:4, level:'متوسط', title:'خصم على الإلكترونيات (Products)',
  prompt:'جدول Products جاهز. اعمل خصم 10% على أسعار منتجات Electronics بس (السعر الجديد = القديم × 0.9)، وبعدين ضيف منتج جديد Mouse من Electronics بسعر 500 ومخزون 40. في الآخر اعرض الاسم والسعر مرتبين برقم المنتج.',
  seed:SEED_PRODUCTS, starter:'-- اكتب أوامرك هنا\n',
  hint:'الخصم الأول وبعدين الإضافة، عشان الـ Mouse مياخدش الخصم. ومتكتبش ProductID لأنه IDENTITY.',
  solution:`UPDATE Products
SET Price = Price * 0.9
WHERE Category = N'Electronics';

INSERT INTO Products (ProductName, Category, Price, Stock)
VALUES (N'Mouse', N'Electronics', 500, 40);

SELECT ProductName, Price FROM Products ORDER BY ProductID;`,
  check:{ lastSelect:{ expect:[['Laptop',18000],['Phone',9000],['Chair',1500],['Mouse',500]], ordered:true },
    codeMust:['UPDATE\\s+Products','INSERT\\s+INTO\\s+Products'] },
  explain:'ترتيب الأوامر بيفرق في النتيجة — دي من الحاجات اللي الامتحان بيحب يلعب عليها.' },

/* ---------- Transactions ---------- */
{ id:'tran-transfer', group:'tran', marks:4, level:'أساسي', title:'حوّل 1000 من Ahmed لـ Mona',
  prompt:'جدول Accounts فيه Ahmed رصيده 5000 و Mona رصيدها 2000. حوّل 1000 من حساب Ahmed لحساب Mona باستخدام Transaction، وثبّت التحويل في الآخر.',
  seed:SEED_ACC, starter:'-- اكتب أوامرك هنا\n',
  hint:'BEGIN TRANSACTION، خصم من الأول، إضافة للتاني، COMMIT. التحويل يا ينجح كله يا يتلغي كله.',
  solution:`BEGIN TRANSACTION;
    UPDATE Accounts SET Balance = Balance - 1000 WHERE AccID = 1;
    UPDATE Accounts SET Balance = Balance + 1000 WHERE AccID = 2;
COMMIT;`,
  check:{ queries:[{sql:'SELECT AccID, Balance FROM Accounts ORDER BY AccID', expect:[[1,4000],[2,3000]], ordered:true}],
    codeMust:['BEGIN\\s+(TRAN|TRANSACTION)','COMMIT'] },
  explain:'دي فكرة الـ Atomicity: كل الأوامر وحدة واحدة — كله أو مفيش.' },

{ id:'tran-delete-rollback', group:'tran', marks:4, level:'أساسي', title:'امسح كل الحسابات… وبعدين الغي المسح',
  prompt:'جوه Transaction امسح كل الحسابات واعرض الجدول (هيبقى فاضي)، وبعدين اعمل ROLLBACK واعرض الجدول تاني عشان تشوف البيانات رجعت.',
  seed:SEED_ACC, starter:'-- اكتب أوامرك هنا\n',
  hint:'DELETE من غير WHERE بيمسح كل الصفوف، والـ ROLLBACK بيرجّع كل حاجة زي ما كانت قبل الـ BEGIN.',
  solution:`BEGIN TRANSACTION;
    DELETE FROM Accounts;
    SELECT * FROM Accounts;
ROLLBACK;

SELECT * FROM Accounts;`,
  check:{ queries:[{sql:'SELECT AccID, Owner, Balance FROM Accounts ORDER BY AccID',
      expect:[[1,'Ahmed',5000],[2,'Mona',2000]], ordered:true}],
    lastSelect:{ expect:[[1,'Ahmed',5000],[2,'Mona',2000]], ordered:true },
    codeMust:['BEGIN\\s+(TRAN|TRANSACTION)','DELETE\\s+FROM\\s+Accounts','ROLLBACK'] },
  explain:'طول ما معملتش COMMIT، الـ ROLLBACK يقدر يلغي كل اللي حصل من أول الـ BEGIN.' },

{ id:'tran-savepoint', group:'tran', marks:5, level:'متوسط', title:'SAVE TRANSACTION: الغي جزء بس',
  prompt:'جوه Transaction: ضيف حساب Omar برقم 3 ورصيد 1500، واعمل نقطة حفظ اسمها AfterOmar، وبعدين ضيف حساب Nour برقم 4 ورصيد 800، وارجع لنقطة الحفظ بس (Nour يتمسح و Omar يفضل)، وثبّت في الآخر بـ COMMIT.',
  seed:SEED_ACC, starter:'-- اكتب أوامرك هنا\n',
  hint:'SAVE TRANSACTION AfterOmar وبعدين ROLLBACK TRANSACTION AfterOmar — دي بتلغي اللي بعد النقطة بس.',
  solution:`BEGIN TRANSACTION;
    INSERT INTO Accounts VALUES (3, N'Omar', 1500);
    SAVE TRANSACTION AfterOmar;

    INSERT INTO Accounts VALUES (4, N'Nour', 800);
    ROLLBACK TRANSACTION AfterOmar;
COMMIT;`,
  check:{ queries:[{sql:'SELECT AccID, Owner, Balance FROM Accounts ORDER BY AccID',
      expect:[[1,'Ahmed',5000],[2,'Mona',2000],[3,'Omar',1500]], ordered:true}],
    codeMust:['SAVE\\s+(TRAN|TRANSACTION)\\s+AfterOmar','ROLLBACK\\s+(TRAN|TRANSACTION)\\s+AfterOmar','COMMIT'] },
  explain:'الـ ROLLBACK لنقطة حفظ مش بيقفل الـ Transaction — لازم COMMIT أو ROLLBACK كامل في الآخر.' },

{ id:'tran-doctors-rollback', group:'tran', marks:5, level:'امتحان', title:'سؤال الامتحان: زيادة مرتبات تتلغي',
  prompt:'جدول Doctors فيه دكتورين جاهزين. جوه Transaction زوّد مرتب كل الدكاترة 1000، وبعدين الغي الزيادة، واعرض أسماء ومرتبات الدكاترة مرتبة من المرتب الأعلى للأقل.',
  seed:SEED_DOCTORS, starter:'-- اكتب أوامرك هنا\n',
  hint:'BEGIN TRANSACTION، UPDATE من غير WHERE عشان الكل، ROLLBACK، وبعدين SELECT ... ORDER BY Salary DESC.',
  solution:`BEGIN TRANSACTION;
UPDATE Doctors SET Salary = Salary + 1000;
ROLLBACK;

SELECT Name, Salary
FROM Doctors
ORDER BY Salary DESC;`,
  check:{ queries:[{sql:'SELECT Name, Salary FROM Doctors ORDER BY Salary DESC',
      expect:[['Ahmed Samir',15000],['Mona Adel',12000]], ordered:true}],
    lastSelect:{ expect:[['Ahmed Samir',15000],['Mona Adel',12000]], ordered:true },
    codeMust:['BEGIN\\s+(TRAN|TRANSACTION)','Salary\\s*=\\s*Salary\\s*\\+\\s*1000','ROLLBACK','ORDER\\s+BY\\s+Salary\\s+DESC'] },
  explain:'الـ ROLLBACK لازم يكون قبل أي COMMIT — بعد الـ COMMIT مينفعش تلغي.' },

{ id:'tran-try-catch', group:'tran', marks:5, level:'متقدم', title:'تحويل يفشل لوحده بـ TRY / CATCH',
  prompt:'اعمل تحويل 9000 من Ahmed (رصيده 5000) لـ Mona، بحيث لو حصل أي Error التحويل كله يتلغي لوحده: استخدم BEGIN TRY و BEGIN CATCH، وفي الـ CATCH اعمل ROLLBACK واطبع رسالة الخطأ بـ PRINT و ERROR_MESSAGE(). الأرصدة في الآخر لازم تفضل زي ما هي.',
  seed:SEED_ACC, starter:'-- اكتب أوامرك هنا\n',
  hint:'الخصم هيكسر CHECK (Balance >= 0) فالكود هيروح للـ CATCH ويعمل ROLLBACK.',
  solution:`BEGIN TRY
    BEGIN TRANSACTION;
        UPDATE Accounts SET Balance = Balance - 9000 WHERE AccID = 1;
        UPDATE Accounts SET Balance = Balance + 9000 WHERE AccID = 2;
    COMMIT;
END TRY
BEGIN CATCH
    ROLLBACK;
    PRINT 'Transfer failed: ' + ERROR_MESSAGE();
END CATCH;`,
  check:{ queries:[{sql:'SELECT AccID, Balance FROM Accounts ORDER BY AccID', expect:[[1,5000],[2,2000]], ordered:true}],
    codeMust:['BEGIN\\s+TRY','BEGIN\\s+CATCH','ROLLBACK'] },
  explain:'من غير TRY/CATCH، الـ Error كان هيوقفك ويسيب الـ Transaction مفتوحة وقافلة الصفوف على باقي المستخدمين.' },

{ id:'tran-truncate-rollback', group:'tran', marks:3, level:'متوسط', title:'ينفع ROLLBACK لـ TRUNCATE؟',
  prompt:'أيوه ينفع في SQL Server لو جوه Transaction ولسه معملتش COMMIT. جرّب: ابدأ Transaction، اعمل TRUNCATE لجدول Accounts، وبعدين ROLLBACK، واعرض الحسابات عشان تتأكد إنها رجعت.',
  seed:SEED_ACC, starter:'-- اكتب أوامرك هنا\n',
  hint:'BEGIN TRAN; TRUNCATE TABLE Accounts; ROLLBACK; وبعدين SELECT.',
  solution:`BEGIN TRAN;
    TRUNCATE TABLE Accounts;
ROLLBACK;

SELECT * FROM Accounts ORDER BY AccID;`,
  check:{ queries:[{sql:'SELECT AccID, Owner, Balance FROM Accounts ORDER BY AccID',
      expect:[[1,'Ahmed',5000],[2,'Mona',2000]], ordered:true}],
    codeMust:['BEGIN\\s+(TRAN|TRANSACTION)','TRUNCATE\\s+TABLE\\s+Accounts','ROLLBACK'] },
  explain:'لو نسيت تعمل COMMIT أو ROLLBACK، الـ Transaction بتفضل مفتوحة — تقدر تعرف من SELECT @@TRANCOUNT.' },

/* ---------- Full exam models ---------- */
{ id:'exam-doctors', group:'exam', marks:10, level:'امتحان', title:'نموذج الامتحان كامل: Doctors (10 درجات)',
  prompt:'السؤال الأول (5 درجات): اعمل جدول Doctors — DoctorID ترقيم تلقائي IDENTITY(1,1) Primary Key، Name نص 50 NOT NULL، Specialty نص 50، Salary رقم بكسور بشرط 5000 أو أكتر، City نص 30 قيمته الافتراضية Cairo.\nالسؤال التاني (5 درجات): 1) ضيف دكتورين في أمر INSERT واحد من غير ما تكتب DoctorID ولا City: Ahmed Samir تخصص Cardiology مرتب 15000، و Mona Adel تخصص Pediatrics مرتب 12000. 2) جوه Transaction زوّد مرتب كل الدكاترة 1000 وبعدين الغي الزيادة. 3) اعرض أسماء ومرتبات الدكاترة مرتبة من الأعلى للأقل.',
  seed:'', starter:'-- السؤال الأول\n\n-- السؤال التاني\n',
  hint:'راجع نفسك: متكتبش قيمة في عمود الـ IDENTITY، واكتب أسماء الأعمدة لما تضيف لأعمدة معينة بس، والـ ROLLBACK قبل أي COMMIT.',
  solution:`CREATE TABLE Doctors (
    DoctorID INT IDENTITY(1,1) PRIMARY KEY,
    Name NVARCHAR(50) NOT NULL,
    Specialty NVARCHAR(50),
    Salary DECIMAL(10,2) CHECK (Salary >= 5000),
    City NVARCHAR(30) DEFAULT N'Cairo'
);

INSERT INTO Doctors (Name, Specialty, Salary)
VALUES (N'Ahmed Samir', N'Cardiology', 15000),
       (N'Mona Adel', N'Pediatrics', 12000);

BEGIN TRANSACTION;
UPDATE Doctors SET Salary = Salary + 1000;
ROLLBACK;

SELECT Name, Salary
FROM Doctors
ORDER BY Salary DESC;`,
  check:{ schema:{ table:'Doctors', cols:[
      {name:'DoctorID',pk:1},{name:'Name',notnull:1},{name:'City',defaultIncludes:'Cairo'} ] },
    queries:[{sql:'SELECT DoctorID, Name, City, Salary FROM Doctors ORDER BY DoctorID',
      expect:[[1,'Ahmed Samir','Cairo',15000],[2,'Mona Adel','Cairo',12000]], ordered:true}],
    lastSelect:{ expect:[['Ahmed Samir',15000],['Mona Adel',12000]], ordered:true },
    codeMust:['IDENTITY','BEGIN\\s+(TRAN|TRANSACTION)','ROLLBACK','ORDER\\s+BY\\s+Salary\\s+DESC'] },
  explain:'ده النموذج التدريبي بنفس شكل ومستوى الامتحان — حله على SQL Server في البيت وقارن.' },

{ id:'exam-courses', group:'exam', marks:10, level:'امتحان', title:'نموذج امتحان تاني: Courses (10 درجات)',
  prompt:'السؤال الأول (5 درجات): اعمل جدول Courses — CourseID ترقيم تلقائي IDENTITY(1,1) Primary Key، Title نص 100 NOT NULL، CreditHours رقم بشرط CHECK إنه بين 1 و 4، Level نص 20 قيمته الافتراضية Beginner.\nالسؤال التاني (5 درجات): 1) ضيف كورسين في INSERT واحد من غير CourseID ولا Level: Database ساعات 2، و Programming ساعات 3. 2) جوه Transaction زوّد ساعات كل الكورسات 1 وبعدين الغي الزيادة. 3) اعرض اسم الكورس وساعاته مرتبة من الأعلى للأقل.',
  seed:'', starter:'-- السؤال الأول\n\n-- السؤال التاني\n',
  hint:'نفس سطمبة نموذج Doctors بالظبط — بس خلي بالك شرط الـ CHECK هنا BETWEEN.',
  solution:`CREATE TABLE Courses (
    CourseID INT IDENTITY(1,1) PRIMARY KEY,
    Title NVARCHAR(100) NOT NULL,
    CreditHours INT CHECK (CreditHours BETWEEN 1 AND 4),
    Level NVARCHAR(20) DEFAULT N'Beginner'
);

INSERT INTO Courses (Title, CreditHours)
VALUES (N'Database', 2),
       (N'Programming', 3);

BEGIN TRANSACTION;
UPDATE Courses SET CreditHours = CreditHours + 1;
ROLLBACK;

SELECT Title, CreditHours
FROM Courses
ORDER BY CreditHours DESC;`,
  check:{ schema:{ table:'Courses', cols:[
      {name:'CourseID',pk:1},{name:'Title',notnull:1},{name:'Level',defaultIncludes:'Beginner'} ] },
    queries:[{sql:'SELECT CourseID, Title, Level, CreditHours FROM Courses ORDER BY CourseID',
      expect:[[1,'Database','Beginner',2],[2,'Programming','Beginner',3]], ordered:true}],
    lastSelect:{ expect:[['Programming',3],['Database',2]], ordered:true },
    codeMust:['IDENTITY','CHECK\\s*\\(\\s*CreditHours\\s+BETWEEN\\s+1\\s+AND\\s+4','ROLLBACK'] },
  explain:'لو حليت النموذجين دول لوحدك من غير ما تبص على الحل، إنت جاهز للعملي.' }
];

const FREE_SEED = SEED_UNI + '\n' + SEED_ACC;

/* ================= Browser UI ================= */
const ANYA_IMG = 'data:image/jpeg;base64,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'; // optimized copy of حازم's image, embedded so the lazy file is self-contained (binary files cannot ride the snapshot push)
const UMARU_IMG = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAYEBAUEBAYFBQUGBgYHCQ4JCQgICRINDQoOFRIWFhUSFBQXGiEcFxgfGRQUHScdHyIjJSUlFhwpLCgkKyEkJST/2wBDAQYGBgkICREJCREkGBQYJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCT/wAARCAG1AbgDASIAAhEBAxEB/8QAHAAAAQQDAQAAAAAAAAAAAAAAAAEEBQYCAwcI/8QAWBAAAQMDAgIHBAUHCQILBwUBAQIDBAAFEQYhEjEHE0FRYXGBFCKRoRUyQlKxI2JygpLB0QgWJDNDU6Ky4SXCFyY0NURFVGNzdJM2ZIOjs9LwRlVlhJTx/8QAHAEAAQUBAQEAAAAAAAAAAAAABAABAgMFBgcI/8QALREAAgIBBAICAgAGAwEBAAAAAAECAxEEEiExBUETIjJRFCMzQmFxBhVSgZH/2gAMAwEAAhEDEQA/AL7JvJ1RfjqB5Jj2+Oj2eAlz3SrJ3cweRPIeVSqfGmT1rbkSg88S40hKeBhQylCgSQoeNPfqp8aGPNvI63+JnvEyknehJzSc6TlSyZuWbM4rBLLYUFBCQe/G9KNxmlHIUi7TTkrEkzm1rGWnz3yXef6Zp56CmlqV/R3SP+0O/wCc07UQE5Ow76Ak/sz6i8XhaWH+kR8z/niBtnCXD8hT9hCTebJk7fSLJx61EyprH0tHU2oupbbWD1SSvc4xyp5GuLSLrapDrUlDLE1t1xa2VABKTvk4p4zW5DauS+KaR6LzmimFqvtsvbfWQJ8eSO3gWCR5jnUjjFHpp9HnE4uLwzGl5GjnSjnTvoZdlN6Pj/QrqOf+1ZW/69Wqqr0fjhiXjf8A61k/5qs7jqGkla1BKQMkk4AoKT5D5LngzpCMVVbn0i2mI6Y8EO3OUNuqiJ4gPNXIfGoaVetWXjZC49njq7E/lXsefIGqp2xj2y+vS2T9F8lTosJsuSZDTKBzLigkfOq5L6RbUhRbt7cm5u8v6K2Sn9o4FVtrTMMvCRNU/cX/AO8luFwjyHIVLIbS2nhQAlI5ADAoSWtS/ENr8dH+5mpzUuqLh/UxIdsQrtdUXVgeQwKj5lll3lPDeLxMlo4grqUENIG/cmpcAZooWeqm/YZDT1x6REx9K2iMQUQW1LG/G5lZ+JqTajssJCWm0JSPujFZ0Yqh2SfZaHZyoHLFFFNyLgOXbRk9tGKMeFPhjvAh7ydq0MTosp11piQ06tkhLiUKBKD3Goi/2W73ySmK3chAtfCOt6kflnT2pz9kcvGndh05bdNRDGtzHVpO61KOVuHvUe2p4W3LfJEkqZfTlr9tXA9vjCW2cKZLgCh6U+QtCxlCgrBwSDnBqEvmltOXd8OXOFFU+7sHFHgWTjsOxJqMEm+RNk3gEdhprItECYD7RDjuk9qmwab2OwsaeiqjRn5LjRVxJS+4V8HgCeypTGKeUnF8MdEAvRdsS4HY3tEVxOeFTLyhw55450v0fqCECYt0alpHJuU3jP6yanTRTfLJ9jlWkzpUiZEY1FbH2LWglclUbLqXiMcKTjcJzudq6tYNQ2G6MIbtMuKtCBgNNkJKPDh5iqjgDfFQd5Vpptwuz5EOO+kZ6wOhDifUHNaWk1jrWNpn6vSRu5bwdlBB+rWuTGZlsOMSG0OtrSUqQsZBHdiuFs9LsfTagmHqZq6sJ/6PJSpSgO4OAfjVptn8ojRUuKlyW/JhvclNLZUrHqBuK2qrVNZMK7TTrY3nWxWkNQJtCSVW6YlTsIn+xI+s1nu3yKdSGG5Mdxh1PE24koUO8EVA9IHS5o69w7au3XMLkRprTh4mlpIRuFb47jW+LrXTc5Q9nvUJRI5FzhPzrD19Eo2boI3tFfvqSm+S09GU51/Ty4D7hcetj64alKO5Sk5Sf2SPhVvNUDowlMP3LUxZdbWhUtsgpUCD+TGSKv8AmrEnhZOf10UrpYCq7qbP03p3bI9qV/lqxVXdTbXnTyh/2wj4ppn0CFg7KVPKjGRzoFOhhaKKKQ5pmPGPDfeTzbbUoegqH0ZfXdQWNuVI4faEqKHcDAyOW3kRW/V0v2LTc9wH3lNFtOO1Sth+NRWmo5sV7ftitkSIrb6P0kgJV+6nDYVqVLz2WwcqKKKYCwFFFFIRzsKIoKiaTnWmZLagRlyH1FLaBkkAk/AVrnkyi5PETdmo+Rf7fHTJK5CSYyuBxKdyFYzjHbUT/PBU0y2rZAek9WeBt1B24iNiRzA/hUhA0zAiPNyFtdbIS11a1KOyickqPicmomhDSwqWbyUiyES4zb7ZyhxIUk+Brd4Vg02llCW0JCUpGABsAKh7tdpDsr6ItOFTVDLrpGUxkn7R8e4U05qC3Ms8boLNXqFClcZKRbZC1BcSI0uTKcfdUEI7BxncnsFWi3aJ61QevT5kKI/qEHDafPvqasVgh2GL1MVGVqPE46rdbiu8mpSsG/VOTe0+gKbJwpjV+kN4sCLCbDUaO00hIwAhIFb+EdwpaKDc5P2LsjZdhhyHRIbSqJKTumRGPAtJ8xz9al7HrKZa5TVu1EtLrTquBi4JHCCexLg7D48j4VqrTLiMy47jD7aXG3ElKkntFFafVSrks9A2o0sLY4aOi8xkHI76wdfbjNqdecS2hIyVKVgAVza1a+d0xDdslxbkXCextCCBlUlo8iTyHDyJ8qYy4V21U8JOpJOGQcot7BIaR+kftGtiWtgobjEr8ZY54lwgsWtH4oukOy25c9524vuh9R4GEpUrY8Xby7K2P2yffFcd/uLkpJ5xWSW2B5jmr1qSYYbjNJaZbS22kYSlIwAK21kW6uUuEblWmhDlLk0xojENoNRmW2UDklCcCt4pBS0I232ENBt3UE4rXIksQ2VvyXUMtIGVLWcAetUDUHTHbIK1sWhhVxeG3WZ4WgfPmfSrKqJ2P6oqnbCC+zOh0wuV/tVnRxT7hGjDOPfWM/CuF3npA1Hd8pkXExmlDBajDgGPPnVZXJbK8kqdV94kkk+ZrSr8U3zJmfZ5KK4ijuFw6YtORFFEYS5qh2tN4SfU1XZ3TbMXxJgWVpG2yn3ST8AK5b7UtWeBKU+dSGnbDd9VXZq2WtAdku5PclKRzUT2CjYePqj3yCT8hY+izyulbVklR4JUaMDyS2yNvjUY/rfVEknjvswZ7EEJHyFXS9/yf73arEufGubU6W0grcjIQRkAb8J7TVW6KnbB/PBhnU7CXo7qS231xwhDuduMd3ZvyzREdNXH0DS1lj9kaLxqKV9S53V0jnwOKP4Vv+kNVsjPtd7QMcyXK9aRrdDhNhEWKwygDADbYSMelb+FJGCkHwIzU/hh+it6uz9nkdnW2qYauFN7lDAxwugK+ORTiZ0larl29cNU5pIXsp1tsIWR3Z7K9Kag0Pp7UrJbuNsYWrsdQkIcT5KFcF6Tei9/RDiZsAvy7Sv6zpRksHOOFRHYe+ovTVv0WQ1dn7JPRfSVp+0QGbbIjSLeBup1SusSpR5qJ571dbtZbLrm2NB5SZLSTxtPMOYKD3givPBAVzqRsWoLnpmQZFqlFkqGFtqGW1+JTyzQN3jk3mD5DqvI+pnWY2ldVackI+hr4m4QQocUW4ZyB4KFXpOVJ3GDXnaTrfU85ZW7fJY/NbIQn4CtLeqtQMniRfLgD4uZ/GqJ+Nsn2wheQrXR6OWpDaVKWtKUpGVKJwAO+ud6k6YIEJTkaxNJnvpJBeUcMpPh2qrnl11zqK9W76MmzuOMVZWpCeFbg7EkjsqCJS0nixwpA7KnR4xJ5mU3+RysVk3d9Z3+9EmZc3UtH+yZPVoHw3+dV1x9niJOVq7zk59a0uOF1XEc8PYKROAMVqRqhHhIzp3TfbN6ZAOwbIzU/O0Xqa12v6UmWSWzCKQouqTskHkTjcVW0+6UkbEHIr09oDpPsmurKLXeHI8ef1XUyI7yglL4xgqTnbfuqxIplJs80h1J7CKsULo/1NdIyZEewTHGVbpUW+HI8M4qJvsVnT+p5sSG6iQzClqS0sHiC0pVt58q9X6H1fC1vYWLnE4UrA4H2Ad2XBzT5d3hTYGc2lweZ39H6q0+OvNrukHHNxoKGPMpp/aelPW1gWEM3p99Cf7GYA4PnvXqk45EAjuNV3UPR/pvUwUbhbGS8oY69ocDg9RTOtP0R+TPZzzTv8pBskNajs5Z/wDeIZ4h5lJ3+FXZ7Vll1VL0/Js1wZlpTNHEEn3kZTyKTuK5JrvoVuWm23Z9pWu4wEAqUjh/KsjxH2h4iucQ5Um3S2p0B9yNKaIU262cEEUNZpU+hOCkuD2yDmlrknRh02s35xqzajLUW5H3WpQ91qQe4/dV+Ndb3zvtQE4OLwyiUcBRRSFSUgkqAA3JPZURJZeCu6nIuFxtNnTv1z/tDo7kI3+ZxS6qSbdLtl5H1Yr3VPH/ALpexPocGk00k3i7z78oHqlf0aLn+7TzUPM1PXO3t3OA/EfGUPNlKvWoZ5D92zETaCDyoqC0pPddhrt0w/02ArqXAftD7K/Iip2pIDshtlgKKKKcqOcjlzxTF+3XB2WpxF2U0wTkMhpJwO7NPhyFZ8WK1zymq11vMTFuMyytS2220qV9ZSUgE+dZgDxpAonnSjwpkhbpWSw3yReoLsu2xUNRUhyfJV1UdrvUftHwHM1vsdnbs8Qt562Q4eN94/WcWeZqNsqPpe/Tbwv3mY6jDi55AJ+uoeZ2z4VZKw9dqHOW1dHtX/GPEQ0mmU2vs+wrW/IajMqefdQ22kbqWcAVmpQbbUtRACRkk9gpdJaXRqpab/d0FyEVZgxFfUKR/aqHaTzHhQ+l0sr5YRv6jUxpjukRTF9VcSfoq13G4pHNbTWEftKxmtzkm8xxxSNNXNCBzUgJcx6A5rqrbKGkhCEJQkcgBgCs8AjGBWwvGVpcmQ/LzzwjldvukW5tFcZ3JScKQoEKQe4g8qd5qV11pIyGDe7Q3wXWIOIpTsJSBuW1Dt25HsNQNunNXKCxMYJ6t5AUAeY8D4isvV6T4Xx0auk1Svjn2RepQmEuFd0pwqI8lLiu0tLISofgfSp1OD/pUdqGKJtjnR+EqK2F4A5k4yPninNtUtdvjF0EOFpBUDzBwM0K39UFjmkpTSVWJBVb1Zr206UR1TyjImKGURmjlXme4VFdJ+tZGmYceDbylM6YFHrDv1SBsT555Vxha1uurddcW44s8S1rOSo95Nauj0PyfaXRn6vWKv6x7JbUurLtqt8quLvBHBy3FbJ6tH8T4moB6QEe63jPImtshwoaJSd+QpkgYG/PvrchXGCxFGJZbKbzJirJUeJSiTSbYrLA7qMDuqeCnIg5VJ6c1FcNK3Zq6Wt/qZLe2SMhSTzSR2g1G7CjIpDHpPS3T7py6sITeCq1SgPe4gVNKPgob/GuD6zl22fqy6S7QCmA9JUtkYxtnmB3E5qEz3YpMnwpxkjvPRJ0ysrZY09qR/gdQAiNMWdljkErPf49tdryCAQcjGc14bBOd66Donpmv2kkoiPn6Ut6TjqXlHiQO5Kuzy5UsjSieo61yYzM2O5HktpdZcSULbWMhQPMVzu0dPmjrg2n2p2Tb3ftIebKgD4FOax1B096UtcNa7c85c5RT+TbQgpSSe9R5UiKTRwbVlpb05q27WNtfE3EkFLRzk8B3APiAQKjc71rul1fvN4kXWWrL8p5TrmNh7xzgeVD2Qys9ySflUc4WS9LksNi0Pf9QtpkQoSW4yxlL76uFKvEdpqac6H9SIRkSLetX3QtQ/dXQ7XqKzWTT1qYeltpV7K1wtIBW4fdH2U5NbkavbmSjDt9qucqUAFFosFspSeSiVYwDWRLU3uT2rg269JTj7dnCLlbJtmnLg3GOqPJRvwncKT3g9ophM/qFV07pbi3GWbZNfskyIttSmSpQCwsKxgZT25B28aoEuzXRuOtTtrnNo4eLiVHWAB38q06JylBOfZm6ipQn9eiGrLFY79owe3NZVaCsKx34s5ORyNZUYpyIYqzaB1zO0Je0TY+XIzuESY+dnUfxHYarNJikLs9pad1FbdVWpq6WuQl5hwfrIV2pUOwipGvH+i9dXbQ1wEu3OcbKyOvjLPuPDx7j416O0X0q6d1k0lDMkQ5uwVFkEJVn808lelLJFxLkQFApIBBGCDyry50s6Id0PqEutBS7VPUpcdZ5oVzUg/HavUeR2HszXMv5QUm1p0KuLNdR7ap9tURsH3yoH3jju4c/KkxQz0edz76cHzz2jyr1P0OarXq7RbDsgj2uEsxHt/rcIHCr1BHwNeUojnECkncV3b+TPIIGo4+fdC2HMeJCh+6hNVFbckprMTt+MbVXdRTXbhITp+3KIkPjMh1P9g12+p7KTUupXoE1m1xEJakSR7sl7ZpGe49p8Kk7BY2LRHUQsvSXjxvPr3U4r/85VmN4JV17Fvl/wDCQgw2rfCajMp4W2khCQO4VtB76zJ2rCqiLeeSu6gt0mJLRfLY2XJLCeF1of27XaPMdlSluuUe6Qm5cZfE2seqT2gjsNLeLoxZoDkuQfcSNgOaj2AeJqI0tbZTPtFzl4ZcnKDnsyBhLXd5qxzqyLJTw4ZZP5HdRSGinyCYOdDlS1rdfajNlx5xDaB2rIAqFm61tEZRQ0tct37kdJV8+Va+Ueaabxep1DxXBsn086b3OX7Da5crP9S0tY8wDiqs9qq8S9ocJqGg81vniWB+iKg9QGZJtzq5lwfkK2HCDwo5gchVU7VhnZ+J/wCDayU1basJHQNMQvYLBBYUPe6oLWe9Stz8yaldsVqjjhjtpHYkD5VsrmrH9meowhtW39ETqgrdtqYLailye+1DSR+erB+Wa61CitRITMZpIS20hKEgDkAMVye6nhu+nVqOEC6NcRPiFAfOuuoO1bvi4pVtowvLye6KCiiitTJjhgHnXI7YwmFc77b2/wCrjXBzgA5JSsBeP8RrqF4usayWx+4S1hDLCCtRPb4DxNcusLclxqVcZrfVy7i+qU4j7gP1U+iQKy/KNfGl7NnxKlulJdEnS0gpa543gpc70lKOVIRxjpnaWnVUJxW7aoeEeijn8RVDxjau79I2klapsyPZMCdEUXWM/b23R6j5gVwuSw9DkrjSmXI8hGymnBgpNdJ4+6Mq1H2c/wCQpkp7vQ1l/wBUP0hWjtFPHUcbakjtG1MkknGRitAz/RlRRSGkREJ3oz4UtFIcSjel3owaYQdtKKxG/bSjmakJi0hGRilpCcGkMIsEINS0BhqXLix31KQ0+6hpakjJAUQCfnUUvdJFW7o6sq7/AK5sNuSMgykOueCG/fP4fOmRYnweq9MaGsOkoLcW2wWwpCQDIcAU64cc1KNRGp7HdbZqBWo7NEE5LzCWJcQKCVkJJKVoJ2zuRiruN/CjFNhFULZRluOXzPpLWj8C3NWO4Qo7ctqRJfmI4AhKFcWE95OMV04oSsEKSFA8wRmlwKWkuCVtrmUjXPRHpvW0VZciIhT8Hq5cdISoH84DZQ8K8qaq0vcdHXt+z3NvhfZwQsfVcSeSknuNe4q5D/KS0zHn6SavqUASrc6lJWBuptZwQfIkH406Iwk84Z5kPlQOVG5oApEsC0ZxRSdtKQwZFKDhQUCQU7gjmKTAoxSxgfJNxdb6mhMlmPfri22duEPq2HrUZLnS7k7186U9JdPNbqypXxNNyKE0siwZxzwyPMGu6fyaEK9t1Gvfh4I6c+PvmuEt/wDKEetegf5M6MwtRLzzkMpx5IP8aH1P4Cn0dknQItyjrjymUOtKGClQqusypOjZCI8txUizPK4W31HKoxPJKu9PjVprTLiszWFx5DYcacBSpJGxFZWCFduPq+h2haVoCknIIyDSE4GTVY07Kfs9xXp2Y4VpCS5DdVzW390+KaktUXY2iyyJLXvPEdW0kfaWTgfP8Kg1yXOt7sERkam1ItSk8VutSuFIPJx/tPjwj51aAds86jdP2oWi0sQ85WlPE4rtUs7qJ9adOTGGpTcRbmH3UqWhB+0BzNSSwVXS3PbHpG870UUU+Ac86/RTLq+OUt6Ws/aeWVfLlT1pttlPC22hI7gMUClohybPU6dFTUsQikKTtUffhm1SCnmlPF8DT4isHmkvNLaWdlpKTUewlxWMF8gPCRCjvA5DjaVfEU4qt6EuBlWNERwkvwVGOsHngfVPwqyVjWx2yaZgSWG0Rt/guT7YtLBxIZWl9k9y0KCh+GPWuiaX1JE1Na25kdY48cLrR+s0sc0qHYQaplR7trcamKuFslvW6ar67jOOFzH30nZVG6HVqnKl0Z2t0fzrjtHWqZXW8QrJDcmT5DcdlAyVLP4d5rnqbxrIDhN5gn84xd/xpou1vXCcmfeZztyeb/qkrAS234hA2z4mtKfka0sozK/FWOX36FuNxl61mIlS2lx7SwrjixVbKeUOTjg/BPrUgkEHJoAwPEUuaxNRfK2e5m5TVGuO2KExRilz4UUOXCYoO1LRSEIOVQmp9I2/VEByPIZbS/wnqpAT77auw57vCpykzU67HB5RCUFJYZ5muVulWe4yLdNbKJEdXCodih2KHgajH2urcC8e6rn4Gu8dJWiTqaAJkFAFyipyj/vkdqD491cQKSriQ4gpUDwqSRgg8iDXT6TUK2H+TntXpnVLPoZ0hrJaFMqAO6TyNYk0U2BYCiiikIBRse0Umd6NqWRC4xRmjY0lJsRkDmgb0goSSpXCkZP4UsiRkhPG8lPccmu3/wAmmwqlX+535xvLURn2VpR/vFnKseSQPjXGEILSQG0rccUcAAZKj3CvXfRBZIFj0FbGYMhmSXke0PvNnIW6vdXw5elIefRdKKKgdWaytWkYZenSEl9YwzFQcuvq7EpTz3NM2orkpjFyeEToWlRICgSDggHlS1xOzO6utk2TqZh5C5txcL0u1PL/ACRTyQlKvsrSNs8jvVvgdMVh91q9tTLHI7Uy2jwZ8FjY1TXqK59MJs0dsFlovtc96fJjcXoxuiVkBT5baQPvKKxt8qlJXSvoyOz1gv0V4nkhjLi1eASBmuL9Nmpr1quJDk/RzsOwx3yUF0YdWvGAtafsp32FTdkVxkjCibecHG0ns7RzrKnDjCHRlOx7DTY5bPCvbxqz0JgRtjJoA2pcZFG1IiFFFFPkYCM0gGKU0DlvUGySFaGZKfDJr0B/JlSfYtRL7DIZHrwH+NcCjoyouHPcD4V3DoAuTtjSpmYkNxL46pUZwj+0QMcJP5w5eVD6l/Qn8bnF4O8UUUVmgL44IPVltdlwEzIYAnQV9eyRzOOafUZFRkq5N6lm6eQ1uyviluDu4RyPrVvO4qmWCzOW7WlxHAv2ZLJWwSPdTxqBIHrmmwH0WJwee0XEqCUlSiABuSTiq+7CfvC3btHJDzSk+xcWwKUk59FZPpipO725Vyh9Sh0trSoKT91R+6odoNZ2q6NyYTnWtiO7HJQ80Ts2QPwxuPCmbKq+OULb7gzcGeNvKVp91xtX1m1dxH7+2imNrjiTLcvTjZQ4+nhaTyw32FXeTz8KKcqnBZ4OMqUlsFSlADvJxTGRf7fGJBkJWofZb94/Kq4ppUk8Ul51888KVt8KyS020PdQhIorCPTJah/6JB3UshzIjQikdjjysD4Uyel3KSD1sxSEn7LXu/OtYkNqUEoJdWTgIbHEflUvA0tqG6KAj2d5tJP9ZI9xPz3pYfoCs1kI8ykaNN3hemrkmUnjXGc92QjOSofe8xXXIktmdHbkx3EuNODiSpJ2IqlwuiS5SBm4XNmOPux0cZHqasEbQkjTsZP0FcnDjdxiWctunvyPqmhtRpHL7Lszp6+mU9sWTVGapzPSApTJJtMhRClICmVBaVEHBI8NqaDUk26P9WqPKYSeWRwjyrKlBxDYVSksl7xS1ohIWiI0lwkrCcEmt9QKxKWlTypMCkMFKOVA8qDSGCiiikIKSlpMUhwxXMOk3o/W91t+s7JU9zlR0DdwffA7++un4pDV1F0qpboldtSsjhnl3KXkYxkeNN3Iy0/U95Pzrter+imHd3XJ9oWmDLVlS28fknT4jsPlXMbvpe+WJxSZ9tfQhJ/rWxxoPjkV0dGsrsj2c/fo51vhcFbJ4T7wKfA0oIPaKe8baxglJHbmkLDShngSaKyn0DOIz2Bpcjwpz7Mz2tilEdkbcCaQsDQEZrIIWv6iCfE05BaScJKR4CpK32G73ZQTAtkuRn7SUEJ+J2qMpxXLY8apS6REJilX1zgdwpzFiuPPIjxGFvPOHCG2xlSq6BZehy6y1Jcu0pqC2dy2176/jyFdH09o+z6Yb4YEUJcP1n3DxOK9aCu8hCPEeWG0+PnJ5l0Vno+6N/oJabrdkpXcOH8k0N0sA/ir8Ksh00YklyTZrnPsrrh4lpiOYbWe8oPu1NqWlIyogDxOKYyr5a4hw/cIzZ7i4M/CsiWotct+TXjpq1HZjgbLt+pn0FuRre7Fs7ENtoQr4gZrK3aWtttke1JQ5ImYwZUlZddP6x5elYq1fZh9WZ1p/wC7QpX4CsU6riuD8lCuLv6MVVNO26fDY8KK4PKRNY8axcabeSUutocT91QBFRQ1CtR92y3ZX/8AXx++lF+eP/Ud3H/wf9ap2TXRa3EftwIbSuJqKwhXelsA/hWUqIxMjuRpDSHWXAUrQsZChUQ/qtEXg9otd0Z41BCeJj6yjyG3bWR1ZCb/AK+NcGBzy5GVj8KltsGxE5zqvolmQXXJdg/pUZR4vZVHDjfgnPMfOufvNlpwsSGi04OaHUkEfGvRbWqrK/sm4MpPc5lJHxon2ax6maxMjRJqcbK2KgPAjetCnXzgts1lAF+gjPmJ5tciJO7ZI7h2VqMd5A2AV5V2m49C1pdyq3T5UNX3VflEfPcVX5fQ1e2ifZZ8OQn88KQaPhr6pf4M+WgsRzQhY5oUPSk4u/Pwq8u9F2rGTgQWHR+Y+P303T0b6sUoj6II8etTj8at/iq/2V/wln6KeErV9VtR9Nq2IjknLisgfZHZV2Z6LNWPKSFQ47QI3Up4HHwqyWXoXSlaXL1cQ6kHJYjJKQfAqO9QnrKorOScNFbJ4wUPSumZeq7k3EjIUmOkjr5AGUtJ7fWu6ytOsfQDNsg5Y9kSgxVDm2tG6T8ae221w7REREgR24zCOSGxgf606NYup1krZZXRsUaSNUcFk0ff/wCclhjzlo4H8FuQ32odTsofvqarnemZn0Hq9cRauGJeE8aByCZCBv8AtJ+YrolXwluWTm9dR8VrS6Ck7e7t2paKkBp46CoDUFqkyJTDkIEJklMeXj+7zni8xuPWp+ikTrscHlCJCQAAAANgB2UUtFNgg2zgUDoovcpIVOmxoKfutjrFfuFWW39E1hjEGYZFwX29cvCc+Qq8tRH3t0Mqx307atDit1uJT4DetPbk07dfdPtkHb7JbbUhKIUGNHSnYcCAD8aelClnCUlVTTdsjt7kcfnypy2hDQwhKUjwFSUAOVjfZCNWyQ5jKOAHtVVc6SZn0Bp4sMvgzrgoRmEjbGfrK9BXQgdudckvx/nhq6dIK/6Ja0+xxu4u5y4r8BVepkq62w3x1fyXLPSKuxHRGZbZQMJbSEj0qw2K1FShLfGAPqJPb41uhacbZWFvqDhHJIG1TXCAMYxXMyeXk7G2/K2xMk0uBWIpaiChy5UUUUhgooopCCiiikIKKKKQgpcCkopCEIxSFIIwcEHsrI9lJUk8D4IyZpmyXAESrVDdzzJaGfjUU50Z6TdyTZ2kn8xak/vq0Yoq2N810yDqi/RUR0VaSzn6NO/e6v8AjW5no10mycizMqx99SlfvqVuOoYNuWGVrU7JV9RhkcbivQcvWtLUbUl6wrhbs0Y8isdY8R5ch86ujZbL2VyhXHlpGTdlsFlb4kQbdEQN+IoSPma0q1bb+sRGgNvzXV5CG47RwrHcTtUpD0TamF9bKQ5cH+Zclq49/Ach8KjekSSLHEs86OykLjzkkBIx7nCeIfCrFXuf2ZWrYZxFGxB1PO/qLbGgoPJUl3iV+yn+NbkaXvEk5m39xA+5FaCPmcmrM24l5tDqFBSFpCknvBFZim2JdIplqZdIriNB2jYyvapqh9p99Ss+mwp/G0zZoeOotcRBHb1YJ+NShoG/+lSyUu2b7ZqbYab2Q0hI/NTitgHdWaWnFnCUEjyrcIL6vsY8zT8lbs/bG/IHNIDT0Wxw81pFZi1kkZc+Ap1FkflX7IC/Wz6YtMiGFcDigFNL+4sHKT8QK2Wiei5W5iQFocKk4WRy4hsr5g1OG1j75FUbSUhUHU1602+otpRJW/FJ7QrCikftZ+NTUJYJKzK4LC/boklJS/FYdSexbYNRUjRdieJUiEIy+xcdRbPyNWhVtcxstJrWuA+kZCeLHdVeGPG9r2VFzTV0h5NvvbjieYamoDg/aGCKbu3G5WzJudqd6sc5EU9YnzxzFXBxhxH1kKHpWASeVQlWn2giGqfsr1vukO6NdZDkIdHbg7jzHMU786xu2lLfcVmQ0FQ5g3EmP7is+OOY86hnp1z084Gry2X4hPuT2U7D/wARPZ58qpnT7iGV3RkTdJWLTqH20uNrStChlKknIIrOhuS4KSlophyL1FGeetxfi4EuGtMqOfz0b49RketdEs1zavNpiXFn6klpLo8MjlVONOujuV7Gq5afXsIrvtEfP905vgeSuIfCjtLL0Y/lqd0FNei6UUcq1SnxHjOvE4S2gqPoM0Uc7CO5pGbbrboJbWlQBIPCc4PdWVUrozlLMSZFfyHesEhIVzKFjINXWkWX1fFNxCiiikUmf/4KQbUtJWzgsEooopCIfWF7/m9pybOSAXgjq2E53U4r3Uj4mqTYrZ9E2tiMpXG6BxOr++s7qPxzT7XMo3TU9ss6SlTEFJnyB+ecpbH4n0pRnNYfkrcyUEdJ4ynbXufbFooorKNMKyztWIBzvS0hMKKKKQwUUUUhBRRRSEFFFFIQUUUEUhCE0Um3acVESb09Jkrt9lYEyYDhaicNMeKld/gKnGDk+B84Q9uN0iWqOX5TwbTyA5lR7gOZPlTBmLe9R4P5S0W8/aI/pDo8Puj51J2nSjMV9M24uGfcOfXOD3W/BCewVPYx5UVCpRArdV6iRto0/bbI3wQoyUrP1nV+84s+KjuakgNsdlG1bmo7jpHCn17Kt5ApTzyzUBtVc1VEbuNy0/CdHE25LWVDvAaV/Grq1bUpGXFcRPwqu3ZtL2urTGSkBMWG/IOPvKKUD99X01vdyQjas8GnRbD7lhZjFfWqiLcilX6CykfICrEi2LO61AY7qitLJNvvt9th2Sp1E5ofmup97/Ek/GrT25qUq8Mpna2+Bmi3NA+9xK8zW9MdpA91CRW0UUtqRDcxABjlS4zSpGVAd9PRGRwbgZxVtdTkuCmVmOxjijFKdjjxoqOCawJXOdSW5/8AnZcX4W01mLHuEf8AOUhSkqT+snb1FdGqsT2ANe29fL2iA815lKkqH41OHMiyt4ZM2e5M3i3Rp0f+rfbCwO7PMeY5U+qp6bP0FqC4afXlLDuZ0MHsSo/lEjyVv+tVs51CccPBCXD4MSkHmM1qchsuDdOD3inzUYONcWSCeyoOPd1O6in2haEp9nYaeQoc1BRUD8CBTSraWWNGeeEK7bVp/q1Z8DTR6PxJU283lJBSUqGx/wBKnsVi4yh1PCpIIqpw9ouja0cxuFjl6YcXMsTSpEAniegZ3T3lvu/Rp9bLnFu8REqI5xtq2IOxSe0Edhq5SLeU5U3uO6qFqDT0m0zV32xtHrCeKXDGyZCe0gdivxoe2nKNXTapS+rJaimttuUe6w0Soy+JtffzSe0EdhHdTqgGsMOCo5co2XU1nuvFhpxwwZHcUOfVPooD41I1G6ihKuFllx2x+VLZU2e5Y3SfiBVlMtskV3Q3wcf2dPG+1QWsJJbtKobRPtE9QjNAdpVzPoM04sF4Tc9NxLoEFQcjJcUlO54uHcD1BFQtgntaivqp01xLTsbKI0Jey2x2rIPMmtKRyldTjNt+h3d7S9Z3Id2tjSnFxGgy8yn+2a7h4g7ipq23KLdIiJUV0LbV8Qe4jsNPykH3T3VRtQIFrvSE6fU4m5vHicjtDLS096xyHnTJk8fL9X2XSitMJb7kZpUlCUPFIK0pOQD4GipAMotPA5pDQaStkmLSKUG0laiAlIyT3UoqudIlzXa9JTSySJEkCKzjnxuHhH4k+lNJ4WSyuO6SiUuxyFXaTcr65ubjJUprwZR7qPkCfWpetECIiBCYiNgBDDaWxjuAxTiuVvnvm2dhXFRiooKUDFJSk1STYUUUUhgoooxSEFFFFIQUUUUhBRRRSEFapElqKwt99xLbSBlS1HAArVcLhHtkVyTKdDbaOeeZPYB3mmFsscrUrjdyvTamYiVBcaAds9ynO8+FW117iE5qCyzSyJuqgpxC3bdZk7qf+q7ISOfD91PjVps8SBEtzLdubS3GKApOBjIPae8mmmrHfZdMXAt7K6gtIwO1WEj8ak4kcR4zLCNw2hKB44AFGqOFhAFtrksvo2gZrNtlbxwgZpzHt6nMKcHCO7tNSLTSWwEpAAqcYNsClZjoax7alI4nPfPd2CnaUhOwGBT6M2Or4j200cHC4QOWaLdO1JgqscngTzqnwAq4a6vT/MRmmIafAkFavxFW8nhGTyFVXo8R7a3Pu3P2+c8+D+YDwI+SalTH7E1wmx1eUi2a0s0wYDc1l2Cs96h76PwVVhqE6Q2i3YE3EfWtspmWD4JXhX+EmplCw4hK0nIUMjyqV6wyEHlZMhSmig1UTMmBl1PnUioe7Ua2rgWk+NSDriUtk5HKiqWlFgtye4jlfWPnWxlIUhe3IVr57mlC1JyAcA86Gys5Ze02jGq7eMI1lppz7xktfFvP+7VhNVzUiuDUWll4/wCnLR8WV1Kv8kSNmv4Ko8eHqKMkl+0uh5YTzWydnB+yc+gqdZcQ80hxCgpC0hSSO0EbU+kMNyo62XU8SFpKVJI5gjBqoaKU7EhybI+oqdtL6owJ5qa5tn9kj4Grb4c5Kq5NrDLfFdT1fCSAR31T5p6jpFhOJxwS4DrZx2lC0qHyUaslVjUK0R9V6ZeUoJ4nH2RnbOW8/uql2OSwWVwxJlopaQHNLUBzEjNaXYaJAII97sIpwazjcIeGRTqO54E5OKyjmeo7I9pG4KvMZs/R8hWJzSBsg9jo9efxp8haXUhaFBSVDIIOcjvroV0hoksqQ42lba0lKknkQeYrlaIy9L3lVidUVRHQp2A4fu53aJ709ngaE1mm28o1NBrPk+suyUpFDalxRWZ0ag76MnizbrhairP0fNcQgfmL99P+Y1O3mwxrs3xEdTKb95qQjZaFdm/aKq2knTD1tOjnAROhIeA71tqKT8lCr9WpW8xRyuuTqvbXsrMfVzkSxzlXBIE+AeqWkf2iuSSPA7U90xZzboZkSTxz5f5V9w7nJ+z5DOKgNUWkvawtAQcMzCOuSOSurPEM1dhty2p8Eb2owWz2ZAAGikop8gJmaSlNJW0TFFUPpBke26gsdqCsoZK57g/RHCjP6yj8KvgGa5k/INy1tfJh3bjdXAb/AFRxK+aqF1lmypmj42vfan+h6OVGcUUVzLydPgWkzikpcUhCg7bilyKSimFgXIpKKKQ2BQRRSUUhC5FGRSUUhYFrVLlMwo7kh9xLbTaSpS1cgKzJABJ5CoGNGOtLnlQJskNe+eUt0fikH41bXDcyM5KKyzbYra7qSai+XNooiNHMGMr/AOood57KuIXtisUgISEjkNgKcx4anzxAYR30dGK6RlXXbnlld1gCu0Nt7gOy47avIupq5x4TbHv81dpNV/WsdDdphpSAM3CL/wDUFWnGKvUcIEssykkJS0U1Rco67k7bkqPtDTSXlDGwSokDf0NOigkmZIQ1wkbim6jlRPfvRRirHNyWGMoJckPq25G06cuMtOONDCg2D2rIwkfEitdomWrROmYablMZiIZZQn31bqIG+BzJJzUB0jRrjebhZbDDlojMzX+sdKUZcAb97IJ2547Kstj0BZrU8mY425cJw/6VNWXVjyzsn0oqiPsexpQx+xkLjddaxZ7CbUYljkRnGm3pR4Xn1KGAQj7KfPc060dNVcNL219f9Z1IbX+kn3T8xVpxgcvSqXo/+hrvNq2xDuDvAB9xzDg/zGlqFxkhU+0WQUtIKWhC0TFBJIxnalopxsIByoxRRmkIRQ2rmuqrLfbbdbA6xqWRJcduKUNJlspUhtRQrB2wSMZFdKzVa1awl+96WSonCbkFDHeG1mp1/khGadX3fTw4dV2xLUYED6QgkuMjxWn6yPPceNYzX2YmsrfcozqHId6jmOpxBylTiPeQc+KSoelXLgStBQoAgjBBGQRVZ1zbktaXU9DZShdsWiYyhCcY6s5IHdlPEPWjbVmIPB/YlwQeVUrpMtf0q3Y2kvLYc+kAG3Uc0KLa+E+hANXCJJbmRWZDRy26gLSe8EZFQOtEcZsZyRi7McvHiH76z4rnAVB4eRxpK+O3iCpuYgM3GIrqJTXcsdo8CNxU5mqbfkr0ve2NQpBEcgR7gANi2fqueaT29xq4pIUApJBB3BHaKlYtrGf7MqQEhQI5ilpCKiN2SCXA6yd+yud9K9rek6XdmxCUyra6mW0oc/dO/wAs1dAop5EitM2MiZDejup4kOoUhQ8CMVOye9YY1Cdc9xzywXlu+2tma2AlShwuI+4scxUjXO9JSXbBe1W6QopZecXGUD9l5BIB/WAroec8qw7obZHU4wsjJTvsOq9PTuLhSZC4qj3hxBwPikV0vsrlOrFqj2ZUxIyqG81JB7uFYJPwzXU2nEvMtuNnKVpCh6ii9O8wOe8xDElMRTSFOJcUhJWjPCojcZ54rOg0YzVxi5DeishRT4EFFFFbJYYPOJaaW4s4ShJUT5VyjSRU/alT1kqXPfdlKz2cajj5AVfdeTlWzR93kpOFiMtCfNQ4R8zVStUUQbdFigYDLSUAeQFZXk54ikbviIcOQ6ooorENwKKKKQhRRRS0hgoopCd8UwhaKTIoz3UhC0UUxvN0btFvdlLSXCPdQ2n6zizslI8zUoxy8DDG7uvXaajT0FZQ48njlPD+wZ/+5XIVbIMKPbobUWK2GmWUhKEjsqM0rZnbVBU9LKV3CUrrZLg58R5JHgOQq1QYBWOtdSSByTWjXXhYRlaq/nHo1xIJcwtY93sHfUmlISnhCcAbUoGOVLRKjgznLdyVvXKSuDb0gZzcouf/AFBVjGwFapEVmUEB5AWELDiQexQ5Gt3ZinaGfKQVVbVhfSJfjxZIhxRw9316tJOBmuf6Wn+29KepyDlCGGWUkcjwHB+ZNJIeKyng6DSnlSJ7aFHhSTnGKdIiVqC2Ln0jSXVjLdqhIaT3Bx08R/wgfGrsBgVUejtv2mBPvCh71ynOvIV2lsHgR6YTVuFaNccJA9rzLAHlVNbR7D0hXJkZCJ0JmSPFSCpB+XDVxJqp6lT7NrDT0wbB5MiIo9+UhY+aKa5fUVL5JwUtIKRa0pGSQB3ms9BBlmisaypxBUZqO9sads0q6SP6qO2V4HNR7EjzOBUkapHScF3CHFsje4k9a+9jmG2kFXwKuEUu3gkll4Lfb5iZ8GPLQMJfbS4B3AjNQuojxaj0s3jOZrivLDK6daQUV6XtCjzMNr/IKZ3j8rrfTDWfqmS6R5Ngf71TrX3WRmuy5pGKxfYRJZcZcAKHElKge0EVmKU71oNATKXoNxaLCIDpJetr7kJeeeEKIT/hxWWsAD9C5z/zrGx8TWu3Zt2u77BOeCY0zPb7s44F/NI+NbdWe89YkfeurHy4j+6gMYngNXPJYLvbWbjBcZdbC0LQUqSftAjcVVtEzXIwk6dmOFcm2HDS1c3Y5+ovx7j4irzsrFUbXcRyzS4eqYaCTCPDKSkfXjqPv7dpTsoeRoi6GVkpqnn6stVFa2H0SGkOtqC0LSFJI7Qdwa2UGXCGkPdSmimbGOH66tSmdU3aKklKnurmMqH2VEYyP1k1ZtPXMXe0sTMYWtOFp+6sbKHxzWPShEDN9ts3l1zDjBPeQQofvqB0hJMO6zbcdkPgSmh2Z5LA9cGs3UrlnT6Z/Jp4y/RZrxF9ttMyNjPWsLR8UmrZoOf9I6Os0kqypURsKPiBg/MVXRvzxT/otIb0y5Czn2ObIYA7hxkj5GpaZ9oyfLwzWmXDGTRRRRLObYoopM4OKKdCFopRRWyW5KZ0rO50/EggZM2ewyd8e6FcR+SaYjFZ9JDnX33TMEHYPPSVDwQjA+aqx7KwvJvM0jpvGRxSJRRRWYaQUUUUhBS0lFIQtBooNIQlFFHZSEKdqhraz/OLUipahxQLSottDmHZHar9UbeZrZqK4uwoAajDimS1iPHTj7au30G/pVu0tp5myWuNFSCQ0nGTzUrtUfEnJozT1+wPV3fHEfwIWMOODfsB7KsLDYQ0NqjxtUkCEt5z2VraWKWWc5qJuTI5YAWoDlk0lB5k0VXJ8li4RrkPoisOPunDbSStR7gBk1jDltT4rMphXE08gOIOOYIyKZ6mUUacuihzER0j9k1jpjP83rXnn7K1/kFMiXrI9myW4UN+U6cNsoU4o+AGTXOujyOqNe4cl0YduVscmLzzyp/i/BQqz9IUhSNOOQmjh64uIhN455cOCfROaxmQm7VrDTyEABBgSIqe73eBQHwFWxj9Wx4ywsfss4qF1pclWnStzmIyVtsKCAO1RHCPmRUzvVZ1sn6QNosoJ/2hPbDgH923+UV/lA9ahFZZEsOkrb9EaatcAjBYjNoV+lwjPzzUwBisUAdlZVpLoDby8iVV9fIS3Ftc07eyXFhee4KVwH5Lq0VV+ktJ/mXcXBzZCHh4cK0n91RnyiVbxJEv2VU+kuaIWnmlFRSFzoyTg426xJP4VaWlBbaVg7KSD8q570xBU2DCgNkgp66arHYGmyQfiRWcll4DIcy5OiJORmsqbQXevhMOjcLbSoHzANOM0hhFcjVOtkc31zUWpVe8x7M7b4fcUIB41jzVn0FSmsLi/EtoiQlf7QuLgiRvBSuavJKcmpFduZsej3oEdOGo0NbafHCDufE7miKY9shOWOBlo7bSdn/8m1/kFNmf6V0ksp5iDbFKPgXHAPwQac6PSU6Ts4UTkQ2f8grVoxIuF5v19x7r0gQ2iORQyMEj9YqqNKzMex4TLfnesqwFZcVHYBCmaoQYOuNOz84RIQ/BX4kgLT80ml1E4F37S8bGeOcp39hpZ/eK2dJaeqs0W5pzxWyaxKJH3QrhV/hUabEC6dIkAN5LVrhOPuEcuN0hKR8EqNCyj/MQTB/TJduytMuK3MjuMOpSpC0lJSRsQRW4fV9KTHZRLQNkomi1uWeVN0rJUeKAesiKP9pGUfd/ZOU+gq1jcVXtfQHYRiaohoKn7WvLyU83Y6tlp9PrelTsZ9uVHbfZWFtupC0KHIg7g0BdHawtS3LKNtQNguUiTd77CkKKhElJ6onsQptKgPQ5qeqr2RRTrbUTfYW4q/8AAofuqnsklnJGdLDANtt0r+5mJB8lJKf31z9yQbfcrfcNkhp4NrP5i/dPzxXTelJrrNHTFhOS0pt39laTXLrkwZUGQ0k7qQcefZQOq/NM6LxD3UuJ0VO/8ac9Hiwzc9RQ9tpLUgD9NsZ+aTUVY5guNphyxzdZSo+eN/nTvSDyo+up8bHuSre27nxQtSfwVVeneJNA3koZpkdBFIe6gbjO1JjJ2ow5IUAUUdnjRUkIzpBS0VrkznOrnOv6QYLWMiPbFr8itwAfga2U1uqvaOkS7ODf2eHHZHhkqUfxFOq53XyzazrtFHFUQooooLIYFFFFIQUUUUsiCiiikIKKKb3GYi3QZExzdLLaln0FOll4GZhpeGnUGrpU1wZi2hPs7We19W6z6DA9a6IBgVReiBtxvTsn2jeSua6p496jgn8celXrIrXrioxwc/qpuVjz6Cs+tUUcBVtWBpKsUsdAzjkyopBS02REZqg/8Wrr/wCUd/yGjTX/ALP2z/yrX+QUupRxacug74jv+Q1jpZWdN2s/+6Nf5RTof0RlzaN311ZYCfeagNuT3h2A/Ub+ZPwp3rMdTetMSuwTVsE/ptKH4gUmjR9IXm/3g7hUkQmT+Y0Nz6rUr4Vs6SE9Vp9u4b5t8tiVnwDgB+RNHRj/ACylz+6RMc8VX4Lf0n0hrd+szaoXB5POqyfXhSPjU8XEhsrJwkbknuqI6O2zItku8Of1l1luSRn+7BCG/wDCkfGqaI5ZKx4iWvxpc1qkrdQw4phtLjoSShJOAo9gz2VUfoTVd83u16Ra2TzjW0e9juLit/gKNBkslxCgds71D6ximbpW7xwMlcN5IHjwHFatP6QtunXnJMVUx19xPCtyRIU4VDPicVNSGw+w40rktJSfIilJcDrhlf01LE7T1tk8WetitK/wCq9Pi/Tl/wBSKzxNwbUYaPBxwKWr1wE0/wBCuBjSMNLqgkREuMLJ5Dq1KSf8tONCRTIsMm4vJw7d3nJRyNwhXuoH7IFBUxzNhUpY5Rv0m97Rpi1O5yVxGj/hFSpOBVd6PnCvSVvQr6zCVMEd3Asp/dWOr7pKxHsNrVi6XMltBH9g19t0+QzjxqrGZYHDT6P5zaok30+9Bt/FCgnsWv8AtXB/lB8DVj1AlRsNxShJUr2Z3AA3J4TW2zWqPZbZGt0RHAxHQEJHbt2nxPM09IzsQDWhCG2OAWUvtk5rF1VHa0na4FpkNSLtKjtR4zKDkoc4QCpQ7AncnPdV407aGrDZYltaUVJjthJWea1c1KPiTk1vj2i3xHzIYhRmnlc3ENgKPrTpWQkkDJA5d9RhXs5JWWb+EM7tB+kYhjpmyYZJz1kdQSsepBquq0Vcmz1kXWV7bUOXWKQ4k+hFea9V6y1Jdb7MXPuUxtxt9aAylwoS1hRGAB3Uxj6r1BFIUxe7i2Ryw+r+NTc8BUdHJrKZ7GfhNToC4U0CQ2631bvENnARg5HjTSwaag6dbdREDq1PKCnHXl8a1YAABPcAABXlqN0p61h46vUMtQHY5hX4iugI1z0u2O3tTplpRNiOICw51IXgHkTwGmym8kJ6aUOMnewKOE1wCJ/KUubeBM0/GcxsS06U/Ig1Owv5SlkcKRMs89jvKClY/EVLcVvTWL0defaS+0ttaApC0lKknkR3VTdJBVlfm6XeXn2BXWRSTuuMrdP7Jyn0qU0t0gae1iFC0TkuvJTxKYWOFxI7yDVT6Qbo7Z9eWe4sDLUSEtczA3LCnUJOfIni9DVV8VKORVJqW1l+qsWj/wBvb+M7GNF/BdWVCw4ApOCk7gjtFVuzHj1tqJYH1W4ref1VH99Z/RevY71pF9r0rdWcbqiuY8wkkfhXHo7nWR2l8wtIPyFdwvTPtFpmNH7bDifik1wezq47VEV/3SfwoPVLhM3PCy/JFq0M6DZlRu2K+40R4cXEPkoU11JeJ2n9U2ybb5MKM65GeZLkwHq8ZSrG3btWnQ61oul6jn6hU08nwJSQf8tRHTY1xWu2uY5PKSfhmoaZL5ln2X6yK2yTLGnpN1CAOK/aVJB7Ar+NH/CdfyTnUWlwP0FbfOvP3D4CjHZgYrolRD9HJNxz0d9X0m30f/qXTH/pq/jRXAeHwopfBD9C3Q/R7oooopA6OYcXW6x1K5uMPst/Bofxp7UbbXRIvOo3gMZubiD+qlKf3VJVzGslm1nZ6dYrj/oKKXakoQvCiig1Jc8CCgEHkQabwoL+qZ6oERamoTCh7XJT9r/u0Hv7z2U71bpmLpWCbxanlR0tKT1sZbhUh1JIGADyV3YrQr8fOVe9gU9dXGxVmFFAOd++igHxwGJhUNqNJmrt1pTzmyUhY/7pHvL/AAA9amfh61GW1Ht2sn3SMpt0RLac9i3Dk/4Uj41ZRHMsldksRbJvR0pi3fziVIcQ0yzcFLUpRwEhSEHf41cAcjPOuZ3MhmHrWLy42GpI9UcP4oro8U5jMn8xP4VqowLViWTbRRRTlYtGaSikIZX1PWWS4I+9GcH+E1D2i5t2vo+i3Fe6Y9uQ5jvwgYHxqfnI6yFIQftNqHxFUSI59J6X0nY0JB9vLYeT/wBy17y/QlIHrVlay8C9F30VbV2jTECM6nD5b617PMuLPEon1NPb9bUXiyzre4NpLC2vIkbH44p06+zFZ6x5xDTaRupZ4QPWqLqPpu0jYAtpEs3GQnbqoo4hnxVyFaSxjAGoyk8pDR7UDsjQDKUnFyk8Nr4O1Mgnq1fDc+VXyCzFsdrYjFxDUeK0lsKWQkBKRjOT5V5uk9Idw1Dq1D+lrEiPPkOEspW51n5QjBcCNkhXDnepTVPRv0hy7LKvWob2y6GWi6uOt84CQNwMDhzVdcduQqyrpSeDpuo+mzSFhKm0zjcHh9iIOMequVcy1B/KKvc7jbssBiAg8nHT1i8fgK5JgBOwoBAFO5sKr0lceWWK4dIWrrksrf1BPJJzhDhQB5AV6h6Pb9G1BpO3SmZ3tq0sobecV9brAn3godhzXmTS3RvqXV6kmBb1tx84MmQChseWefpXo3o00A10f2dyGJSpT8lYdfXjCeLGMJHYKeGe2Uav48Yj2MpGm76hc6yRGm02yfKW8Zhc95ltZy4jh7yc4PjV5jx24rLbDSAhCEhKUjkAOVbMbilIyKkopAUpNnN7TfY2l4d5iSgoyI1yfDMZvdx7rDxoCR254vLnU/o/T0qM7Ivt5wq7zgApI3TFa5paSfDtPaanlWmCqaJyojBlJGA9wDjA86ecIFRjWk8jysysITONqBS4FFWEANBO2KxU6hCkpUpIKjgAnGfKsgM70hjmmv8AoRtesZrlziSFW24ObuKSjibdPeU9/iK5ReugXWNr41RWY1yaTyLDmFEfomvURrBxxLaeJRwKi0gmvU2RWEeLbhpu92kqRcLTOj42JWyQPjyq+u9PF0i2eJAtVvYt77ICVrJ4m3ABj6h5ZO9egpU1LpKEoSR+cM1BXCxWeeCZdrgOZPNTKd/XFQxjoLTdmN6PKU2a9cZr818I619xTi+AYHETk4HYK07Hxr03I6NdIOZWuyREg8ynKcfOtY6LNHH/AKlY/aV/GmwwpTRzz+ToIn885gcZWqT7GVMrB91AyOIEeOR8DXV7jEYuXSDNiSEBxo2VDa0q5FK3VbfKnunLJZ9MJWi2W2PGC/rFtPvK8zTOI6mT0kXdYOQm2RU/Fbppp4UACxP5Nxs0NJdRb3rPLWVSrS6YqlH7aOba/VOPUGsNIn2i9ammc0rnhlPk22kfiTSX6FPtV4bv1ohKmKcZMeVGQoArSN0LGe0HbyNPdH2iRZbK2zM4TLeWuRI4TkdYtXEQPLOPSgBcYJlwBxpaTyUkivP1qTwQkt7/AJNa2/goivQR3FcEa/JyZ7WdkTXx/wDMNC6r8DY8K/5kl/gkNIEjUlxT2GMyfgVCmvTK3xabjK22kj5pNOdI5/nPO/8AKN/5jWrpiT/xVbV3SUfgaq0/9aIfrOpHFCcct6OLNCgD3ik2xjNdQcU+xaKBvRTjHuaiitE+SIcGRJUcBlpTh9ATQ7IwWZI5bpwhwXR4Y/K3OUvI7fyhH7qmBUFolKk6ZhOLOVvhT6j4rUVfvqcNcve82M7WtYikLtSUmaWh2yeQps1HlaguBtVvWptCN5coDIZT90fnn5VisS7rOFotZ/pKhxPPYyIzf3j4nsFdAsVmiaftzcOKnhQjKlLV9Zau1Sj2mtfQaHe98+jL1+t+NbIdmdvgwbBbEx2EojRmEHJUeQHNRPxOaoF3uZ1hcGpBSRa4qyYyVDHXr/vCO7u+NOdQ35WrJCocVRFnaVhx0be1KH2R+YPnWCUpQkJSAlI2AHIVfr9al/LgU+P0bz8tnYDI2pRypKUcqwnybWAPKmWhUB+3zLksZM6Y64k/mJPCn0wmkv01Nuss6UTjqmFqHng4+dSmnIf0dYLdDIwpqOhKvPGT8yaL06wmwTVSxHBA6nWWZt5RjAlWRZHiW1/wVXS4f/JGf/DT+Fcx6R8xmY8pJxxNSIyj4KRkfNFdNhEGGwRy6tP4UeujKuXRuooopygUUGgUU4xg4OJCh3ivNn/Chc9OzOqt8dkvxGPYmXXfeDSeMlRA7ycfCvS2K8zXTos1RdZcq6WqEmbGflPgBtYCkFLhGCD5VfQuS6px5Uit37WF+1Msru11lSEk56srwgeSRtUOkADblVzT0Pa3VsqzFofecdQB+NS0LoI1G8oGVNgxU9wUXD8gKJ59hUJQS+pz+3TnrbPjzY6il2O4lxJBxuDmuhX/AKaNT6wgPWVFvipZlIU2ttlpTi1A93dVts3QXYoK0uXKVIuK8bpJ6tGfIb1fLXYbXZWA3b4EeMkDbgQAfjzqUeCFihJ5aOCaf6HtS3kJcksptzGfrSPrEeCR++utaS6KdM6ZLb78X6TlA562TghJ8E8hVvbWlxIUggg8sVrXISHupI4FKGUk8lU+CMnu4JqPLYcHAAEY2CaeJx2cqqseYtK+pfSEudhHJflU5bpJX+SUckbipKQDdRt5RIUopBzpc1MFFI2rHJNKFd9LimGETS4pORozTCGk21xrg7FdkNBa4jvXMnOOFeCM/AmnnZSE0A04g37ah58guOKSD7qTgDvqXVuDVbndZ1TwQnLmDjzqMgnTRzIZtP8AuyZajlG4QPAf61ieNwQ2lnJUeNWfAZpZLPBGjxE7FwpTt3cz/wDnjWYAVcsD+zb28Mn/AEqBpcGMwB19qMPqn8osd4HZSNPqbhvSeZKyUgnsyAKAFNtSpS88Ss8ORyA2FJIaLVp6vtSlP7qQkPHHg0EFWSFKCduyoKxKz0iX5OP+gQz/AInKmZTZfiqQDhRGR58xULY1pTruY44QlU22sKbH3urWsL+HEn41XZ+JXNfUuXZS0lHbQAKkB5VwZ5PDdrsnABE9/b9Y13muFTwE6gvaR2XB354NUahfQ2PEPFrHWjxxaluSvuxmR8SqtPTEcaUb8ZKPwNONDo47venu4stD0ST/AL1Memdzh03GR96SPkk1Tp1/OiaGrfEmcWUo0AmhXOkz4V1ODjZdmYViisKKWCOD3XVd6RJv0foi9SM4IirSPEqHCPxqxVSel1wHSjcInHts2OxjvHGCfkDQtjxFslpo5tiiHtMf2S0wo+MdWwhGPJIp3RyFFcpNtybOzXQU2uMl2PGAjoDkl1aWWUnkVqOBnw7fSnOM03XGVNvdpipSlWVuu8KjgKKWlYB8MkVbpavktUWVaieytyLVoiJAtkB2O31ntiXSmUt9HC4653+I5Y8KhtTahXqCS5a7a6U29lXBLkIO7qh/ZpPd3n0qT1DEat+i3HpTGJMKOVN8bhWpteNvf5nfFVyBDRBhMx0fVQkeZPaT65rd193w17ImJoKFfN2TNrbSGW0ttpCEJGAkcgKypaK5yT5OgSxwgxSUtJw71HI5Baw/LW+NAByqdMYjgd4KwVfIGrqABVMuX9I1dpyJjIbcelK/VRgfNVXMb1oUrEEZ+rfKRQ+mGaGrHHiJQVOuu9bkfYSge8ry94Cuq25RNui9v5JH4CuXX9lq8TdRyHeH2eBbzDQVHbrVDjV6/VFdKsD3X2K3unmuM2r4pFFx6ANQuEP6KKKcGFFLSCjNOMLyqJ0EEtwLkyAPydzlJ+K8/vqVzz3qF0UQ1cNSsDmm48eP0mkGidN+RXYvqSU6QXnVDi9xHz8aZP8AWLaywsBXMHsNbXMAq4uwnOaYnjjflY/5Vk7qQDnHiKKYZXFKOEbElM1hSTlChsoA7pNYJkLiKDck8SDsHcfj/GsXD1mJkQ8Sh9ZP3x3edOkLblx+Ie8lQ3B/CmLBo4DBcLzYyyo++kfZ/OFOXmUTGu/O6SOY8RTZSXIBOAXYx5jmUf6UIzAcCdzGc5H7h/hSEJ/W/wBFmDhc+wsfa8R41JWkOtvoQ6oKUCQFDmR41ofYRJb4VjxB7Qe+pS1w1NJC1kkgYGeZ8adIpusSi8kkDmlopKsMzIdtZ1jjNZUhCHNJv20pNN3p0WOfy0llr9NYH40465N9AGa0tS48gZZfadH5igfwrY4+2y0p1xaUNoBUpajgAd5NITRmRtUZPh+8XEDOdyKkkrS4gKQoKSoZBHIijhz2VHGR4TcHlFZVH4n0vEkcAIA8+2tTLaxNkOKHuq4QnyA/1qyPQW3tyMHvFNV2gk+458RTYDYamPshpza3mkISMhSxxeVLMbLsR1COZSQKlfol4fbSaBaXCfeWkZ7qW0mtRD9kYwSpps8iUjNQmsYbtugxtTMoIds7wdUEjdTCvddHlwnPpV3ZtjTO6vePjS3G3tXG3yYTqctyGVNKHgoEH8aZxWCmzU54Q1acQ60hxs8SFgKSR2g8jWWN81Xuj6YuZo+2qdUVOsoMdaj2qbUUf7tWGsyawyQHlXDryAjVV+SB/wBM4vihNdxriGocNawv+RjD6FH/ANNND3/gafiv6r/0O9ADibur+NnJqkg94SlIqD6bXCLTbmgfrPlR9E/61ZdBtcGmozvbIW4+f1lk/hiqZ03v/lbVHz9lxZHqBVekWb0Ha2X0kzlvbSUuKTFdQjkgopRRT5Ee6q530lyUytS6YtIJJQ47OWOzCU4Tn1NdCWpLaSpaglI5knGK4/c58i+dItynQIjkxmNHRDjrTs33qVxHbGTjas7U5+N4CfHQzapPpE/jasVOob3WtKR4nFafoe4PNKcl3BDRAymPEGMnuKyPwFaozFsiOIEzTL0glWC+t/r/AFI7vSsWOkT5nLBvy1P/AJWTJ28W9k4cmx0/risbPfbWNWwXnJ8dLLMZ4lxSsJClFIAz8asbUi3RwA1aIiR3BA/hTTSoVctV3JE6NELbENCEBDQCVBThIJHfgYo3R6epWJqWWB6vUTdbUo4Q96QJ8aZpNxuNJZdEh9hrLawoHLie7wqIByKca901Z2m7WGYiIqnp7aVqjDgPCEqO2PIUynWyXZYvtzEo3G3JP5XrAA80O/P2gPjVnkqZWv6+irx10a44fs25FAINava462+sDzfDjOeIbCtgwQCDzrBlCUezbUk+hc0cQ7jSUGoEiJhoLvSAFndLNrPCO4qcH8KtEqS3BjOynVANsoLivAAb1W7cf+PT+f8A9sT/APVNTN8gLukAw0qAQ6tAdJ7W+IFQ9Rt61p18RRm6l/fBTY0Vy5w27e4lQJbcuk/xccyW2z4jY48BXSdFO9dpGzud8Rrt/NFUyKuVIm3G1aVhJnSFOFUybIVwsMqIwEZHMgfZHLFWro7C0aMtbTn9Y02WlY7ClRT+6i1W0ssCvnGXCLJRSiiogwlFFFIQo5GoXS6A1qnUjZP9YqM9jzbKfxTU1moW2nqdfTUbYkW5lzHeUuLH7xRFD+xCf4smZsBSlFbYznmKhXIS2XeNlXBk+8hQ901bDWpyM06PeQDRzRGvUuKwyspjBD/Wtnhz9dPYazZjJZccWk46zcp7M1Om2R1ckEeRoFsYHYT6020ueqiROMgg8qyREcd2SgqT255VMohso5IAraEJHIU+CqWq/SGUa2pRhbhye7sp8lONhS8IxSgYp0DSk5PLMcVEu6khs6lY0+jiclusKkr4cYZQMAFXmTgVMGq3qDRNvvUwXFtb1vuiQAmfFVwugAY4T2FPgacZY9k9IlMRGVPyHm2WkDKlrUAAPE1SpnSQ5PdMfS1uVcjnhVMdPVxkfrc1eg9awu3Rci62ySzOvVzuUlTZDCpTv5NpfMHgTgHfv7KaaduSZ8HqlsiNLiK6iTGxjqXE7EY7jzHeKjJ7QvTUwm+TS9bb5eDxXnUEspJz7PBHUNjwyPePxplc+jqxXKKppxhwPZ4kyC4pSwrs3UTkeFWcnfNHEap3Nmoq4x6Rz602K3RbgLPdIhgzykliTEdU0iWkdowdlDtTU9K0guREdiC/3sMOoUhTZklaSCCMHPZvUxOtUO59QZTKXCw6l5s5wULHIg06O9PuZL44vtGXRlPdRZ1WCYtap9pwysrVkuNn6iwe4jbwIxV0HKucW7MXpJt6myR7Zbn23R38C0FJP7Rro45VbF5Ri6mGybSCiiipA4GkpaKQgpCe2lpD40zEUTo9923XRnklm7zG0juHWk/vq0VWOj0FdnmSTylXKW8D3guqAPyqz1l2fkw5dBXBddPlm/6nWPrBaUjzLSQPxrvVef8AUiDP1xPiEEiTd22yO9CUgn5CqLV9TT8Zxa3/AIL5Z4aYNrhxk4SGmUIx5JFck6Z5fW6ijMAgdTHHzJNdmGPTvrgvSi912tJo2UGwhGe7CRmoeOW67IR5CeKWVQUpGaBv2UvbXSHKZZrwQeWaKyOe/HpRSySyevn7bIuSBI1JKS1HCgEwmVlLYJOAFq5rPhyqBYlGDcXrNJS026yohotjCHEc9u4jO4q7Xq1MXm1SYTxKEupOFDmhQ3CvQ1zJoCVZRLuUxDclbq30SCcEK4vdIHdgDburN8hjYkani/tJ/ovMOymfD69DwSQcEVCOSFNXV+1vILbqEcba/suJ7x5HsphbNS3SRDS3DgPBZGHFuHgaJ5ZB5kbZpJEOdIy9dLsllA5pYwgAd3Ed6zZwi0lFcmlBThJucuDVNnyLSWpsmSgpOEPsFXMcgpHj2kVIaSvS13+7O2+2yZxU2w2kpwhIxxHcnzqIamadhO4joMt8cy02p5XqeVSWmr3cbfJuUiNp+U6Jjram1PLS0EpSgJ5Hfnk8q0PH6WzdnaBeQ1dKrcc8jnWYvU+bZWprkaGhUlakJj5WtOGzuSdu2pa06a0/JwmQZE13mRJdJBPeE7CoDUE693WXDkSHLRaxF4+EOOlZPEMHPLlWUezXSQlDy9RuhKt0+yNJQMHlgnJNaUtFc7NyRkf9jRGrDfI5vOm4GmJnXC1wn7XLVwK40bx1nl+qfkajpcH6HQZkAOGAk5fik8SmR99J+73ioe/WW5LlqYCL5eGyBxrW9hBPPG5GaZqgKt8xmJcIFzt7sgENlx1RS5gbgEHGcdlK3w7seG0So8zGKyssuDbiHW0uNqC0KGUqHIisqqlsbetV1iRosh1bD5UFMuHiCUgZKgTy3x8atdcrrtI9NZsZ1Oj1UdRWrIkXFPBrxAP9rbFAePC4CfxqS1TOkxbe1FgHE+4vohRlfcWvmr9VPEfSoi4K9l1bYJOcB3r4qj+kjiHzTUuy0J/SNYo6lEohxZEvh7lHDYP+I0Vo478ZBNc9rci8aa09C0tZY9rhIw2yn3ln6zij9ZSj2qJ3qv6Hy3Anxid49ylN48OsKh8jW3VeqLg3cW9PafSyq6ON9e888CW4jXIKIHNRPIeBqM0CiXDuF/t9wme2SUyW5KnuAI4+sbG+By+r8q09RjbhGNUnzJlypKWkoEuCiiikIXsqCV+R6QLc52P299r9laFVOk7VX72SzqfTMjkDIdYUe8LaO3xSKtpf2RGXTLkNxvS4FIOVGdq0gIUUmwoBFLkU4hOdLikpc044UUZophgoxSGlpCDANU3Vmk5T0v6esSm0XJCeF5lZwiY2Psq7ldyquROKwIzSxknCbhLKOcWvUUS4uKjOJchzkf1kSQOBxHkO0eIqU7TU7fNLWjUbQRcoTTxRngcxhaPJQ3FVp7o8ukJP+xtTS0IH1WZqA+keGdlfOq3Wadeti/y4HINY5AGcjA3yeVMjpnXIVgXGxqH3iw4PlmtrPR1crkf+MV9ckM9sSGjqW1eBP1iKjsLZaytLhmrRo+ntWy72yAqBBjmCw72OuFQUsg9oGAM9+a6Hmm0C3xrbFaiRGEMMNJ4UNoGAkCnJ2PZVqWFgybbPkluDNKKxzQNhTlRlRQOVFIQmaiNW3gWLTlwuGR1jLKurGPrLIwgeZUQKllHAzVI1C/8Azo1XDsbJC4VqWmbPI7XP7Jr4+8fIVGckk2ThHLH+k7UbJpy325RJWwwlLhPas7qPxJqWoG1FZUnl5DAPKuGQGzcOlK7OKyUw3nnPJSsIHyBrudci0pBKLrqS4uEKVKubqB4JQSPxJqi94gaHjn92WRJx2V5v1ZK9u1TdJGfrSF/I4/dXoqY8I0R59RwGm1LPoM/urzG46X33HVc1qKj5k1Z4iH2ciXlZYgkYppSNqUViedb5zhic0VljNFRwOet7zeLzcbRMkwIwgRG2Vq6+SPyjgwfqo7PM1TWhZbIGWVJduVwS2kJaQC8sbdieSRVhkpvWpUPLvktVstaUKUqDBJU66nH1VL/cmt9rs9z9iWxYLVG03AWk/l3kccpwY54+yfMmmv0XyNKZKjySri/jRAPyby8z10t2Jp6HnZTxC3yPLkPnTWK1bXzxxLbctQPchIk7NenFgfAVY4WkbXFe9pfbcmywf6+UrrFZ8M7D0qYSAkYAwO6tWjQ01L6xMXU+UusfMiuMwdRvpCAq22hkfZYb6xfxOB8qzGk+v3uF3uUsnmOt6tPwTVh7a2xmEyVkdc22B2qUKLbUEAbpzZXmtGWFlXGLa24sdrpK/wAamWm0soShCQlKRgJAwAKm02VhQyHyryNNJFseaV+THWJ8OdVK+L4JzosxljI576w1pbjetHPuNAqlQwJTJHMLb3x6jI9a2uNqbVhaSk9xqRtCwvrGVEYUM4PwNRvXClEs0ssT2s5Zp51Fwuj05IHChhtCCN8FXvH5YqxlW9Q+nbcmzO3a1KSQuJOcTk/aQoBSD+yQPSpmuB8pOU9RLceleNhGFEVEhNYIcTZzPYRxP29xEtH6hyr/AA5qY0tKbl9JCnm1JWh6xpcbX4F3O3xFDqEutrbWApCgUkHkQaqOjpi9MdItqtUs4bCHobDivtsue+2PRSSn4VZ42a3bWR8hVmttF8sDTjtyv9xfQpD0m4uNDiG5bawhPpsT60kA+ydIbyQcCfbkq81NLI/BYq43GKXUhxtPvJzxAdtUq/gwtSadugVhCZC4bnk6nA/xJFa18eDErnnguhpKKKAJhRRRSEFQGsCWGbXMA/5Nco6yfzSrgP8AmqfqA16lStI3JaPrNNh4eaFBX7qlB4aGZckjakrXFdD0dt1JyHEhQ9RmtmK1V0BCZoyaQmkqWUSMwdqXirX5UHiPM0zYzRszmlFagdqy4vCkNgzozSZ76CdqQwHlWJ50udqQmnHQDalBNJmgGkO0ZCg7Uo5UiuVMRDNJ20g50GnHwBoxmjFKOVIdi5Ao4hWPfVb1triBoyAHnwX5b3uxoiD77yv3DvPZUG8csUYuTwjZq/VH0FEajw2vaLtNV1UOON+JXatXclPMmtGmdPI09bepU77RLeWX5ck/WfdVupXl2AdgqA6OIzt2iHV12X7RdLhxgHOUx2gogNt9w2376uxOaBut3cIIjXt4YlFFFDloHYGuW6UUXLW49/fy5DvnxOqNdJuT4jW6U+dg2ytZ9Ek1zjSTZa01bQr6xYSs+Z3/AH0NqvwNHxy+zZo1zONv0ldHkkZLBbHmr3f3154SPGuxdM1zDFkiwAcKkvcSgO1Kf9SK49sTtWj4uG2vP7B/L2fZRFBFFJSitUxQooopCPYDaurUlSdiDmrFHeS+wlwH6wquVK2d/KVNK+zumtXUxWMowNHNp4Zrm2zq0KdaJPaUnuphMaXDQjiTxuObNtIOVK9P31KXW7tW9SGAOskug9W2D3dpPYKgGJtyS6t8MMJkrGFPOniwPupSOQqFcrGsIsurqjLkWVaJSlJ9vc4UKGQy0cAeZ5msFW6E2nJYaCEjckchQ+LjLUFSrkQlO4S02Eim5Buz3ESfYmzgD++V3/o/jRUE8fYBnhS+pq62AD/RWJKsdrHEB8c1mmVcEnLJuSO7ieGPnUklISnAAA7MUpSDTuEX6F8kv2YtSpckZlpwpOwPFnPjTqC71MlCjyzg+Rpo881GZU66oJSnnmmwuazuIEsjsPCP40nBbdqHjPElJjLVLH0frZt5I4WrpD37i60fx4VfKsc05148JelYd+S042q2SkPLC04UGz7jmfDhVn0qGt0TU2pwX7NGjQoGSG5U4KKnvzkoHIeJrivJ6Gc7cxR6H4nWwVH2Y/qD1TptN8jsOx3PZ7jDcD8V8D6qxuAe8U7uqdQaSQl+/RIz8DiCVzYROGc9q0HcDPaKkELS4kKSQpJGQQcgisidVmnll8GxCyF8fqyyaN1nH1GwYslsw7swAJMNZGR+cn7yT31u1xYvpjTc1MdGJbaA+wRt+UQeJPzGPWqPcrM1PW3JbccizWDlmUycLbP7x4VKWrpHk2coh6uZDaD7qLmyPyK/0xzQflWzp9ZG2O2T5MPVaCdT3Q6LRYbo3e7PDuLR92Q0lZHccbj0ORT/ABVQ0I61Hk3u0svJcYjSzIjFCspLDo404I7M8Qq39lVTWGUCUUUVEcWmV4jCbapkZQyHWHEY78pIp5QRmknhiG2iJv0hpC0SSd1xWwrzAwfwqc5iuT6V1XeNMMyre/Z1TbXCmPsIdjLy82kLJ95B5jB7Kv2n9YWTUzQNtntOLGymVe64g9oUk7itSE00C2VtPJM8NYkYrMDxNYq51PBWmYjelII50DnS4zSwSMaKyxRinwIOIUcQrHtpcCmFgCoigb0lApJiFrIAEVjWYOBTsixQMUEZoozSGMcGgA0uaQrShJUpQAG5JPKnHF4TWKlBIJUQANySeVVK9dJVqgvmFbUO3m4cgxD94JP56/qpquyWb9qc8WoJYixCdrdCUQkjucXzV5DAqmy6EO2XV0SmSWrek9qBHlNaeY+kpMdOXXx/yeP+kr7R8BXK5okru10k3SWqdObeW2qQvbCQM4SPsjwFX7U0aPb9IXBlhltllDBAQhOAOXZVF1QrqrpqIYwQ8r/6aaz9Re5x4NnQUQhL/wCHWejtj2fRNmRjhzGSog953/fVjpjY2eos8Jr7kdtP+EU+qBnyeZNhQaKKYYgNeSvYdH3h4HB9lWn1UOEfjVctjHsttiscuraQn4CpPpUdA0i4xjJkyGGMd+XE/uBpotaUBSlnCUgk+QobU9pGp4/iLkcT6XrmJmqRFQcphshB35KPvH8RVHHOnl7uDl1u82evm+8pfkM7fLFMxua39LDZWkYuts32ti0uaSkO29EAuDKisQreikMewhIcjAqZYaccOw6w4AHbWhuRd/a0vIEFoq2KcKIpZUlqLIWy4pRUk74STtWsXKMT/WcJ7OIEVoPVUNv7cnPRhbHCwSP0R7LDMh1YemKPE89jn4DuA7BWqPHckuBtoFSj8qm2FImQUkKSUrTjI3yacWyI3AaShSk9cvc/wFVrVKEOGGS0vySTIt/SplRg24+Rk5UE8lDuzTOTCMMcASAlOwAGMVb6aT46XGivAJT4c6arVST5LLdFBx4KpnsrLq18PEEKKTyOKkkW9EhYQlPCT2ipWWy0zES0EgDYAd1Ez1WGkgOGicstlITGdlyQ9JSW0I3aaPYfvHxp8OXZ3VNfRZmpJSoJweffTOXan4gKlJ4kfeHZVsdRBvDZTZpZx5SNJhovVmn2h0AtyWVtnP5wx+Nb9BzlXPSVtdcH5dpoR3h3ONngUPimtdtd6qWnfAVsa0aOzb73qSzHZDctM1lP5jycnH64XWfq446NXQTzDDLFcmYrtvkomJQqMppQdCtwUcJzn0rj+hlLVpaCVlRRwq6oq5lriIR/hAq6dLV0di6ZFsiqUmXeHkwWyOaUq3WfRIVUJFjNw47UZlPC00gIQO4AYFcz5Wa2qPs6zxEHzP0baxcbQ8hTbiErQoYKVDII8qyorETa6NzBFaZhxNL60jtw2gxHuzDjSkAnhDiPeGB2bFW1dPHKuX6kWqIxEuiAeO3ym5GR2J4uFXyJrp6FhxIUkggjII7RWrRNyjyYeuhtnlexaKKKuAgoorWmSyt9cdLiS8hIUpGdwDnB+RpCKXCJjao1DEUdi81KSPBbYB+aTVfsOmrbfrY5NkNKQ+5MkONSGVlt1CS4rGFDfsp/rmTcrVq7rLbCTKcuFtLYSXAjhU2o4OTzI4xUdY9QO2G1RIEuxXNvqGkoK20pdSo9p909+ai57Xww6qDnDOCdjStZ6e2hXNi9xhsGbgOF0DwcTzPmKk2OlmDELbWorbNsrq1cCVrR1rSldwWn+FQQ19YOE+0SlxCBnEhlTZ+Y3pvYX2dTzk3x91pbLeUQo4WDwJIwXFD7x+Qq6Gqkuyqeji11g6TbNV2G8IC4F3hSMjkh0ZHmOdSoUFciD5VynVFisv0TPnSbbH42Y7jnWBHCoEJJzkYPOp/SS5CNMWkPOul4w2StSjuVFAznxoyvUb0B2afYspl3z40VBonSUEYcJ8963ouro2cSlXyq3cihxaJXtpTUem7IB3bNbRdI55kp8xTqSGwx0OdLUDe9cWKwFtE2UoOugqQy00pbigOZ4QM48ahHeleGpQTC0/fpYIyFCNwJP7RFLfFdskoSfSLyTilBBFc6kdIOp3QtUTSjUZtIKusmzEpCR3kJFQ8DUmvtTNLkNT7Za4alFLS2o5cU4PvDi7O41CV8F7JrTTZ19SwhPEogJHMnsqv3fX2m7Krgl3WP13Yy0esWf1U5NUX+aLk0BV8vl1uys5KHHy22fDhTjapSBZLbbRiHBjseKUDJ9aHlrI+i2Oj/APTHD3SHdbmg/QOn3Uo7JNxV1SPMIGVH5VEyLPdL6AdRXp+UjmYkb8iz643V6mpzFQ1ymPqv1stkVzhCuORJx/dpGAn1UR8KHnqZyCYUQj0iRgwYtuYDEOO1HbTyS2nApxRjFFDN5ZaQmsVA2X2f6xlSGGOHtPE4nb4Vz/V6/wDa2oCMHjm8A/wpq26wuCVai0zakH31z233P0QrA+ZPwqm3VQuFykrRylXbCT4F4D91WS/Bf7CNMsSf+j0GwkJZSkbYAFZUJ90YoqRlBRRRTCKZ0k4eNhhk7O3BLhHfwJUr8cVVekC6/Q+k573Fhx1HUNnODxK2/DNWLWrntGr7JG5iOw/IPhnCR+JrlnTVd+JcC0IVyBkOD5J/fVezffGJp0y+PTuRy5IFZUnhilJxXRI5xvLywNYnblypRvS7U4siAUUDniimGZ7Eu46rDgTnIxt4VGJfYdSo55DdJ2I9KkJsd6U/1zalLR1Icax9VQ5n15VGrbS+AXYzySPtcBBHrXG2uW7JOUMFh0qpuUhQTu2g8Q7t6xvchce9JVn6qErQfLmKf6VidRbAriKi4onJGDjkKZaoZUpaX0jJaWM+R2NadtUv4ZYfI0MJljaV1rSV9ihmsZKktx3FLOEhJJPdWUZPDGbSexIHyqK1HMDTCIyTlTxOf0RzrUd/xUqciDjueDdZil5ovjcE8KTWiTIMi5eyg7g4AHhzNP7e17PCZbG2E/8A/ai7epP07JJI4t8fGpT1jjtbX5EVRlNfolXnWbdHSpw8COIJz4k4rcFNSGspUFoUMbGorU4cdisNNJKit9OQBnYAn+FZWSFJiBS3soSofUNXQnubbZXJ4xFLgiJLfsUxaE7BCsitMpXsGurROTs1dIrkFw9hWn8o3644x61uuL6H5zykHKeLANR+sFKb0o3dE5LtpkszBjnhCwFf4Cqj7MTrTyBaZ7bXEg9Xyjd+kdqKFFTFkh9YR2B53b/IPnW+oTTssXiVeL6k8SbnPcW0rvaR7iPkn51N1xGvnutaPQtDXsqSCiiigQw0ToonQ34quTzamz6jFWDQFxXctKwFukl5pHs7uefGg8J/D51DCjQcgW++XmznZDikzmAe5YwvH6w+dHaOXLiZ3kK8w3L0XukozmijjHDzquhRj6/Wgn3ZVtBAPapDh/curEarepP6LqTTs7klTzkNZ8HEEj5pHxpCwR3SCjqLpp6dyT7Q5FUf02zj5pFat8b1JdJMZTuk35LaeJyC43LSP0FAn5ZqLbcS62lxBylYCge8GgdYsNM2fHSzXgxdZbeQUutoWnuUkGoyRpWzyVcaoLbazzWyS2r4pxUvRQinJdMPwit3DScqRAkQYl+uLDD7ZbU26Q6nhPZvv86lIl/1FZ0IamW2LcY7YCAuGsocAAwPdVsdvGpCkomrV2QKLNNCaw0O7ZrWzXJaY5fVElHb2eUnq1+mdj6VN57jtVQm22JcGi1LjtPoPY4nNM40O7WIcVluKlsjf2OaS43juSr6yfnWhTr4y4mZ1vjmuYMvdAHwqs23XMVx1MW8R12mWTgdcctLP5q+R9cVZkb4Ocg9oo6Moy6M+VcoPEkU9JTP6Q7i+Ug/RsJqKg45KcJWr5cNTj77cZlb7ziW22wSpajgAVW9KSEqZvt5c4lCTcpC8gZUUNngAA/Vrc1bZOo325d2bUzCbPExAJ+sexTnee4dlA3P7sMisI1pQ9q9xC3Q5HsqTxJQfdXM8T3I8O2rEVNMlDQKWwfdQnlnA5AeQpXXG4zKnXFJbabTlSicBIFV+1Kc1FdRfHULRBYCkQW1jBXn6zpHjyHhVOMku0WECloo/GmGRi46hhtTriglCAVKJOwA7agNLIVcZM3ULiSBNIbjA/ZYT9U+pya13Fa9WSHLVEXi2sqAmyE8nSP7JP8AvH0qyNsoabS00gJQgBKUpGAAOQp0O+EZVomzWLdFdlyXAhlpPEsnurXcrnDs8VcqdJbYaQMlSz8h3muV6n1u3fXQpToTEbVliIFZW4rsWvH4dlMW01ObHFvnuXPU7t/lJLaYba560nfq0ISUtI8ypX41psscqnWKMrBUuYxxeJzxE/Ktzr6nNOJs9ltsy4Sp7yHrhLLRbbITuG0lXYDj599SGlrJd0aysRuKIrSesddDTaitXuoO5PLmoVZL+2KZf+MZyxg7YOVFAGKKkYoUUcqDyzToRz27Oe1a+nrz7sOEywD+colZ+WK8+ayvBvmpp01Jy2XC23+gnYfhmutalvn0dZtS3xCx1s6Y4zHV4AdWP8qjXCx3ZJojR15m5sv1dm2mMDInbPbRzFApcVqmOJQBvmlo3pCDFFAopCPXWhpav5j2R6YrgWqG0FKV38IqbVJYxkvt47+IVW7jo246ajmXpWW+400MrtMlfWMuoHNKCd0Kxy3xUjYZNsv1tjXKNHR1boyUqThSFA4KSO8Haud1OnlCSb6D1JS5Ravao8NlPXOobGNuI42qLfdZujzzLCw8FDfh5cu+pjqW3UJ420rxyyM1sCEoGEpCR4CtaVO+CXpAGcPJinCGRxnGE7k+VVCTL+k7slYGUlQbQnwzVguziXWHIoJwtOFEHkKqttZMW8MNv/1iVAZ7FJ7CKzdfcpyjSmTjFr7F2ddSwwpxRACRmqezcFMXASiNiolXgDUtqec01F9lKwkObq37KrbTbs38mw0vgVsXFDAA7cUB5LVS+WMK/Ro6OmOxyn7Ls1dYb8Zt/rUJSr6pUcVFXXUAW2pmLkg7FZ7vCm82AH4SWWsBTfvN+Y7KhC4otqRwlLo2KFfZNWW+QtlDb0AW17Xwa3DwuAIUpCyMhQ3BqXt7X05ZLlbnwD1zSmyRyPEkioPiWeJCCMIARjx7TVi0gzwtOO7hDhw2nwHb8TV3jtXZGag3wwdVJy3Ls5Xo+6RLbpGAwvHWx0qZW2nmFJUQc+u9YSNTXyU+W4MeG0g8uPiWo+gwKc/zUdb1HfGHHQltuatScDcheFDbs+tU7CtsaCgJZbGfvHcmhdX9bZHcaVx+KLIOLA1VKwuTemYwI+o1GBPzNOhZb4Dk6kc//wAyKnKWqPkLSIVJmWeGgSFqnukn8oEBAA7iBUbC1GtnV9mnOIS0lalQ3d+aV8s+SgKtBAIwRkVGX6ztXG1yWW20JfKCppYG4WN0/MCpVTxNMhbFSg4s6anlS1GaauovVigzwMKfZSpQ7lciPiDUnWqc01h4Cq7r5la9NvSWkkvQVtzGyOeW1BR+QNWKtUqOmUw4wvdDiChXkRikN7NT7bF3tjjR4VsymceBSofwNc60wtw2Zll7Z6KVRXB25bUU/gAfWrfoZ5a9PNQnSS/b1rhOE9pbOAfUYPrVakRjbNXXaIdkS+Cc0PEjhX80g+tUamO6OQ7x88TcR3RRRWWbYUUUUhGmXKahR3JD5KW2xlRAJwPIUkKdGuLCX4j7b7SuSkHIrdUNN02gvqm2p822adytse474LTyNSjj2MyRuEdh2K4mQwH2sZLakg59Kire7crKwX9PSDMh43t8heeHwbVzSfA7UjWplwV+zX9j2JzG0hOSw75K7D4Gou1Wm5X5a7j7a/arfJ95mOxs4tHYpR7M88CiarJ1vKZXOuE19kSGjNS2e06TitT5rcWSwVIkMubOIdKiojh5nn61Ir15GeyLdarncM/bbZKEfFWKZKtuntIxDLXHbSriALqx1jzqj2Anck1idWPNoLrunrs3GH9pwJJx3lIORVkrnLlIpWliM7nK1VqCY0lyxsMW1v3iw/JA65XYV8IOw7qlBJ1etOEpssYdnCla8Du7KgWOkV+c2XYdlW40CQFLfCTt2EY2NSls1cqSlft8L2QjHDwr48/KoStmi1aWOM4HCo2q3jleoIzPgzDH7zWLtjvEphbMjU85SVgpUG20I2PdgU/ZvEJ0ZD3B+ltT1JSoZSQQe0VU9RMl8MV6IGJpZ2Gwlhq/XVDSRhKG1pSB8BW46YacJ665XV4HsXLXj5VM0VF3TfsdVxXogjoixOEF+GqSRy691S8fE1IxrRboSQI0GMzjlwNgfup5RUXZJ+x1FLoAAMYGK1WFHtWvUKxtCt6j5KcXj8EGttbdAse0XO/XHOR16IiD4NoBPzUfhRGlWZ5BNc9tTLrRRRWgYZCa1mOQ9MzVsLKXnEhlspOCFLUEjHjvTi9TfoXTsqWVZ9ljFQKjzITt86jtUH268WG0pHEHJJlujubaGRn9YprR0gSC7Ah2lO6p8hKVjuaT7yj8gPWnzgnXHdJI4T0ly1RYFlsJPvssiQ/g81q7/wDEfWqFXUgnTGoLtc597hXKS8uSpDPUNLKQ0nCRuNuw07Fo0INk6avToHe0sfia1NLXtrWSGtalZj9HIuXfRxCuwmzaOUfd0ZdVdxwR/vUhselAPd0LdSP0x/8AdROALYjj/EO+jiyNq6+ixaYJ20JcsY7XR/8AdSpsWmE5J0Lcuf8AeA/71LA+xHHs99FdiNk0jxe/om7J27N/96ilgb41+z0crZPZVB0CUuJv0hg/0R67yFRyBsU5AJHhxBVXuVHTKjOsKUpKXElBKFYUARjY9hrnRhy+jF2GymS5M0064GMu46yCpR908X2kEnt3GaztZByreCylrODo7EtstArUlBHecUznX+LHWhhK+JbigjKeSc95qHv+Ta3CPsqSo+QIqBwVNOoKuJzJUMH6vdWXLyU9uxIhOCjIt6zxEk7k1pdjNPFCnEglCuJJPYaSI+JMRl376AT8Kh73ew1mPHV7/JSvu0EsyeTRpqdjUUbrvOgxJKn1th+QocueP4VAyL3NkOcKFdUg7BCBTNRKzxKUVE8ye2s2HfZ3Qvh4sVNx/u9m1Voowjzyx9EvkyK4OsUXEg4KVc6sJjQ7wwl8EgkbLScKFU/333cc1OKx6mrvZ7C7b2lDruMLwcEcjU46eVscpAPka64JZ4ZHfzfJUUmUeA8xwDPxqbhoTF6ptOyUAJA8KFJUhWFDfypDVcF8c1kzNkccFR1Ox7JrJ0jZM2IhzzUglJ+RTTbtxUl0h2yTPlWB2HMTCedfXEU+pHHgLRkDHmkVhH6KIjqc3a93eev7SQ91KD+qmtO7QSulvXsO02vhTUoy7Il+4Q4v/KJUdn9NwD8aYuarsTec3WJt91fF+FXiF0aaShYLVkirUPtPJ6xR9VZqZZslriJwxbojQ/MaSP3VKPiF/cx5eYXpHKv55WHOPpJr4Kx+FbmtUWR7HDdYmT3uAfjXVRDikYMVn9gU2kafs8wYk2qE7+myk/uqf/UQ9Mj/ANx+0Uvo5nsh262hp1taGH/aWuBQUkNubkDHcoK+NWez3hq8NOqQ2tpxh1TLrS/rIUk9vmMEeBqHutgtekbvbbxbIjEFl5z2KWGhwpUF/UJ8lAfGtd2zprULV5HuwbhwxZvc25ybdPh9k+lRsq+PhgjsVjckWuikztilqsYrNtxadbXGGRwtXNlM1vuLifcWPPHCaY9ILaYMy03pRCENOGLIWdgltwbE+AUB8af60SuEm33xvPFbZIU7jtYX7qx8CD6U/wBUWpN/03OgpAUXmSWyRkcQ3SfiBTbVL6snXPZNSKqxMjSQCzIZcB5cCwa3U+s2htI6osEK4u2SKy9IaSp0xwWylwbKGUkciDWTnRLaQP6Jc71DPZ1cskD0VmlLxL7izQj5evOJIj+VFb1dGd4aUDG1fJKR2SYyFn4jFa3NEavYz1N3tModiXYymz8Qapl4u1dF0fJ0v2a6WtRsOtmfr2u1v95alFP4itS4mrWASvS5cwM/kpiDn0NUPx9y9Fy11L/uGupoip2nrlHShK1uR3AlJGcnhOK32OQ3Ks8F9vBQphBHD+iKQt6pUCP5oyhsdjJbwfDnURYUXDTMs2W9Q1QESVregBSwtPCTlTXENuIHJA7jTvS2KPKJR1NcnhSMkt/Smt5CnxxM2uO31KSNuscySvzwAKsdV67R5lsvSb5CYcltuNBiXHR9cpBylaR2kbjHdWQ1xZAglb7zbg/slsLC8+WKokm8YL0VrV7Eaw6nakJIZYuDK1upA2DiCPeA7yFfKsrbaLrflJUhC7fB5l5xOHXB+Yns8zU/a4j18vSr7cIpZYbaLMKO8n3wknKnFDsJwAO4VYyPSnnLC/yWKx4wNFW5hyKmMtPEhKQnfnWyJFRDZSygqKUk44jmt9YqcQgZUtKfM4qjDI5MqKYyL5a4v9fcYjZ7lOpz+NMHNb2BB4UTw+ruZbUv8BUtj/Qidoqtq1ip3AgWK6ySTgFTXVpPqo1NRXpciD1j0ZMaUpJIaUviCT2ZIpODXYje64llpbqyAlAKiT2Ab1MdHUVTGlIz7ieF2YpctY8VqKh8sVz67QrymCtUy7FxyQUxm48dsIb4nCE78ycAk+ldghsNxIjMdoYQ0gISB3AYo/S17U2ZXkp5SibjSDuowe6oPWV+OndPyZbeFSlDq47fatw7J/efSiTLSyMrCo3jVl3vBGY8TFtjq7Dw+84ofrED9Wq3qa7CRe71dchUe0xjGZ7B1nDxOfPhHpUhpu5DTHRZDnPL6yQ40VoB5uvOKJAHfkmqbq9R050fSkuuFb7uA6s81rWvKz+NRm8NR/YbpK8tzfoj9P3u6QLPEiNacmuFCMlalpSFE5JPqTT/AOn9RuHLemwkDc9ZJAqnN9MjLbaWxbNkgJH5Tu9K3t9M8X+0tjnhhwfwroIPEUjKs+0my1pu+qljaxxEfpSP9KF3DVmcJtVuSMdr6v4VWP8AhmgFO1se/bFIemaEeVse9XR/CpZRXz+i0e3avA/5Ba//AFVViqfq4Y/oFsOef5VVVY9M8XttbmPB0fwrIdM0Mj/mt70cH8KW4XP6LOLnq5JINogKx2h870VWR0zQQf8Amx/9sUU25CxL9HqhtxDiQpCgpJGQRyIqpdKjrX8zpkLAXJn8MWM32rdUoYx5c89mKb9Fc6U5ZJVtlP8AtBtMpUJt4/WcQkApz4gHHpUtqPRFu1PNizpT01qTDBDK475RwZ5nHf40NxJEnDZPD9G4w1rgCO8CcthCld+3OohqwPj3XJTYRjGUI94+tMrqzfdBRTcm7q/ebMyR7VHlgF5lvO60LGM47j2VaAtC2w4ggpUAoHvBrA1ml+J5XTLYpT7Ia6zEWeA1GYOFcPCnPMeNVbj4tyck7mnl3kmZPcXk8KTwpHgKZYxyqiK4Om0VCrgm+zJKcgnPLspKySoJJJ32xSEjH+lOv8hi7MmHepebcAzwKCsd+DU/I1pMWtPUNNtJHfuTVc5cxSjB76uhdKCxFg9+krue6a5LndZU16G1Iie8vIUUjmRW+BIdlR0OPNFpZ5pPZWq0K47awonJCAKbvagZakKR1Si2g8KnByB8qCttSeZMwfj7jFdC62acd0lIkMjL0FbctHmhQUflmpOwajt2pYq3oDp4m1cLrTg4XGz3Efge2s2kN3O3SY4IU3IaUjI8QR++qdZrJLnactV8szyY1+hNGOsHZuUEEpLTg7eWx5iun0Nm+pMzbI4bTOggUtQml9UR9SRV/klxJ8dXVyobuzjC+494PMEc6mxvRpQ1gKNsVoizo01TyY7yXCw4WXQPsLGMg/EVvpxiP1HaRfLHMt52U82erV91Y3SfRQBqGtjjOqtLoTNbBElksyWz9lY91Y8woGrUFb4qnW4GzasulpUeFqZi4RR2b4S4keSgD+tQerrylIJol6GHR3qRdxYl2SY4pU+1OqYKl8320qKUr+WD4+dXGqFAsUiRbZd6tKB9KW+6S1sg7e0NlfvtHwONvECrhZrtGvltZnxSrq3BulQwpChsUqHYQdqBsqcVkI3LJunRW50V6K8kKaeQW1jvBGDTLT8qOIara0+t163YivdYMK4gBgnzGDmpQCqVqu5NaP1RbbxlSI1yUYc3A2GBlDh8RuD4VVjI/fBMaTWLTfbvYVqwhS/pCKD9xz64HksH9qrZw+NU3UpFvlW3UjRBEFzgfUnfMdzAUfQ8KvQ1ckqCk5GCDuCK1tNPdHkEujh5EPPaiiiiCkDRk99FFOLIeFR1+07b9S29cG5Rw60ohSVDZTauxST2Ed9SNGTTNZ4Y6k08o5NerRqHRSWD1qL3BdfRGaKj1ckKUcJCifdO+2dqbvXqVEUFXDTd3htJOHJDjHEhvxJGdvGr90iRVSdG3NTYPXRmxLaI5hTSgsf5fnU7HeTNisvgZQ82lYB7iAaAs8dVLrg1KvJ2Ris8nKpCnrvGbdtF0ZabJ95xCA5kdwydqZmw3VzIe1JO3/um0I/dVh6Q9J2yCy1Os7aoF5mymozBinhS4tShkqRyVhIUfSm8uy6ssIPXw2r1FTt10T3HseLZ2PoazbvHWQ5hyadPkqpr7cEJ/M9twYk3a7v75OZJSD8KyToWwjdcRbp73Xlr/E0+jX+3yHQwXjHk8jHkJLTgPdhWPlUhkc87Vmz3xfKNCM4y6ZGRtNWaKnhZtcNGO3qgTUg1HZaGENNoA5cKQMVsG9FVubJh60lLSHspstiGSGRP1VaoqlBLUTjnuknb3Rwo+Z+VatV6xmXVxDFjdcZhNSG0LlI29ocKwAhHekb5NLcbDFuclL75eBCOqUG3CkOIznhVjmM03uj8O2TrGmSAxbmZBdXwpyAUJJQnA8SPhR1FySUEAajT7m5s6g88hhlTrq0oQgZUpRwAO+ubyph1dd13FxJFtjhTMJJ/tM7Kd9eQ/wBa2XK7TdZHqi27CsoOS0scLsvH3h9lPhzPbT0AISlKUhKQMBIGAB3U+ouS4iU6PSYe6ZDQLNLQmG1cJaJEe3JCIjKEYSnG3GrvVjaoXpMjLucO22lsAqlSiog9yUE/vq6VQdSahhq1Hb1uPBhqGZTZW5yUsBA2+NV0SlKxNhs4RjF4KerozfJP5AehrWejR/GTHP7X+lXb+fNpCilU5hWOeM7/ACra1rexr2M1sVr/ADWAHxQ/RRE9Gb7hwllOT2FzFZjosl/9nR/6oq/DWVhXsLmwPOhWqrOs4RdImfFeKb5rBfFD9HP19GMpsEmMnH/iCm//AAdPp/6OR+uK6GrUkIn3brD/APVFIb9FUADdIRB73E1JX2D/AA1/o56Oj1/P9QT+sKK6Gi9xUcrhDUO7rE0U/wA8x/hr/RarLf29FX+Y5cAtNquhS4ZASVCO+Bg8eOSVADfvq+L1tpplnrl3y3JRjOfaEnb41TlAKTwqAUDsQd8iqnrbT0JOmpsmFBjsyo4S+hxtsBQKFA8/Kg9Lr8JQkiOp8cptzTL1fL+5r23v2HTsOQ5HmDqpFxebKGWWj9bh4sFascsbb1anIiYUdthsngQ2EJz4DH7qY6MvqNQaft1zISlTjYbdT91wbH51OTmytrI3xzorU/zIP/BixeyeDlzmeNffxH8aKdXOGuHMdQoEJJKknvFYRYL81wIZQTvursFZGTr67oKtSbNTTC31cLYyeeBWAOasdlVBRJdhM5ceSklbhGxxtgVASmzHkOtEY4FEUk8lVGqVs3FdGKjjdQCspA8qTYKIByO+sQrHKjPzplEKUccloZkqiWBK0/XKeFPmTgUyRDQENk7qRzV399b5ieBm3xs4wOsUPIfxNa3EOEEoXw7bAjlWVqpZngx613L9jmyTDaZqGln+jOnAyf6tR/cajNCXpcTWmo9LSVAt+0LmQ/0SRxp9Mg+pp26lDieqX9vIqm3Jx22X+df2cqkWiTGlL71x1I4HR8N/1a3fB6l/02B6vTp5mi960sMxp5vU1iR/tSGPyzQ29rY5qQe9Q5p8al9PahjXyAxKYXxNvJ4kHln80+I5elS7TqHm0uNqCm1pCkqHIgjIrny4p0dq9UNHu2q8rU/FA5MShutseCh7w8jXTGR3wyXsivYOkHUVvJyiaxHuLYPYcFtY/wAKatR2NVCefZtf6duI5T4cmE54lIS4n8FfGreaRGSwATvmq9q+xTbgqBcrV1QuVvcKmw6ohLiFDC0EjsOx9KsfZScRyOVKUVJYYoycXlEVpizrsdobiOuB19SluvLA2U4tRUogd2T8BUHfYzmkro5fYyFqtcoj6QZSM9UrkH0j/N8at7T7TylhtxCyhXArhUDwqGMg+O9VvR0t6+Lv0+Qsuw3562Irat09U2AgkDuKgo1XOtSjtZOM2pZJZp1t9tLrS0rbWApKknIUD2iq3rGO1KmWBl5pLjTlw6paVDIKVNLSR8DWDrUnQMlaglx/TrqsggFSoBP4t/hWd8nR7jcNL+yvtvJeuKXEKQrIUlLayTWcqnGeAtSysoaR8aaWrTF6JctchBbgzHD7qkHbqVn7wGwJ5ip3Rc9xUB20yl8cu2L9nWo/2jfNtfqnHqDU1PgRbnGXFmMNvsr2UhYyDTOyaatunQ99HRy0XuHjKllRIHIZJ5Duo6FWyWUDSsUo89knRRRV5QFFFFIQAZoozRSEYuIQ62ptaQpKgUkHcEEbg0NNoabS2hISlACUpHIAdlZUUhFcNnm3XWibnOQlFvtaCiC3nPWurHvunuwPdHrVkJwaSikOMLrYrXfGSzcbfGlIP94gEjyPMVVZXRbHZyux3edbDzDKj1zOf0Vch5GrzRVc6oT/ACRbXqLK/wAWczk2LV9rOXIcO7ND7cVzqnP2VbH0NRy9RR4qw3c48y2OHslMlKf2uXzrrp351g602+2W3W0OJVsQtIIPxoGzxdUuVwaFXlrI8S5OasSmJSOOO828nvQoKHyrZkVYrh0b6ZuC+sTbxDeJ/rYayyr/AA86h5HRpc4wP0VqeQlI+q3NaS6B4cWxoCzxE1+DyaFflq5flwNc0FIVzAPnUNfBrDSUR2bc7ZEmwWRlyTDWcoT3lB3/ABphB11FlqKFNFK0/WQDhafNJ3oGzSW1vlGhVfXb+DLT6CimES8w5hAQ8EqP2VbGn9DMvxgxWsNpK1ckgk1zyysNvzbTIcbCzKjy5RChn67oI+WKuOqJZg6euEhP10sKSj9JWw+Zqs3Vcew3mzRlyWoyGbYpsLcOASFJH7qM0nDKLvxZOqjRGxlbDCR4oFaVGADs1G/YH8KjRfoq9jd7eoeKxWC5ENxWfpGASe55NaPICkn2Sf8AQF/9HiEfop/hSpZt52MWIAT91NRSHI2SDJYPdwupNZFcP/tTYPdxp/jSyyW1Eku12lw7xYf7Ca0uWKzK3MGIf1RTUJZCc+1xfLrRWJkRm9lOsHyeTT/YW1fsdJsdkQrItUUnv4E0U3E6APrFAPg8KKWZCwv2XWtMyMmZEejL+q8hTZ8iMVupDWFF4aZotZQz6JZi4sNiA8cImsFSB3SGT1bg9QEq+NdXbPWsDPbsa47Y23I0a/exgqkWS5pubKRzU24gFxPkRxV1q2S2pTSHmFBTLyA62ociCMiulXKT/ZyWrjibGMmK04oodbSrBxhQpEMttJwhISO4Cnk5rgcCh20zfaLrSkZxkEZrEvrcJtFtcnKKNEe3xG5rkxpKA8scKin+HfUDqiCpt8SkD3V7K86cWe1S4NwUVqPUgHBz9b0qalxm5bKmnRlBG9VxfITXL4bE08nP8U8tUQzJzbWPdzxK8qdTrAuJlZfaDPMKcVw4rTE1RZrIlTbC3blJP1hGRxDy4uQ+NWPo1rtZGVf07J66wpJebfjthzhRwFJOCN6ZmLcyM9Qy2O9S81CytX36aSmNHj29snZS/wAq5jy5A/Gtce1vXLicus2ZLzySpwpQfQYoKdEG8tmfB2RWGTjEVch0o9vjBSTlSWiFEfOo1q2tJ1XdYD5LrMq3N8fH9sErSfkaexLbCtLCn0NMwWEj33CAnYePbRaYr8+5OXxxpbLDjIjRUrGFLbCs8ah2ZJ28K0fG0bZ7o9FVtjfGST6MZrr+kmYMgkybU4u3u5O+WzhJPmnhPrT7Wmn1aksD8RlQbltkSIrn3HkbpPx2PgahdIufR+tL9bjsiYyzcUD87dtf+VJq7jfNdPF8GPNbZHOfpj6bg6KvIBbdRduoebOxbWUOIWg+Rrop51StW2eLaW7YuE2WzK1DGkuJBzlw5BIHZyq7Z7x61IjIAo1HagvTOnbHNur4JTFaKwkc1K7EjxJwPWpCqTqqR9P6stmmkDiixVouE/HI4P5Js+ahxH9EUskUuROOXozo6U8scd6nHiIzuuW+rb4FXwTVn09aEafscG2N7iMylCj95WPePqcmq3dHVah6Q7fbkEKh2NImP9oVIWCG0+icq9RV1VypEmIr8oClQCkkYIIyDUXA0pZrXOVPh29liQrI4kjlnngchnwqUoptqIptdB20ZoopxBSUtZCnGMRvQTg1lRSEYgiisjyrGkIKKKKYQUUUUhBRRRSEFFFFIQUZ2xRRSHGN9t6LrZJ8BwcSZMdxojzSRVMtejrLr3RlnmXCPwTvZEI9rYPA8haRwn3hz3B2Oa6COY86qvR0BGt11tY/6uuklkDuSpXWJ+S6aUVJYZbXZKPMWcu1PpC9aLUXZWZ9rGwmtJ95r/xEjl5jan2nL913BHecStCgOqcznPhmu1rbQ4hSHEBaFDCkkZBFci110bO2Fbt6020VwweskwEZy33rb/en4Vkazxyl9oG5ovK7sV3f/pq1WPaI8CCD/wAqmtJI70pPGr5JqJ1PFTN1bGbXDblBFvUQlac4/KDepW1LZ1Ci3XUOhXswWeEdqyMZPpn41sYjrk65UEkfk7WOZ73f9Kz9LFqaiaGpsxW5Iri7JGzhVlZA8GhWv6CthPvWxlHmyK6V9GPH7mPOsDbXh9lBFauxmL/F/wCDnjdltYOPo+H6tYqB1HZ4DV4iNsxGEIVFdWUoSBk5Az8668u2OHfqUn4VRNYw+DVkVDiAkC3OKA7/AMoBSw0WV3b5YKwmxwSBxQ2qyVZbe2lWITJODg8NWRMZkge4KRyIwGlng5JJ5+FUb+Q1x4I7TWnLXJsEJ56AwtxbeVKUnc7mirboiIwrR9sdW2D+RyVHt3NFEKLAJX4eCdooormEdEzRpEhrpHlMAAtzLSFOpP2ihzAPwURVm0Q4qPHlW0HLVunOxWSefV/WA9M4oorpYf0YnK6z+pItExILWT50woorP1/5kKPxMe4d5xVA1Pry4xrsq0QW2Y6gSkyFDjPoNhRRQlSyy6HMuSKdtolLS7cZD9wcIzl9WUjyTyFO220pUEpSlI7gMCiiqdQ3uwa0YolrZbGnilSyVEn0qQv01vTNrM5uMmQ4DwgLVjB+FFFKlZkgPUNpjux6fburce7XZ8zXFJ42mVJ4WWfJPafE1K3VRDyEDYBPKiiunpilUsGW23IrDmY3SFp55B96RHlR3PzkhKVD5ir6oY2ooouv8Sq7tGt1hp8t9a2lfVrC0cQzwqHIjxrM7GiiplRg+71Ed14DJbQV478DNc/6OlKk29N9kHrJt1cXMfUfAkJQPABIAoopmTr6Zu6K+KZbXLw+eOVcpD0l5WPtcXCB5AAAVfjRRToafYlFFFIgFFFFIQUUUUhBRRRSEGaTtoopCFooopCCiiikIKKKKQgooopCCiiikIOW9VXTg9n1zq1hB9xz2SSR+epCkn5JFFFIlH2WlSuFJVjOK1xX/a4bb5SE9YgK4eeKKKdEJPCyjlOp7e1pDXERu3e7EvZWXY2MJacSM8afPtFbbQkHXMxX/wDGNj/5qqKKwpJLVYR0kJN6XLLXRiiijzGDO1c51wP+OrBO/wDswjH/AMUUUVCXQTpfzRsaQlKchI5VokAFt04+yfwoooCPZs+iY0UcaCtp54i/vNFFFaSMaXbP/9k='; // حازم's second image (Umaru), compressed 571KB->36KB, embedded like Anya; static, never animated
const SQLJS_BASE = 'https://cdnjs.cloudflare.com/ajax/libs/sql.js/1.10.3/';
const SQLJS_SRI = 'sha384-8D3Rsfo535FqoC1pHCCQMrNf75UgzyoG/HQm9zOzITRrz3QKzecc2E7JXKGCXoWu';
let enginePromise = null;
function loadEngine() {
  if (!enginePromise) {
    enginePromise = new Promise((resolve, reject) => {
      const done = () => root.initSqlJs({ locateFile: f => SQLJS_BASE + f }).then(resolve, reject);
      if (root.initSqlJs) return done();
      const s = document.createElement('script');
      s.src = SQLJS_BASE + 'sql-wasm.js';
      s.integrity = SQLJS_SRI;
      s.crossOrigin = 'anonymous';
      s.onload = done;
      s.onerror = () => { enginePromise = null; reject(new Error('cdn')); };
      document.head.appendChild(s);
    });
  }
  return enginePromise;
}
function adapter(SQL, bytes) {
  const db = bytes ? new SQL.Database(bytes) : new SQL.Database();
  db.exec('PRAGMA foreign_keys = ON');
  return {
    exec: sql => db.exec(sql),
    rowsModified: () => db.getRowsModified(),
    exportBytes: () => db.export(),
    close: () => db.close()
  };
}
async function freshDb(seed, bytes) {
  const SQL = await loadEngine();
  const db = adapter(SQL, bytes);
  if (seed && !bytes) runScript(db, seed);
  return db;
}
// Session DB survives reload: exported bytes in localStorage (small, per problem).
const DBKEY = id => 'sharhPracticalDb:' + id;
const SCHEMAKEY = id => 'sharhPracticalSchema:' + id;
function saveSessionBytes(id, db) {
  try {
    const bytes = db.exportBytes();
    let bin = '';
    for (let i = 0; i < bytes.length; i += 8192) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 8192));
    localStorage.setItem(DBKEY(id), btoa(bin));
    // Original T-SQL attributes travel with the session DB.
    if (db.schemaRegistry) localStorage.setItem(SCHEMAKEY(id), JSON.stringify(db.schemaRegistry));
  } catch (e) { /* storage full/unavailable: session still lives in memory */ }
}
function loadSchemaRegistry(id) {
  try { const r = JSON.parse(localStorage.getItem(SCHEMAKEY(id)) || 'null'); return r && r.tables ? r : null; }
  catch (e) { return null; }
}
function loadSessionBytes(id) {
  try {
    const b64 = localStorage.getItem(DBKEY(id));
    if (!b64) return null;
    const bin = atob(b64), bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return bytes;
  } catch (e) { return null; }
}
function clearSessionBytes(id) { try { localStorage.removeItem(DBKEY(id)); localStorage.removeItem(SCHEMAKEY(id)); } catch (e) {} }

const escP = t => String(t ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
const PKEY = 'sharhPractical1';
function loadState() { try { return { solved: [], code: {}, attempts: {}, ...JSON.parse(localStorage.getItem(PKEY) || '{}') }; } catch (e) { return { solved: [], code: {}, attempts: {} }; } }
function saveState(st) { try { localStorage.setItem(PKEY, JSON.stringify(st)); } catch (e) { /* storage unavailable */ } }

function anyaCaption(solved, total) {
  if (!solved) return 'يلا بينا! أول مسألة عليك، وأنا بشجعك من هنا.';
  if (solved < total * 0.25) return 'بداية حلوة! كمّل كده ومتخافش من الـ Error، هو بيعلّمك.';
  if (solved < total * 0.5) return 'نص الطريق قرب! إنت ماشي زي الفل.';
  if (solved < total * 0.8) return 'واو، قربت تخلّص كل المسائل! الامتحان هيبقى لعبة.';
  if (solved < total) return 'فاضل حاجة بسيطة وتقفل العملي كله!';
  return 'خلّصت كل المسائل! إنت جاهز للعملي، بالتوفيق يا بطل.';
}
function anyaHTML(solved, total, small) {
  return '<figure class="anya' + (small ? ' anyaSmall' : '') + '">' +
    '<img src="' + ANYA_IMG + '" alt="أنيا، بنت أنمي بشعر وردي بتشجعك تذاكر" width="440" height="440">' +
    '<figcaption dir="rtl" lang="ar">' + escP(anyaCaption(solved, total)) + '</figcaption></figure>';
}

function resultsHTML(run) {
  if (!run.results.length) return '<p class="muted" dir="rtl" lang="ar">مفيش أوامر اتنفذت — اكتب كود وشغّله.</p>';
  return run.results.map(r => {
    if (r.type === 'table') {
      const head = r.columns.map(c => '<th>' + escP(c) + '</th>').join('');
      const body = r.values.map(row => '<tr>' + row.map(v =>
        '<td>' + (v === null ? '<span class="nullVal">NULL</span>' : escP(v)) + '</td>').join('') + '</tr>').join('');
      return (r.note ? '<p class="runNote" dir="rtl" lang="ar">' + escP(r.note) + '</p>' : '') +
        '<div class="sqlTableWrap"><table class="sqlTable"><thead><tr>' + head + '</tr></thead><tbody>' +
        (body || '<tr><td colspan="' + r.columns.length + '" class="muted">الجدول فاضي — مفيش صفوف</td></tr>') +
        '</tbody></table></div><p class="runMeta">' + r.values.length + ' row(s)</p>';
    }
    if (r.type === 'ok') return '<p class="runOk" dir="rtl" lang="ar">تمام، الأمر اتنفذ' +
      (r.rows !== null && r.rows > 0 ? ' واتأثر ' + r.rows + ' صف' : '') + '.' +
      (r.note ? ' ' + escP(r.note) : '') + '</p>';
    if (r.type === 'msg') return '<p class="runNote" dir="rtl" lang="ar">' + escP(r.text) + '</p>';
    const where = r.line ? ' <b>بص على سطر ' + r.line + '</b> (محدد بالأحمر في المحرر):' : '';
    const stmtLine = '<code dir="ltr">' + escP(String(r.stmt || '').replace(/\s+/g, ' ').slice(0, 160)) + '</code>';
    if (r.caught) return '<div class="runNote caughtError" dir="rtl" lang="ar"><b>حصل Error واتمسك في الـ CATCH:</b> ' +
      escP(r.error.hint) + where + stmtLine + '<code dir="ltr">' + escP(r.error.raw) + '</code></div>';
    return '<div class="runError" dir="rtl" lang="ar"><b>طلع Error:</b> ' + escP(r.error.hint) + where +
      stmtLine + '<code dir="ltr">' + escP(r.error.raw) + '</code></div>';
  }).join('');
}

function editorHTML(id, code, label) {
  const lines = Math.max(6, code.split('\n').length);
  return '<div class="editor" data-editor="' + id + '">' +
    '<div class="editorBar"><span dir="rtl" lang="ar">' + escP(label) + '</span>' +
    '<span class="editorHint">Ctrl + Enter = شغّل</span></div>' +
    '<div class="editorBody"><div class="gutter" aria-hidden="true">' +
    Array.from({ length: lines }, (_, i) => '<span>' + (i + 1) + '</span>').join('') + '</div>' +
    '<textarea dir="ltr" spellcheck="false" autocomplete="off" autocapitalize="off" ' +
    'aria-label="SQL editor — اكتب كود SQL هنا" rows="' + lines + '">' + escP(code) + '</textarea></div></div>';
}
function wireEditor(scope, onRun) {
  const ta = scope.querySelector('.editor textarea');
  const gutter = scope.querySelector('.gutter');
  if (!ta) return null;
  const sync = () => {
    const n = Math.max(6, ta.value.split('\n').length);
    if (gutter.children.length !== n)
      gutter.innerHTML = Array.from({ length: n }, (_, i) => '<span>' + (i + 1) + '</span>').join('');
    gutter.scrollTop = ta.scrollTop;
  };
  ta.addEventListener('input', sync);
  ta.addEventListener('scroll', () => { gutter.scrollTop = ta.scrollTop; });
  ta.addEventListener('keydown', e => {
    if (e.key === 'Tab') {
      e.preventDefault();
      const { selectionStart: a, selectionEnd: b } = ta;
      ta.setRangeText('    ', a, b, 'end');
      sync();
    }
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); onRun(); }
  });
  sync();
  return ta;
}

function confetti(host) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const colors = ['#106451', '#e8a2b4', '#f2c14e', '#5b8fc6', '#93e0c3'];
  for (let i = 0; i < 26; i++) {
    const d = document.createElement('span');
    d.className = 'confettiBit';
    d.style.background = colors[i % colors.length];
    d.style.left = (8 + Math.random() * 84) + '%';
    d.style.animationDelay = (Math.random() * 0.25) + 's';
    d.style.transform = 'rotate(' + Math.random() * 360 + 'deg)';
    host.appendChild(d);
    setTimeout(() => d.remove(), 2200);
  }
}


function umaruHTML(caption, variant) {
  // variant: 'hero' (practical list, beside Anya) or 'top' (problem page,
  // beside the title — visible the moment any interaction opens). Both are
  // completely static: no animation/transition/transform anywhere on them.
  const live = variant === 'hero' ? '' : ' data-umaru-caption';
  return '<figure class="umaru umaru-' + (variant || 'top') + '"><img src="' + UMARU_IMG + '" alt="أومارو، بنت أنمي بهودي هامستر برتقالي ونضارة شمس، قاعدة تتفرج على شغلك" width="440" height="437">' +
    '<figcaption dir="rtl" lang="ar"' + live + '>' + escP(caption || 'شغّل الكود وأنا هوريك الجداول وهي بتتغير قدامك.') + '</figcaption></figure>';
}
function attrBadges(c) {
  const badge = (txt, cls) => '<span class="colBadge ' + (cls || '') + '" dir="ltr">' + escP(txt) + '</span>';
  let b = '';
  if (c.identity) b += badge(c.identity, 'identity');
  if (c.pk) b += badge('PRIMARY KEY', 'pk');
  if (c.references) b += badge('FOREIGN KEY → ' + c.references.table +
    (c.references.column ? '(' + c.references.column + ')' : '') +
    (c.references.action ? ' ' + c.references.action : ''), 'fk');
  if (c.unique && !c.pk) b += badge('UNIQUE', 'uniq');
  b += badge(c.notnull || c.pk || c.nullable === false ? 'NOT NULL' : 'NULL', c.notnull || c.pk ? '' : 'nullBadge');
  if (c.defaultDisplay !== null && c.defaultDisplay !== undefined) b += badge('DEFAULT ' + c.defaultDisplay, 'dflt');
  if (c.check) b += badge('CHECK (' + c.check + ')', 'chk');
  for (const n of c.constraintNames || []) b += badge('CONSTRAINT ' + n, 'cname');
  return b;
}
function constraintText(con) {
  let t = (con.name ? 'CONSTRAINT ' + con.name + ' ' : '') + con.kind;
  if (con.columns && con.columns.length) t += ' (' + con.columns.join(', ') + ')';
  if (con.kind === 'CHECK' && con.check) t += ' (' + con.check + ')';
  if (con.references) t += ' REFERENCES ' + con.references.table +
    (con.references.column ? '(' + con.references.column + ')' : '');
  return t;
}
function schemaHTML(t) {
  const rows = t.columns.map(c =>
    '<tr><td class="schemaCol" dir="ltr">' + escP(c.name) + '</td>' +
    '<td class="schemaType" dir="ltr">' + escP(c.displayType || c.type || '') + '</td>' +
    '<td class="schemaAttrs" dir="ltr">' + attrBadges(c) + '</td></tr>').join('');
  const tableCons = (t.constraints || []).filter(con => con.name || (con.columns && con.columns.length > 1));
  return '<div class="schemaBox"><div class="schemaTitle" dir="rtl" lang="ar">شكل الجدول — <bdi dir="ltr">Attributes</bdi></div>' +
    '<div class="schemaWrap"><table class="schemaTable" dir="rtl" lang="ar">' +
    '<thead><tr><th>العمود</th><th>النوع</th><th>القيود <span dir="ltr">Attributes</span></th></tr></thead>' +
    '<tbody>' + rows + '</tbody></table></div>' +
    (tableCons.length
      ? '<p class="schemaCons" dir="rtl" lang="ar">قيود على الجدول: ' +
        tableCons.map(con => '<span dir="ltr">' + escP(constraintText(con)) + '</span>').join(' · ') + '</p>'
      : '') + '</div>';
}
function ghostSchemaHTML() {
  // Discoverable empty state: preview the Attributes table that will appear,
  // so students know this panel exists before their first CREATE TABLE.
  const ghostRow = '<tr aria-hidden="true"><td><span class="ghostBar" style="width:62%"></span></td>' +
    '<td><span class="ghostBar" style="width:48%"></span></td>' +
    '<td><span class="ghostBar" style="width:78%"></span></td></tr>';
  return '<div class="dbCard ghostCard"><div class="dbCardHead">' +
    '<span class="dbTableName ghostName" dir="ltr">YourTable</span>' +
    '<span class="muted" dir="rtl" lang="ar">لسه مفيش جداول</span></div>' +
    '<div class="schemaBox ghostSchema"><div class="schemaTitle" dir="rtl" lang="ar">شكل الجدول — <bdi dir="ltr">Attributes</bdi></div>' +
    '<div class="schemaWrap"><table class="schemaTable" dir="rtl" lang="ar">' +
    '<thead><tr><th>العمود</th><th>النوع</th><th>القيود <span dir="ltr">Attributes</span></th></tr></thead>' +
    '<tbody>' + ghostRow + ghostRow + ghostRow + '</tbody></table></div>' +
    '<p class="ghostHint" dir="rtl" lang="ar">اعمل <span dir="ltr">CREATE TABLE</span> ودوس «شغّل»، ' +
    'وهتلاقي الجدول وصفاته (النوع والقيود والـ<bdi dir="ltr">Attributes</bdi>) ظهرت هنا على طول، والصفحة هتنزل لها لوحدها.</p>' +
    '</div></div>';
}
function vizHTML(snap, diff, summary) {
  const names = Object.keys(snap.tables);
  let cards = '';
  if (!names.length && !(diff && diff.dropped.length))
    cards = ghostSchemaHTML();
  for (const name of names) {
    const t = snap.tables[name];
    const td = diff && diff.tables[name];
    const isNew = diff && diff.created.includes(name);
    const newKeys = new Set((td ? td.inserted : []).map(rowKey));
    const updByKey = new Map((td ? td.updated : []).map(u => [rowKey(u.row), u.changed]));
    const head = t.columns.map(c => '<th>' + escP(c.name) +
      (td && td.addedColumns.includes(c.name) ? ' <span class="colBadge newCol">جديد</span>' : '') + '</th>').join('');
    const shown = t.rows.slice(0, 30);
    let body = shown.map(r => {
      const k = rowKey(r), changed = updByKey.get(k);
      const cls = newKeys.has(k) ? 'rowNew' : (changed ? 'rowUpdated' : '');
      return '<tr' + (cls ? ' class="' + cls + '"' : '') + '>' + r.map((v, i) =>
        '<td' + (changed && changed.includes(i) ? ' class="cellChanged"' : '') + '>' +
        (v === null ? '<span class="nullVal">NULL</span>' : escP(v)) + '</td>').join('') + '</tr>';
    }).join('');
    if (td && td.deleted.length && !isNew)
      body += td.deleted.slice(0, 10).map(r => '<tr class="rowDeleted" title="الصف ده اتحذف في التشغيلة دي">' +
        r.map(v => '<td>' + (v === null ? 'NULL' : escP(v)) + '</td>').join('') + '</tr>').join('');
    cards += '<div class="dbCard' + (isNew ? ' tableNew' : '') + '">' +
      '<div class="dbCardHead"><span class="dbTableName" dir="ltr">' + escP(name) + '</span>' +
      (isNew ? '<span class="colBadge newCol" dir="rtl" lang="ar">جدول جديد</span>' : '') +
      '<span class="muted" dir="rtl" lang="ar">' + t.rows.length + ' صف</span></div>' +
      schemaHTML(t) +
      (t.rows.length || (td && td.deleted.length)
        ? '<div class="sqlTableWrap"><table class="sqlTable"><thead><tr>' + head + '</tr></thead><tbody>' + body + '</tbody></table></div>' +
          (t.rows.length > 30 ? '<p class="muted" dir="rtl" lang="ar">و' + (t.rows.length - 30) + ' صف كمان مش باينين هنا.</p>' : '')
        : '<p class="muted" dir="rtl" lang="ar">الجدول فاضي لسه — اعمل INSERT وهتلاقي الصفوف ظهرت هنا وفضلت موجودة.</p>') +
      '</div>';
  }
  if (diff) for (const name of diff.dropped)
    cards += '<div class="dbCard tableDropped"><div class="dbCardHead"><span class="dbTableName" dir="ltr">' + escP(name) +
      '</span><span class="colBadge droppedBadge" dir="rtl" lang="ar">اتمسح</span></div></div>';
  const sum = summary && summary.length
    ? '<div class="whatHappened" dir="rtl" lang="ar"><b>إيه اللي حصل؟</b><ul>' +
      summary.map(x => '<li>' + escP(x) + '</li>').join('') + '</ul></div>' : '';
  return sum + '<div class="dbCards">' + cards + '</div>';
}
function markEditorError(scope, ta, run, code) {
  const gutter = scope.querySelector('.gutter');
  if (gutter) gutter.querySelectorAll('.errLine').forEach(e => e.classList.remove('errLine'));
  const err = run.results.find(r => r.type === 'error' && !r.caught);
  if (!err || !err.line) return;
  const lines = code.split('\n');
  const lineText = lines[err.line - 1] || '';
  if (gutter && gutter.children[err.line - 1]) gutter.children[err.line - 1].classList.add('errLine');
  // Select the offending name/token inside the line when identifiable.
  let token = null;
  const raw = err.error.raw || '';
  const m = raw.match(/no such (?:table|column): (?:\w+\.)?(\w+)/i) || raw.match(/near "([^"]+)"/i) ||
    raw.match(/table (\w+) already exists/i) || raw.match(/constraint failed: (?:\w+\.)?(\w+)/i);
  if (m) token = m[1];
  let start = lines.slice(0, err.line - 1).join('\n').length + (err.line > 1 ? 1 : 0);
  let selStart = start, selEnd = start + lineText.length;
  if (token) {
    const at = lineText.toLowerCase().indexOf(token.toLowerCase());
    if (at >= 0) { selStart = start + at; selEnd = selStart + token.length; }
  }
  try {
    ta.focus({ preventScroll: true });
    ta.setSelectionRange(selStart, selEnd);
    const lh = parseFloat(getComputedStyle(ta).lineHeight) || 24;
    ta.scrollTop = Math.max(0, (err.line - 3) * lh);
    if (gutter) gutter.scrollTop = ta.scrollTop;
    ta.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  } catch (e) { /* selection is best-effort */ }
}

async function seedPreviewHTML(seed) {
  if (!seed) return '<p class="muted" dir="rtl" lang="ar">مفيش جداول جاهزة — إنت اللي هتعمل كل حاجة من الصفر.</p>';
  const db = await freshDb(seed);
  try {
    const snap = snapshotDb(db);
    return Object.values(snap.tables).map(t => {
      const shown = t.rows.slice(0, 8);
      const body = shown.map(r =>
        '<tr>' + r.map(v => '<td>' + (v === null ? '<span class="nullVal">NULL</span>' : escP(v)) + '</td>').join('') + '</tr>').join('');
      const head = t.columns.map(c => '<th>' + escP(c.name) + '</th>').join('');
      return '<div class="seedTable"><div class="vizRelName" dir="ltr">' + escP(t.name) + '</div>' +
        schemaHTML(t) +
        (body ? '<div class="sqlTableWrap"><table class="sqlTable"><thead><tr>' + head + '</tr></thead><tbody>' + body + '</tbody></table></div>'
              : '<p class="muted" dir="rtl" lang="ar">جدول فاضي لسه.</p>') + '</div>';
    }).join('');
  } finally { db.close(); }
}

const ENGINE_FAIL = '<div class="runError" dir="rtl" lang="ar"><b>محرك SQL محمّلش.</b> ' +
  'هو بيتحمّل مرة واحدة من الإنترنت أول ما تفتح العملي — اتأكد من النت ودوس شغّل تاني.</div>';

function problemCard(p, st) {
  const solved = st.solved.includes(p.id);
  return '<a class="probCard' + (solved ? ' solved' : '') + '" href="#practical/' + p.id + '">' +
    '<span class="probCheck" aria-hidden="true">' + (solved ? '✓' : '') + '</span>' +
    '<span class="grow"><span class="probTitle" dir="rtl" lang="ar">' + escP(p.title) + '</span>' +
    '<span class="probMeta" dir="rtl" lang="ar">' + p.marks + ' درجات · ' + escP(p.level) +
    (solved ? ' · اتحلت' : '') + '</span></span><span class="probGo" aria-hidden="true">‹</span></a>';
}

function renderList(main, helpers) {
  const st = loadState();
  const total = PROBLEMS.length, solved = st.solved.filter(id => PROBLEMS.some(p => p.id === id)).length;
  main.innerHTML =
    '<div class="crumb"><a href="#home">Courses</a><span aria-hidden="true">›</span>' +
    '<a href="#subject/1">Database Systems</a><span aria-hidden="true">›</span><span>العملي</span></div>' +
    '<section class="practicalHero panel"><div class="mascotPair">' + anyaHTML(solved, total) +
    umaruHTML('وأنا أومارو، هقعد معاك في كل مسألة وأوريك الجداول وهي بتتغير.', 'hero') + '</div>' +
    '<div class="grow"><div class="eyebrow">Database · Practical · العملي</div>' +
    '<h1 dir="rtl" lang="ar"><span class="heroLine">عملي الداتا بيز</span>' +
    '<span class="heroLine">اكتب <bdi dir="ltr">SQL</bdi> وشغّله هنا</span></h1>' +
    '<p dir="rtl" lang="ar">مسائل بنفس سطمبة الامتحان وشيت المراجعة (DDL و DML و Transactions) على SQL Server. ' +
    'اكتب الكود، دوس «شغّل»، وبعدين «تحقق» عشان تعرف حلك صح ولا لأ. تقدمك بيتحفظ في المتصفح.</p>' +
    '<div class="countdown" dir="rtl" lang="ar"><span class="liveDot" aria-hidden="true"></span>' +
    'العملي متاح لمدة محدودة — فاضل <b data-practical-countdown>…</b></div>' +
    '<div class="progressLine" dir="rtl" lang="ar"><b>' + solved + ' / ' + total + '</b> مسألة اتحلت</div>' +
    '<div class="track" role="progressbar" aria-valuemin="0" aria-valuemax="' + total + '" aria-valuenow="' + solved + '" aria-label="تقدم حل المسائل">' +
    '<b style="width:' + Math.round(solved * 100 / total) + '%"></b></div>' +
    '<div class="pair spaced"><a class="btn primary" href="#practical/exam" dir="rtl" lang="ar">نموذج امتحان مؤقت (20 دقيقة)</a>' +
    '<a class="btn" href="#practical/free" dir="rtl" lang="ar">جرّب بنفسك — ملعب حر</a></div>' +
    '</div></section>' +
    GROUPS.map(g => '<div class="barhead"><h2 dir="rtl" lang="ar">' + escP(g.title) + '</h2>' +
      '<span class="muted" dir="ltr">' + escP(g.en) + '</span></div>' +
      '<div class="probGrid">' + PROBLEMS.filter(p => p.group === g.id).map(p => problemCard(p, st)).join('') + '</div>').join('') +
    '<section class="panel spaced"><h3 dir="rtl" lang="ar">ازاي تذاكر من هنا؟</h3>' +
    '<p dir="rtl" lang="ar">غطّي الحل، اكتب الكود بإيدك وشغّله، وبعدين اتحقق. لو طلع Error اقرا الرسالة كويس — غالبًا بتقولك المشكلة فين بالظبط. ' +
    'المحرك هنا بيحاكي SQL Server في الأوامر اللي في الشيت؛ في البيت جرّب نفس الكود على SSMS.</p></section>';
}

function renderProblem(main, problem, helpers, opts) {
  opts = opts || {};
  const st = loadState();
  const idx = PROBLEMS.indexOf(problem);
  const next = PROBLEMS[idx + 1];
  const savedCode = st.code[problem.id];
  const code = savedCode !== undefined ? savedCode : (problem.starter || '');
  const solved = st.solved.includes(problem.id);
  main.innerHTML =
    '<div class="crumb"><a href="#practical" dir="rtl" lang="ar">العملي</a><span aria-hidden="true">›</span>' +
    '<span dir="rtl" lang="ar">' + escP(problem.title) + '</span>' +
    '<span class="countdownMini" dir="rtl" lang="ar">فاضل <b data-practical-countdown>…</b></span></div>' +
    '<section class="panel practicalProblem">' +
    '<div class="line"><span class="badge" dir="rtl" lang="ar">' + problem.marks + ' درجات · ' + escP(problem.level) + '</span>' +
    (solved ? '<span class="badge doneBadge" dir="rtl" lang="ar">✓ اتحلت قبل كده</span>' : '') +
    (opts.exam ? '<span class="badge examTimer" dir="rtl" lang="ar">الوقت: <b data-exam-timer>20:00</b></span>' : '') + '</div>' +
    '<div class="probTop"><div class="grow">' +
    '<h1 class="probH" dir="rtl" lang="ar">' + escP(problem.title) + '</h1>' +
    '<div class="probPrompt" dir="rtl" lang="ar">' + escP(problem.prompt).replaceAll('\n', '<br>') + '</div></div>' +
    umaruHTML() + '</div>' +
    '<details class="seedBox"><summary dir="rtl" lang="ar">الجداول الجاهزة في المسألة دي</summary>' +
    '<div data-seed-preview><p class="muted" dir="rtl" lang="ar">بنجهّز الجداول…</p></div></details>' +
    editorHTML(problem.id, code, 'اكتب كود SQL هنا') +
    '<div class="pair spaced practicalActions">' +
    '<button class="btn primary" data-run dir="rtl" lang="ar">▶ شغّل</button>' +
    '<button class="btn" data-check dir="rtl" lang="ar">' + (opts.exam ? 'سلّم واتحقق' : '✓ تحقق من الحل') + '</button>' +
    '<button class="btn" data-reset-db dir="rtl" lang="ar">إعادة تعيين الجداول</button>' +
    '<button class="btn" data-reset dir="rtl" lang="ar">ابدأ من الأول</button>' +
    '<button class="btn soft jumpViz" data-jump-viz dir="rtl" lang="ar">شوف شكل الجداول والـAttributes ↓</button>' +
    (next && !opts.exam ? '<a class="btn soft" href="#practical/' + next.id + '" dir="rtl" lang="ar">المسألة اللي بعدها ‹</a>' : '') +
    '</div>' +
    '<p class="sessionNote" dir="rtl" lang="ar">الداتابيز بتفضل عايشة بين كل تشغيلة والتانية: اعمل INSERT وشغّل تاني هتلاقي بياناتك لسه موجودة، حتى لو قفلت الصفحة وفتحتها. «تحقق» بس هو اللي بيجرّب على نسخة نضيفة عشان التصحيح يبقى عادل، و«إعادة تعيين الجداول» بترجع كل حاجة لبداية المسألة.</p>' +
    '<div data-output aria-live="polite"></div>' +
    '<section class="dbViz" id="db-viz" aria-label="شكل الداتابيز والجداول Attributes"><div class="dbVizHead">' +
    '<div class="grow"><h3 dir="rtl" lang="ar">شكل الداتابيز والجداول — <bdi dir="ltr">Attributes</bdi></h3>' +
    '<p class="muted" dir="rtl" lang="ar">كل جدول هتعمله وكل صف هتدخّله هيبان هنا بصفاته كاملة، والجديد بيتلوّن أخضر والمعدّل أصفر والمحذوف بيبان مشطوب. بعد ما تدوس «شغّل» الصفحة هتنزل هنا لوحدها.</p></div></div>' +
    '<div data-viz>' + vizHTML({ tables: {} }, null, []) + '</div></section>' +
    '<details class="hintBox"><summary dir="rtl" lang="ar">تلميح</summary><p dir="rtl" lang="ar">' + escP(problem.hint) + '</p></details>' +
    '<div class="solutionBox"><button class="btn" data-solution dir="rtl" lang="ar">شوف الحل النموذجي</button>' +
    '<div data-solution-body hidden><pre dir="ltr"><code>' + escP(problem.solution) + '</code></pre>' +
    '<p dir="rtl" lang="ar">' + escP(problem.explain) + '</p>' +
    '<button class="btn soft" data-copy-solution dir="rtl" lang="ar">جرّب الحل ده في المحرر</button></div></div>' +
    '</section>';

  const out = main.querySelector('[data-output]');
  const ta = wireEditor(main, () => run(false));
  ta.addEventListener('input', () => { const s = loadState(); s.code[problem.id] = ta.value; saveState(s); const g = main.querySelector('.gutter'); if (g) g.querySelectorAll('.errLine').forEach(e => e.classList.remove('errLine')); });

  seedPreviewHTML(problem.seed).then(html => {
    const box = main.querySelector('[data-seed-preview]');
    if (box) box.innerHTML = html;
  }).catch(() => {
    const box = main.querySelector('[data-seed-preview]');
    if (box) box.innerHTML = ENGINE_FAIL;
  });

  const vizBox = main.querySelector('[data-viz]');
  const umaruCap = main.querySelector('[data-umaru-caption]');
  let sessionDb = null, busy = false;
  async function ensureSession() {
    if (sessionDb) return sessionDb;
    const saved = loadSessionBytes(problem.id);
    try { sessionDb = await freshDb(problem.seed, saved || undefined); }
    catch (e) { clearSessionBytes(problem.id); sessionDb = await freshDb(problem.seed); return sessionDb; }
    if (saved) {
      // Restored session: attributes come from the saved registry; older
      // sessions without one fall back to the seed DDL attributes.
      sessionDb.schemaRegistry = loadSchemaRegistry(problem.id) || buildSchemaRegistry(problem.seed);
    }
    return sessionDb;
  }
  function showViz(snap, diff, summary, caption) {
    if (vizBox) vizBox.innerHTML = vizHTML(snap, diff, summary);
    if (umaruCap && caption) umaruCap.textContent = caption;
  }
  const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  function scrollToViz() {
    // حازم asked: after Run the page goes down to the tables by itself.
    // Land on the changed/new table card (its Attributes are right there),
    // otherwise on the panel itself. Never called on error.
    const panel = main.querySelector('.dbViz');
    if (!panel) return;
    let changed = null;
    try { changed = panel.querySelector('.dbCard.tableNew, .dbCard:has(.rowNew), .dbCard:has(.rowUpdated), .dbCard:has(.rowDeleted)'); } catch (e) {}
    const target = changed || panel;
    target.classList.remove('vizFlash');
    void target.offsetWidth;
    target.classList.add('vizFlash');
    setTimeout(() => target.classList.remove('vizFlash'), 1800);
    const top = target.getBoundingClientRect().top + window.scrollY - 96;
    window.scrollTo({ top: Math.max(0, top), behavior: reducedMotion() ? 'auto' : 'smooth' });
    // Some browsers/headless shells drop smooth scrolls; if we are still far
    // from the panel shortly after, land there instantly instead of not at all.
    setTimeout(() => {
      const now = target.getBoundingClientRect().top;
      if (now > window.innerHeight || now < 0)
        window.scrollTo({ top: Math.max(0, target.getBoundingClientRect().top + window.scrollY - 96), behavior: 'auto' });
    }, 750);
  }
  const jumpBtn = main.querySelector('[data-jump-viz]');
  if (jumpBtn) jumpBtn.onclick = () => scrollToViz();
  ensureSession().then(db => showViz(snapshotDb(db), null, [],
    loadSessionBytes(problem.id) ? 'رجعتلك الداتابيز زي ما سيبتها بالظبط. كمّل من هنا!' : undefined))
    .catch(() => { if (vizBox) vizBox.innerHTML = ENGINE_FAIL; });

  async function run(withCheck) {
    if (busy) return;
    busy = true;
    const code = ta.value;
    out.innerHTML = '<p class="muted" dir="rtl" lang="ar">بيشغّل…</p>';
    try {
      let db, before;
      if (withCheck) {
        // Grading is deterministic: fresh seeded DB + the student's full code.
        // Afterwards that DB becomes the session, so the viz shows exactly
        // what was graded and later runs keep building on it.
        const prev = await ensureSession().catch(() => null);
        before = prev ? snapshotDb(prev) : { tables: {} };
        if (sessionDb) { try { sessionDb.close(); } catch (e) {} sessionDb = null; }
        db = await freshDb(problem.seed);
        sessionDb = db;
      } else {
        db = await ensureSession();
        before = snapshotDb(db);
      }
      const result = runScript(db, code);
      let html = resultsHTML(result);
      if (result.tranDepth > 0 && !result.hasError)
        html += '<p class="runNote" dir="rtl" lang="ar">خد بالك: فيه Transaction لسه مفتوحة (@@TRANCOUNT = ' +
          result.tranDepth + ') — اقفلها بـ COMMIT أو ROLLBACK.</p>';
      const after = snapshotDb(db);
      const diff = diffSnapshots(before, after);
      const summary = summarizeRun(code, diff, result);
      if (withCheck) summary.unshift('التحقق اتعمل على نسخة نضيفة من جداول المسألة، ودي حالتها بعد كودك');
      let caption;
      if (result.hasError) caption = 'أوبس، فيه Error — حددتلك السطر بالأحمر، صلّحه وشغّل تاني.';
      else if (diff.created.length) caption = 'الله! الجدول اتعمل وبان قدامك. جرّب تدخّل فيه بيانات.';
      else if (Object.values(diff.tables).some(t => t.inserted.length)) caption = 'الصفوف دخلت وفضلت موجودة. شغّل تاني وهتلاقيها لسه هنا.';
      else if (Object.values(diff.tables).some(t => t.updated.length)) caption = 'اتعدّلت وبانت بالأصفر. شايف الخلية اللي اتغيرت؟';
      else caption = 'تمام، اتنفذ. بص على الجداول تحت وشوف الحالة.';
      if (withCheck) {
        const st2 = loadState();
        st2.attempts[problem.id] = (st2.attempts[problem.id] || 0) + 1;
        const verdict = checkProblem(db, problem, code, result);
        if (verdict.pass) {
          if (!st2.solved.includes(problem.id)) st2.solved.push(problem.id);
          html += '<div class="verdict pass" dir="rtl" lang="ar"><b>صح! أحسنت.</b> ' +
            escP(anyaCaption(st2.solved.length, PROBLEMS.length)) +
            (opts.exam ? ' <b>درجتك: 10 / 10</b>' : '') + '</div>';
          caption = 'صح مية مية! الجداول تحت هي دليل الحل بتاعك.';
          setTimeout(() => confetti(main.querySelector('.practicalProblem')), 50);
        } else {
          html += '<div class="verdict fail" dir="rtl" lang="ar"><b>لسه مش مظبوط:</b><ul>' +
            verdict.fails.map(f => '<li>' + escP(f) + '</li>').join('') + '</ul>' +
            (opts.exam ? '<b>درجتك دلوقتي: ' + examScore(db, problem, code, result) + ' / 10</b> — صلّح وسلّم تاني.' : 'جرّب تاني، وبص على التلميح لو عطلت.') + '</div>';
        }
        saveState(st2);
      }
      out.innerHTML = html;
      showViz(after, diff, summary, caption);
      if (result.tranDepth === 0) saveSessionBytes(problem.id, db);
      if (result.hasError) markEditorError(main, ta, result, code);
      else requestAnimationFrame(() => scrollToViz());
    } catch (e) {
      out.innerHTML = ENGINE_FAIL;
    }
    busy = false;
  }
  main.querySelector('[data-run]').onclick = () => run(false);
  main.querySelector('[data-check]').onclick = () => run(true);
  async function resetDb() {
    clearSessionBytes(problem.id);
    if (sessionDb) { try { sessionDb.close(); } catch (e) {} sessionDb = null; }
    try {
      const db = await ensureSession();
      showViz(snapshotDb(db), null, ['رجعنا جداول المسألة لبدايتها زي ما كانت'],
        'نضّفنا كل حاجة ورجعنا للبداية. يلا من جديد!');
    } catch (e) { if (vizBox) vizBox.innerHTML = ENGINE_FAIL; }
  }
  main.querySelector('[data-reset-db]').onclick = resetDb;
  main.querySelector('[data-reset]').onclick = async () => {
    ta.value = problem.starter || '';
    const s = loadState(); delete s.code[problem.id]; saveState(s);
    ta.dispatchEvent(new Event('input'));
    out.innerHTML = '';
    await resetDb();
    ta.focus();
  };
  main.querySelector('[data-solution]').onclick = e => {
    const body = main.querySelector('[data-solution-body]');
    body.hidden = !body.hidden;
    e.currentTarget.textContent = body.hidden ? 'شوف الحل النموذجي' : 'اخفي الحل';
  };
  main.querySelector('[data-copy-solution]').onclick = () => {
    ta.value = problem.solution;
    ta.dispatchEvent(new Event('input'));
    ta.focus();
  };

  if (opts.exam) startExamTimer(main, () => run(true));
  return ta;
}

// Rough split of the 10 marks: Q1 = schema/DDL half, Q2 = data + select half.
function examScore(db, problem, code, run) {
  const c = problem.check || {};
  const q1 = checkProblem(db, { check: { schema: c.schema, codeMust: (c.codeMust || []).filter(r => /IDENTITY|CHECK/.test(r)) } }, code, run);
  const q2 = checkProblem(db, { check: { queries: c.queries, lastSelect: c.lastSelect } }, code, run);
  return (q1.pass ? 5 : 0) + (q2.pass ? 5 : 0);
}
let examTimerId = null;
function startExamTimer(main, onTimeUp) {
  clearInterval(examTimerId);
  let left = 20 * 60;
  const el = () => main.querySelector('[data-exam-timer]');
  examTimerId = setInterval(() => {
    if (!el()) { clearInterval(examTimerId); return; }
    left--;
    const mm = String(Math.floor(left / 60)).padStart(2, '0'), ss = String(left % 60).padStart(2, '0');
    el().textContent = mm + ':' + ss;
    if (left <= 60) el().parentElement.classList.add('timerLow');
    if (left <= 0) { clearInterval(examTimerId); onTimeUp(); }
  }, 1000);
}

function renderFree(main, helpers) {
  const st = loadState();
  const fake = {
    id: 'free', title: 'جرّب بنفسك — ملعب حر', marks: 0, level: 'حر',
    prompt: 'دي داتابيز UniversityDB جاهزة بجدولي Departments و Students، وكمان جدول Accounts. جرّب أي أوامر من الشيت: INSERT و UPDATE و DELETE و Transactions… البيانات بتفضل موجودة بين التشغيلات لحد ما تعمل إعادة تعيين.',
    seed: FREE_SEED, starter: 'SELECT * FROM Students;\n',
    hint: 'جرّب مثلًا: SELECT @@TRANCOUNT; أو ابدأ Transaction وامسح واعمل ROLLBACK.',
    solution: 'SELECT Name, GPA FROM Students WHERE GPA > 3 ORDER BY GPA DESC;',
    explain: 'الملعب الحر ملوش تحقق — العب براحتك.',
    check: {}
  };
  renderProblem(main, fake, helpers, {});
  const checkBtn = main.querySelector('[data-check]');
  if (checkBtn) checkBtn.remove();
}

function render(main, sub, helpers) {
  clearInterval(examTimerId);
  if (!sub) return renderList(main, helpers);
  if (sub === 'free') return renderFree(main, helpers);
  if (sub === 'exam') {
    const p = PROBLEMS.find(x => x.id === 'exam-doctors');
    return renderProblem(main, p, helpers, { exam: true });
  }
  const p = PROBLEMS.find(x => x.id === sub);
  if (p) return renderProblem(main, p, helpers, {});
  return renderList(main, helpers);
}

const api = { render, PROBLEMS, GROUPS, translate, splitStatements, splitStatementsWithLines, runScript, checkProblem, friendlyError, tableMeta, snapshotDb, diffSnapshots, summarizeRun, FREE_SEED, applySchemaStatement, buildSchemaRegistry, parseCreateTable, schemaHTML, vizHTML, ghostSchemaHTML };
if (typeof module !== 'undefined' && module.exports) module.exports = api;
root.Practical = api;
})(typeof window !== 'undefined' ? window : globalThis);
