// Automated tests for the Database practical (العملي).
// Every model solution must run through the T-SQL->SQLite translator and pass
// its auto-check; empty code and a wrong statement must FAIL every check.
// Runs on node:sqlite (same SQLite engine family as the browser's sql.js).
// Usage: node tools/test-practical.mjs
import { DatabaseSync } from 'node:sqlite';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const P = require('../practical.js');

function adapter() {
  const db = new DatabaseSync(':memory:');
  db.exec('PRAGMA foreign_keys = ON');
  let modified = 0;
  return {
    exec(sql) {
      const stmt = db.prepare(sql);
      if (stmt.columns().length) {
        const rows = stmt.all();
        const columns = stmt.columns().map(c => c.name);
        return [{ columns, values: rows.map(r => columns.map(c => r[c])) }];
      }
      modified = Number(stmt.run().changes);
      return [];
    },
    rowsModified: () => modified,
    close: () => db.close()
  };
}

let pass = 0, fail = 0;
const failures = [];
function expect(cond, label) {
  if (cond) pass++;
  else { fail++; failures.push(label); }
}
function runProblem(problem, code) {
  const db = adapter();
  if (problem.seed) {
    const seedRun = P.runScript(db, problem.seed);
    expect(!seedRun.hasError, problem.id + ': seed runs clean');
  }
  const run = P.runScript(db, code);
  const verdict = P.checkProblem(db, problem, code, run);
  db.close();
  return { run, verdict };
}

console.log('Problems:', P.PROBLEMS.length,
  Object.fromEntries(P.GROUPS.map(g => [g.id, P.PROBLEMS.filter(p => p.group === g.id).length])));

for (const p of P.PROBLEMS) {
  const sol = runProblem(p, p.solution);
  expect(!sol.run.hasError, p.id + ': model solution runs without error' +
    (sol.run.hasError ? ' -> ' + JSON.stringify(sol.run.results.filter(r => r.type === 'error')) : ''));
  expect(sol.verdict.pass, p.id + ': model solution passes check -> ' + sol.verdict.fails.join(' | '));

  const empty = runProblem(p, '');
  expect(!empty.verdict.pass, p.id + ': empty code fails check');

  const wrong = runProblem(p, 'SELECT 1;');
  expect(!wrong.verdict.pass, p.id + ': wrong code (SELECT 1) fails check');
}

// Translator unit checks for the taught subset
const units = [
  ["CREATE DATABASE UniversityDB", r => !!r.noop],
  ["USE UniversityDB", r => !!r.noop],
  ["SELECT TOP 3 Name FROM Students ORDER BY GPA DESC", r => /LIMIT 3$/.test(r.sql)],
  ["SELECT @@TRANCOUNT", r => r.sql === 'SELECT 0'],
  ["ALTER TABLE Students ADD Phone NVARCHAR(20)", r => /ADD Phone TEXT/.test(r.sql)],
  ["EXEC sp_help 'Students'", r => /PRAGMA table_info/.test(r.sql)],
  ["EXEC sp_rename 'Students.Name', 'FullName', 'COLUMN'", r => /RENAME COLUMN "Name" TO "FullName"/.test(r.sql)],
  ["TRUNCATE TABLE Students", r => /DELETE FROM "Students"/.test(r.sql)],
  ["SAVE TRANSACTION AfterOmar", r => /SAVEPOINT "AfterOmar"/.test(r.sql)],
  ["ROLLBACK TRANSACTION AfterOmar", r => /ROLLBACK TO "AfterOmar"/.test(r.sql)],
  ["SELECT LEN(Name), ISNULL(Email, N'none'), GETDATE() FROM Students",
    r => /LENGTH\(Name\)/.test(r.sql) && /IFNULL\(Email/.test(r.sql) && /datetime\('now'/.test(r.sql)],
  ["CREATE TABLE T (ID INT IDENTITY(1,1) PRIMARY KEY, N NVARCHAR(50) DEFAULT N'Cairo', B BIT DEFAULT 1, D DATE DEFAULT GETDATE())",
    r => /INTEGER PRIMARY KEY AUTOINCREMENT/.test(r.sql) && /DEFAULT 'Cairo'/.test(r.sql) && /DEFAULT \(datetime/.test(r.sql)]
];
for (const [sql, ok] of units) {
  const r = P.translate(sql, { tranDepth: sql.includes('ROLLBACK') ? 1 : 0 });
  expect(ok(r), 'translate: ' + sql + ' -> ' + JSON.stringify(r));
}
expect(P.splitStatements("INSERT INTO T VALUES ('a;b'); GO\nSELECT 1; -- comment;\nSELECT 2").length === 3,
  'split: semicolons inside strings/comments and GO handled');
expect(/الجدول/.test(P.friendlyError('no such table: Foo').hint), 'friendly error: no such table (Arabic)');
expect(/UNIQUE/.test(P.friendlyError('UNIQUE constraint failed: Students.Email').hint), 'friendly error: unique');
expect(/CHECK/.test(P.friendlyError('CHECK constraint failed: Salary >= 5000').hint), 'friendly error: check');
expect(/Foreign Key/.test(P.friendlyError('FOREIGN KEY constraint failed').hint), 'friendly error: fk');

// Free-play seed must run clean
{
  const db = adapter();
  const run = P.runScript(db, P.FREE_SEED);
  expect(!run.hasError, 'free-play seed runs clean');
  const q = P.runScript(db, 'SELECT @@TRANCOUNT; SELECT COUNT(*) FROM Students;');
  expect(!q.hasError && q.results[1].values[0][0] === 6, 'free-play: @@TRANCOUNT + count');
  db.close();
}

console.log(`\n${pass} passed, ${fail} failed`);
if (failures.length) { console.log(failures.map(f => 'FAIL ' + f).join('\n')); process.exit(1); }
