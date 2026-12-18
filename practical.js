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

function splitStatements(code) {
  // Split on semicolons / GO lines, respecting strings and comments.
  const out = [];
  let cur = '', i = 0;
  const src = String(code || '');
  while (i < src.length) {
    const c = src[i];
    if (c === '-' && src[i + 1] === '-') { const e = src.indexOf('\n', i); const end = e < 0 ? src.length : e; cur += src.slice(i, end); i = end; continue; }
    if (c === '/' && src[i + 1] === '*') { const e = src.indexOf('*/', i + 2); const end = e < 0 ? src.length : e + 2; cur += src.slice(i, end); i = end; continue; }
    if (c === "'") { let j = i + 1; while (j < src.length) { if (src[j] === "'") { if (src[j + 1] === "'") { j += 2; continue; } j++; break; } j++; } cur += src.slice(i, j); i = j; continue; }
    if (c === ';') { if (cur.trim()) out.push(cur.trim()); cur = ''; i++; continue; }
    cur += c; i++;
  }
  if (cur.trim()) out.push(cur.trim());
  // GO batch separators + BEGIN/END TRY/CATCH markers become own statements
  const final = [];
  for (const st of out) {
    for (const part of st.split(/^\s*GO\s*$/gim)) {
      const p = part.trim();
      if (!p) continue;
      const m = p.match(/^(BEGIN\s+TRY|END\s+TRY|BEGIN\s+CATCH|END\s+CATCH)\b\s*([\s\S]*)$/i);
      if (m && m[2].trim()) { final.push(m[1].replace(/\s+/g, ' ').toUpperCase()); final.push(m[2].trim()); }
      else final.push(p);
    }
  }
  return final;
}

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
  else if (/syntax error/i.test(m)) hint = 'غلطة في صياغة الأمر (Syntax). راجع الفواصل والأقواس وعلامات التنصيص حوالين النصوص.';
  else if (/has (\d+) columns but (\d+) values/i.test(m)) hint = 'عدد القيم مش قد عدد الأعمدة. اكتب أسماء الأعمدة بعد اسم الجدول، ومتكتبش قيمة لعمود الـ IDENTITY.';
  else if (/datatype mismatch/i.test(m)) hint = 'نوع القيمة مش مناسب للعمود.';
  return { raw: m, hint: hint || 'اقرا رسالة الخطأ كويس — غالبًا بتقولك المشكلة فين بالظبط.' };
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
    return {
      columns: cols[0].values.map(r => ({ name: r[1], type: r[2], notnull: r[3], dflt: r[4], pk: r[5] })),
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
  let tranDepth = 0, lastError = '', inTry = false, inCatch = false, skipToCatch = false;
  const stmts = splitStatements(code);
  for (const stmt of stmts) {
    const up = stmt.replace(/\s+/g, ' ').trim().toUpperCase();
    if (up === 'BEGIN TRY') { inTry = true; continue; }
    if (up === 'END TRY') { inTry = false; continue; }
    if (up === 'BEGIN CATCH') { inCatch = true; if (!skipToCatch) { /* no error happened: skip catch body */ skipToCatch = 'skip-catch'; } continue; }
    if (up === 'END CATCH') { inCatch = false; skipToCatch = false; continue; }
    if (skipToCatch === true && !inCatch) continue;          // error in TRY: jump to CATCH
    if (skipToCatch === 'skip-catch' && inCatch) continue;    // no error: skip CATCH body

    const t = translate(stmt, { tranDepth, lastError });
    if (t.error) {
      results.push({ stmt, type: 'error', caught: inTry, error: friendlyError(t.error) });
      lastError = t.error;
      if (inTry) { skipToCatch = true; continue; }
      if (!opts.continueOnError) break; else continue;
    }
    if (t.noop !== undefined) {
      if (t.noop) results.push({ stmt, type: 'msg', text: t.noop });
      if (/^\s*BEGIN\s+(TRAN|TRANSACTION)\b/i.test(stmt)) tranDepth++;
      if (/^\s*COMMIT\b/i.test(stmt) && tranDepth > 1) tranDepth--;
      continue;
    }
    try {
      const sql = fixPositionalInsert(db, t.sql);
      const tables = db.exec(sql);
      if (t.after) { try { db.exec(t.after); } catch (e) { /* sqlite_sequence may not exist yet */ } }
      if (t.tran === 'begin') tranDepth = 1;
      if (t.tran === 'commit' || t.tran === 'rollback') tranDepth = 0;
      if (tables.length) {
        for (const tb of tables) results.push({ stmt, type: 'table', columns: tb.columns, values: tb.values, note: t.note });
      } else {
        results.push({ stmt, type: 'ok', rows: db.rowsModified ? db.rowsModified() : null, note: t.note });
      }
    } catch (e) {
      const fe = friendlyError(e.message);
      results.push({ stmt, type: 'error', caught: inTry, error: fe });
      lastError = e.message;
      if (inTry) { skipToCatch = true; continue; }
      if (!opts.continueOnError) break;
    }
  }
  return { results, tranDepth, hasError: results.some(r => r.type === 'error' && !r.caught) };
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
function adapter(SQL) {
  const db = new SQL.Database();
  db.exec('PRAGMA foreign_keys = ON');
  return {
    exec: sql => db.exec(sql),
    rowsModified: () => db.getRowsModified(),
    close: () => db.close()
  };
}
async function freshDb(seed) {
  const SQL = await loadEngine();
  const db = adapter(SQL);
  if (seed) runScript(db, seed);
  return db;
}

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
    '<img src="' + ANYA_IMG + '" alt="أنيا، بنت أنمي بشعر وردي بتشجعك تذاكر" width="440" height="440" loading="lazy">' +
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
    if (r.caught) return '<div class="runNote caughtError" dir="rtl" lang="ar"><b>حصل Error واتمسك في الـ CATCH:</b> ' +
      escP(r.error.hint) + '<code dir="ltr">' + escP(r.error.raw) + '</code></div>';
    return '<div class="runError" dir="rtl" lang="ar"><b>طلع Error:</b> ' + escP(r.error.hint) +
      '<code dir="ltr">' + escP(r.error.raw) + '</code></div>';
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

async function seedPreviewHTML(seed) {
  if (!seed) return '<p class="muted" dir="rtl" lang="ar">مفيش جداول جاهزة — إنت اللي هتعمل كل حاجة من الصفر.</p>';
  const db = await freshDb(seed);
  try {
    const tables = db.exec("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name");
    if (!tables.length) return '';
    return tables[0].values.map(([name]) => {
      const meta = tableMeta(db, name);
      const rows = db.exec('SELECT * FROM "' + name + '" LIMIT 8');
      const cols = meta.columns.map(c => c.name + (c.pk ? ' (PK)' : '')).join(' · ');
      const body = rows.length ? rows[0].values.map(r =>
        '<tr>' + r.map(v => '<td>' + (v === null ? '<span class="nullVal">NULL</span>' : escP(v)) + '</td>').join('') + '</tr>').join('') : '';
      const head = rows.length ? rows[0].columns.map(c => '<th>' + escP(c) + '</th>').join('') : '';
      return '<div class="seedTable"><div class="vizRelName" dir="ltr">' + escP(name) + '</div>' +
        '<p class="muted seedCols" dir="ltr">' + escP(cols) + '</p>' +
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
    '<section class="practicalHero panel">' + anyaHTML(solved, total) +
    '<div class="grow"><div class="eyebrow">Database · Practical · العملي</div>' +
    '<h1 dir="rtl" lang="ar">عملي الداتا بيز — اكتب SQL وشغّله هنا</h1>' +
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
    '<h1 class="probH" dir="rtl" lang="ar">' + escP(problem.title) + '</h1>' +
    '<div class="probPrompt" dir="rtl" lang="ar">' + escP(problem.prompt).replaceAll('\n', '<br>') + '</div>' +
    '<details class="seedBox"><summary dir="rtl" lang="ar">الجداول الجاهزة في المسألة دي</summary>' +
    '<div data-seed-preview><p class="muted" dir="rtl" lang="ar">بنجهّز الجداول…</p></div></details>' +
    editorHTML(problem.id, code, 'اكتب كود SQL هنا') +
    '<div class="pair spaced practicalActions">' +
    '<button class="btn primary" data-run dir="rtl" lang="ar">▶ شغّل</button>' +
    '<button class="btn" data-check dir="rtl" lang="ar">' + (opts.exam ? 'سلّم واتحقق' : '✓ تحقق من الحل') + '</button>' +
    '<button class="btn" data-reset dir="rtl" lang="ar">ابدأ من الأول</button>' +
    (next && !opts.exam ? '<a class="btn soft" href="#practical/' + next.id + '" dir="rtl" lang="ar">المسألة اللي بعدها ‹</a>' : '') +
    '</div>' +
    '<div data-output aria-live="polite"></div>' +
    '<details class="hintBox"><summary dir="rtl" lang="ar">تلميح</summary><p dir="rtl" lang="ar">' + escP(problem.hint) + '</p></details>' +
    '<div class="solutionBox"><button class="btn" data-solution dir="rtl" lang="ar">شوف الحل النموذجي</button>' +
    '<div data-solution-body hidden><pre dir="ltr"><code>' + escP(problem.solution) + '</code></pre>' +
    '<p dir="rtl" lang="ar">' + escP(problem.explain) + '</p>' +
    '<button class="btn soft" data-copy-solution dir="rtl" lang="ar">جرّب الحل ده في المحرر</button></div></div>' +
    '</section>';

  const out = main.querySelector('[data-output]');
  const ta = wireEditor(main, () => run(false));
  ta.addEventListener('input', () => { const s = loadState(); s.code[problem.id] = ta.value; saveState(s); });

  seedPreviewHTML(problem.seed).then(html => {
    const box = main.querySelector('[data-seed-preview]');
    if (box) box.innerHTML = html;
  }).catch(() => {
    const box = main.querySelector('[data-seed-preview]');
    if (box) box.innerHTML = ENGINE_FAIL;
  });

  let busy = false;
  async function run(withCheck) {
    if (busy) return;
    busy = true;
    out.innerHTML = '<p class="muted" dir="rtl" lang="ar">بيشغّل…</p>';
    try {
      const db = await freshDb(problem.seed);
      try {
        const result = runScript(db, ta.value);
        let html = resultsHTML(result);
        if (result.tranDepth > 0 && !result.hasError)
          html += '<p class="runNote" dir="rtl" lang="ar">خد بالك: فيه Transaction لسه مفتوحة (@@TRANCOUNT = ' +
            result.tranDepth + ') — اقفلها بـ COMMIT أو ROLLBACK.</p>';
        if (withCheck) {
          const s = loadState();
          s.attempts[problem.id] = (s.attempts[problem.id] || 0) + 1;
          const verdict = checkProblem(db, problem, ta.value, result);
          if (verdict.pass) {
            if (!s.solved.includes(problem.id)) s.solved.push(problem.id);
            html += '<div class="verdict pass" dir="rtl" lang="ar"><b>صح! أحسنت.</b> ' +
              escP(anyaCaption(s.solved.length, PROBLEMS.length)) +
              (opts.exam ? ' <b>درجتك: 10 / 10</b>' : '') + '</div>';
            setTimeout(() => confetti(main.querySelector('.practicalProblem')), 50);
          } else {
            html += '<div class="verdict fail" dir="rtl" lang="ar"><b>لسه مش مظبوط:</b><ul>' +
              verdict.fails.map(f => '<li>' + escP(f) + '</li>').join('') + '</ul>' +
              (opts.exam ? '<b>درجتك دلوقتي: ' + examScore(db, problem, ta.value, result) + ' / 10</b> — صلّح وسلّم تاني.' : 'جرّب تاني، وبص على التلميح لو عطلت.') + '</div>';
          }
          saveState(s);
        }
        out.innerHTML = html;
      } finally { db.close(); }
    } catch (e) {
      out.innerHTML = ENGINE_FAIL;
    }
    busy = false;
  }
  main.querySelector('[data-run]').onclick = () => run(false);
  main.querySelector('[data-check]').onclick = () => run(true);
  main.querySelector('[data-reset]').onclick = () => {
    ta.value = problem.starter || '';
    const s = loadState(); delete s.code[problem.id]; saveState(s);
    ta.dispatchEvent(new Event('input'));
    out.innerHTML = '';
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
    prompt: 'دي داتابيز UniversityDB جاهزة بجدولي Departments و Students، وكمان جدول Accounts. جرّب أي أوامر من الشيت: INSERT و UPDATE و DELETE و Transactions… كل تشغيلة بتبدأ من نسخة نضيفة.',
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

const api = { render, PROBLEMS, GROUPS, translate, splitStatements, runScript, checkProblem, friendlyError, tableMeta, FREE_SEED };
if (typeof module !== 'undefined' && module.exports) module.exports = api;
root.Practical = api;
})(typeof window !== 'undefined' ? window : globalThis);
