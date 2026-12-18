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


// ===== Live visualization: persistent session, diff, error lines =====
{
  // Persistent session: insert, run again on SAME db, data still there.
  const db = adapter();
  P.runScript(db, P.FREE_SEED);
  const before = P.snapshotDb(db);
  expect(!!before.tables.Students && before.tables.Students.rows.length === 6, 'viz: snapshot sees seeded Students (6 rows)');
  expect(before.tables.Students.columns.some(c => c.pk), 'viz: snapshot column PK badge data');
  expect(before.tables.Students.columns.some(c => c.fk), 'viz: snapshot column FK badge data');
  const r1 = P.runScript(db, "INSERT INTO Students (Name, GPA, DeptID) VALUES (N'Ziad', 3.9, 1);");
  expect(!r1.hasError, 'viz: insert runs');
  const after1 = P.snapshotDb(db);
  const d1 = P.diffSnapshots(before, after1);
  expect(d1.tables.Students.inserted.length === 1, 'viz: diff detects 1 inserted row');
  expect(P.summarizeRun('INSERT', d1, r1).some(x => /اتضاف 1 صف/.test(x)), 'viz: summary Arabic inserted');
  // second run on same session db: row persists
  const r2 = P.runScript(db, 'SELECT COUNT(*) FROM Students;');
  expect(r2.results[0].values[0][0] === 7, 'viz: data persists across runs in session (7 rows)');
  // update detection by PK
  const b2 = P.snapshotDb(db);
  P.runScript(db, "UPDATE Students SET GPA = 4.0 WHERE Name = N'Ziad';");
  const d2 = P.diffSnapshots(b2, P.snapshotDb(db));
  expect(d2.tables.Students.updated.length === 1 && d2.tables.Students.updated[0].changed.length === 1,
    'viz: diff detects updated row + changed cell');
  // delete detection
  const b3 = P.snapshotDb(db);
  P.runScript(db, "DELETE FROM Students WHERE Name = N'Ziad';");
  const d3 = P.diffSnapshots(b3, P.snapshotDb(db));
  expect(d3.tables.Students.deleted.length === 1, 'viz: diff detects deleted row');
  // create + drop table, added column
  const b4 = P.snapshotDb(db);
  P.runScript(db, 'CREATE TABLE Doctors (DoctorID INT IDENTITY(1,1) PRIMARY KEY, Name NVARCHAR(50) NOT NULL);');
  const d4 = P.diffSnapshots(b4, P.snapshotDb(db));
  expect(d4.created.includes('Doctors'), 'viz: diff detects created table');
  expect(P.summarizeRun('CREATE TABLE Doctors', d4, { tranDepth: 0 }).some(x => /اتعمل جدول جديد: Doctors/.test(x)),
    'viz: summary Arabic created table');
  const b5 = P.snapshotDb(db);
  P.runScript(db, 'ALTER TABLE Doctors ADD City NVARCHAR(30);');
  const d5 = P.diffSnapshots(b5, P.snapshotDb(db));
  expect(d5.tables.Doctors.addedColumns.includes('City'), 'viz: diff detects added column');
  const b6 = P.snapshotDb(db);
  P.runScript(db, 'DROP TABLE Doctors;');
  expect(P.diffSnapshots(b6, P.snapshotDb(db)).dropped.includes('Doctors'), 'viz: diff detects dropped table');
  // rollback: no net change, summary says so honestly
  const b7 = P.snapshotDb(db);
  const rb = P.runScript(db, 'BEGIN TRANSACTION; UPDATE Students SET GPA = 0; ROLLBACK;');
  const d7 = P.diffSnapshots(b7, P.snapshotDb(db));
  expect(!Object.keys(d7.tables).length, 'viz: rollback leaves no diff');
  expect(P.summarizeRun('BEGIN TRANSACTION; UPDATE Students SET GPA=0; ROLLBACK;', d7, rb)
    .some(x => /ROLLBACK/.test(x) && /اتلغى/.test(x)), 'viz: rollback summary honest');
  db.close();
}
{
  // Reset = fresh seeded db (what the Reset button does)
  const db = adapter();
  P.runScript(db, P.FREE_SEED);
  P.runScript(db, "INSERT INTO Students (Name, GPA, DeptID) VALUES (N'Tmp', 2.0, 1);");
  db.close();
  const fresh = adapter();
  P.runScript(fresh, P.FREE_SEED);
  expect(P.snapshotDb(fresh).tables.Students.rows.length === 6, 'viz: reset reseeds to original 6 rows');
  fresh.close();
}
{
  // Error line mapping: syntax, unknown table, constraint
  const db = adapter();
  P.runScript(db, P.FREE_SEED);
  const syn = P.runScript(db, 'SELECT * FROM Students;\nSELEC Name FROM Students;\nSELECT 1;');
  const synErr = syn.results.find(r => r.type === 'error');
  expect(!!synErr && synErr.line === 2, 'errline: syntax error on line 2 (got ' + (synErr && synErr.line) + ')');
  const unk = P.runScript(db, 'SELECT * FROM Students;\n\nSELECT * FROM Nope;');
  const unkErr = unk.results.find(r => r.type === 'error');
  expect(!!unkErr && unkErr.line === 3 && /Nope/.test(unkErr.error.hint), 'errline: unknown table line 3 + Arabic hint');
  const con = P.runScript(db, "INSERT INTO Departments (DeptID, DeptName) VALUES (1, N'Dup');");
  const conErr = con.results.find(r => r.type === 'error');
  expect(!!conErr && conErr.line === 1 && /UNIQUE|مكررة/.test(conErr.error.hint), 'errline: constraint violation line 1');
  const lines = P.splitStatementsWithLines('SELECT 1;\n-- c;\nSELECT 2');
  expect(lines.length === 2 && lines[1].line === 3, 'errline: splitter tracks lines through comments');
  db.close();
}

console.log(`\n${pass} passed, ${fail} failed`);
if (failures.length) { console.log(failures.map(f => 'FAIL ' + f).join('\n')); process.exit(1); }
