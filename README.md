# شرح · Semester One

Bilingual (English / Egyptian Arabic) study site for six first-semester courses:
Data Structures, Database Systems, Information Security, Logic Design,
Software Engineering, and Statistics & Probability. Static site, no build step —
open `index.html` or serve the folder; progress is saved in the browser.

## Structure

- `index.html` — shell; asset URLs carry `?v=` cache-busting hashes.
- `data.js` / `english.js` — Arabic / English lessons, question banks, sources.
- `slides.js` — GENERATED manifest + lazy loader (17KB): coverage counts
  and the resource index, derived from the data by
  `tools/build-manifest.py` (rerun it after editing any subject file;
  never hand-edit counts).
- `slides/<subject>.js` — per-subject slide-by-slide explanations and
  labs/problems resources (`ds`, `database`, `infosec`, `logic`, `se`,
  `stats`), loaded on demand only when opening that subject's
  slides/resource pages — home and subject pages render from the
  manifest alone. First search loads all subject files in the
  background for full-text slide results (lesson/resource-title
  results are instant from the manifest).
- `visuals.js` — data-driven diagrams/interactives (below), no libraries.
- `practical.js` — Database practical (العملي), lazy-loaded only on
  `#practical`: 30 runnable T-SQL problems in the stamp of the exam model +
  DDL/DML/Transactions revision sheet, an in-browser SQL editor with
  Run/Check, hints, model solutions, a timed mock exam and a free-play
  sandbox. A small T-SQL→SQLite translation layer runs the taught subset
  on sql.js (WASM, pinned CDN + SRI, ~705KB, fetched only on that page).
  The section is time-boxed: `PRACTICAL_END` at the top of `app.js`
  (2026-12-20 23:59 Africa/Cairo) — change that one date to extend it.
  The gate is client-side (static site): after the deadline the section
  locks and `practical.js` is never fetched. Tests:
  `node tools/test-practical.mjs` (every model solution must pass its
  check; empty/wrong code must fail).
- `app.js` — hash routing (`#subject/N`, `#lesson/ID`, `#slides/ID/N`,
  `#resource/ID`, `#quiz`, `#cards`), rendering, quizzes, flashcards.
- `style.css` — design system (light/dark, RTL Arabic blocks).
- `pdf/` — source lecture PDFs named by lesson id, linked per page (`#page=N`).

## Slide-by-slide layer

`slideDecks` (populated by the per-subject files in `slides/`) maps a lesson id to `{total, slides:[...]}` where
each slide is `{n, title, goal, explain, example, mistake, check:{q,hint,answer}}`:
detailed Egyptian-Arabic explanation (English terms as in exams), a worked
example/trace/code, a common mistake, and an exam-style check question.
The coverage counter shown in the UI is `slides.length / total`, so it is
honest by construction — a lesson only claims the slides actually written.

Pilot: Data Structures Lecture 1 (`0_4`, Classes, Pointers & ADTs) — 92/92 slides.
Data Structures is now complete: Lecture 2 Linked Lists (`0_3`) 148/148,
Lecture 3 Stacks (`0_0`) 123/123, Lecture 4 Queues (`0_2`) 103/103,
Lecture 5 Trees (`0_1`) 59/59 — 525 slides explained in the course.
Deck errors found along the way (broken code, wrong trace steps, missing
guards) are flagged in place with corrected C++, never silently copied.
Database Systems is now complete too: Ch.1 Parts 1–2 (`1_12` 42/42,
`1_11` 24/24), Ch.2 Parts 1–2 (`1_8` 51/51, `1_3` 35/35), Ch.3 ER model
(`1_10` 50/50), relational algebra (`1_2` 62/62), normalization
(`1_1` 44/44) and Ch.6 basic SQL (`1_9` 29/29) — 337 slides. SQL
examples were verified in SQLite (dialect differences noted), relational
algebra result sets and normalization closures/keys hand-verified, and
deck errors (wrong cardinalities, impossible dates, broken formulas)
flagged in place. Note: the Drive folder also contains an advanced-SQL
deck (Ch.7, 47 pp.) that has no lesson on the site yet; adding it needs
its PDF hosted in `pdf/` first.
Logic Design is complete too: Ch.1 Parts 1–3 (`3_8` 53/53, `3_7` 43/43,
`3_6` 46/46), Ch.2 Parts 1–2 (`3_5` 43/43, `3_4` 42/42), Ch.3 Parts 1–2
(`3_3` 40/40 K-maps, `3_0` 51/51 POS/don't-cares/NAND-NOR/parity) and
Ch.4 Parts 1–2 (`3_2` 46/46 adders/subtractors, `3_1` 45/45
comparator/decoder/encoder) — 409 slides. Canonical sequence is the
site-hosted PDFs in `pdf/` (Drive lacks Ch.3 and Ch.4 Part 1 decks);
every conversion, Boolean simplification, K-map grouping and circuit
table was brute-force verified, and deck errors (wrong overflow rule,
priority-encoder equations that don't encode priority, a K-map missing
three 1s, sum/product mix-ups) are flagged in place with corrections.
Note the decks contain no sequential circuits, multiplexers or binary
multiplier — nothing was invented for those topics.
Statistics & Probability is complete too: Lecture 1 sample spaces/events
(`5_8` 8/8), Lecture 2 counting/permutations/combinations (`5_7` 4/4),
Lecture 3 equally likely outcomes (`5_6` 8/8), Lecture 4 conditional
probability (`5_5` 6/6), Lecture 5 independence/total probability/Bayes
(`5_4` 17/17), Lecture 6 discrete random variables (`5_3` 9/9),
Lecture 7 continuous variables/density (`5_2` 14/14), Lecture 8 binomial
(`5_1` 12/12) and Lecture 9 exponential (`5_0` 13/13) — 91 slides.
All nine source PDFs are scanned handwritten notes with no extractable
text, so every page was rendered and read visually; every probability,
mean, variance and integral was verified computationally, and note
errors (density claimed ≤ 1, a missing minus sign in an exponential CDF,
wrong σ formula, arithmetic slips) are flagged in place with
corrections. A few pages are blank or heading-only in the notes; they are
explained honestly as wrap-up/practice pages, with no invented lecturer
content. The Drive folder has no Statistics labs/problems/exams, so its
resources section stays Planned rather than invented.

Software Engineering is complete too: Lecture 1 methodologies (`4_5` 27/27),
Lecture 2 Agile/Scrum/XP (`4_3` 21/21), Lecture 3 features & flow of work
(`4_4` 19/19), Lecture 4 software quality attributes (`4_0` 20/20),
Software Testing (`4_1` 30/30) and Lecture 6 enterprise implementation
(`4_2` 15/15) — 132 slides. The site's Testing PDF is byte-identical to the
Drive deck `Software Testing.pdf`; with Lectures 1–4 and 6 numbered in Drive
and no Lecture 5 file, it is almost certainly Lecture 5, though neither file
carries the number, so this stays "probable", not proven. The Drive Lecture 2
deck has 24 pages vs the site's canonical 21 — the extra Crystal Methods
pages (21–24) are flagged in the closing slide, not silently merged in.
Deck errors (principles all numbered 7, "Phase VI" for IV, DSDM name/typos,
V-model stages mislabeled "LEVEL 1", absolutist rollout claims) are flagged
in place; velocity/burndown, quality-metric and boundary-value numerics were
verified computationally.

Information Security is complete for all available material: Lecture 1
what security protects (`2_4` 34/34), Lecture 2 how a message travels
(`2_3` 17/17), Lecture 3 ciphers, hashes & MAC (`2_2` 31/31),
Lecture 5 Feistel/DES/3DES (`2_1` 42/42) and Lecture 6 AES (`2_0`
22/22) — 146 slides. Lectures 2–3 are image-only PDFs, read visually
page by page. **Lecture 4 is genuinely missing**: no deck on the site
or in Drive (Drive has Lectures 1–3 only; `security 4.pdf` is Lab
Section 3 — Vigenère/OTP/SHA), so nothing was invented for it; the
subject page carries an honest «missing source» resource and the
lecture will be added when its PDF is provided. Cipher traces
(Caesar/Playfair/Rail Fence/Vigenère/OTP/XOR), Feistel rounds, the DES
test vector, AES S-box/MixColumns/key-expansion and hash digests were
verified computationally; deck errors (Cryptology equation typo,
«AES-196», MixColumns matrix copied from ShiftRows, hash-identity
overstatement, DES f-function omitting key mixing, a DES deck titled
3DES with no 3DES body) are flagged in place with corrections.

## Visualization layer

Slides that need visualizing carry a `visual` spec in `slides.js`, rendered by
`visuals.js` as original diagrams/interactives in the site's design language
(light/dark, mobile-safe, accessible labels, works offline): memory diagrams
(stack/heap cells with pointer arrows, tap to highlight), step-through code
traces (current line + memory/array state per step), class/object diagrams
(public/private compartments, allowed/blocked access), two-panel comparisons,
flow/concept maps, array grids with pointer markers, code anatomy, tables and
bars, plus ER diagrams (entities/attributes/relationships with cardinality
and participation), schema tables (PK/FK badges), and relation/result
tables inside steppers (relational-algebra and SQL traces). Statistics
adds Venn diagrams, probability trees (Bayes/total probability with joint
probabilities on every path) and PMF/density charts (bars, curves with
shaded probability area) — 72 visuals on the slides that need them
(20 charts, 19 tables, 8 trees, 7 steppers, 5 Venn diagrams).
Logic Design
adds K-map grids with colored grouping outlines and legend pills,
original SVG gate-circuit diagrams (AND/OR/NOT/NAND/NOR/XOR/XNOR shapes
with orthogonal wires), timing waveforms and state diagrams — 282
visuals on the slides that need them (34 K-maps, 38 gate circuits,
42 steppers, 98 truth/code tables). Arrow labels
sit on pills placed by collision avoidance so they never cover cells or
each other (audited at every stepper step, desktop + mobile). Only slides where a visual teaches the point get one — title/agenda/
recap and definition-only slides stay text-only. In the pilot, 66 of 92 slides
have a visual (16 of them step-through interactives); a few lab/midterm
problems carry one too. Lectures 2–5 add 193 visuals (57 step-through
traces: linked-list insert/delete, stack conversion/evaluation, circular
queue wrap-around, tree traversals). Database adds 187 visuals (27 ER
diagrams, 29 steppers, 13 schema tables) on the slides that need them. Single-zone memory diagrams flow in a
wrapping row so node arrows stay short. Software Engineering adds cycle diagrams (Scrum sprint, DSDM, spiral, TDD),
a testing-levels pyramid and Kanban/sprint boards — 72 visuals on the slides
that need them (20 flows, 15 comparisons, 14 tables, 8 concept maps,
6 cycles). Information Security adds 96 visuals on the slides that need them
(30 tables, 21 flows, 19 steppers — cipher traces, Feistel rounds,
AES state transformations — 11 comparisons, 6 concept maps incl. the
CIA triad).

## Labs & problems

`courseResources` (populated by the per-subject files in `slides/`) maps a course index (`0`–`5`) to resources
`{id, kind, title, titleAr, pages, summary, summaryAr, objectives, problems}`.
Each problem has a hint and an explanation; explanations are study
explanations, not official solutions. Data Structures labs/sheet/midterm are populated, and Database adds its
Drive labs (1, 2/section, 3, 4, 6, 7, 8), the 55-question SQL practice
set and a CompanyDB schema walkthrough (129 problems); Logic Design adds
labs 1–4 and the November 2026 midterm (45 problems, incl. a corrected
Lab 4 truth table); Software Engineering adds Labs 1 and 3–7 from Drive
(Git/GitHub, UML modelling, architecture, design patterns, clean code,
unit testing/TDD — 48 problems). There is no Lab 2 file and no SE
exam/midterm file in Drive, so neither was invented; inconsistencies in the
labs' own fine-policy examples are flagged in place. Information
Security adds its Drive labs/sections (Kali install/overview, Section 1
Q&A, Kali lab 3, Nmap 1–2 as lab-environment concept/output-reading
problems, Lab Section 3 Vigenère/OTP/SHA with the notebook folded in)
and the midterm (58 problems) — plus the Lecture 4 missing-source note.

## Roadmap (staged PRs)

1. Foundation: slide-by-slide template, coverage counter, labs/problems
   structure, DS Lecture 1 pilot (92/92).
2. Data Structures → 3. Database → 4. Logic Design → 5. Statistics →
6. Software Engineering → 7. Information Security (available material;
   Lecture 4 source still missing) → 8. Lazy-load split (per-subject
   slide data files, loaded on demand).

Known source gaps: Information Security Lecture 4 is absent from the Drive
material; Software Engineering "Software Testing" is the probable Lecture 5
(site PDF byte-identical to the Drive deck; Drive Lecture 2 has 3 extra
Crystal Methods pages beyond the site's canonical 21);
Logic Design Drive material lacks Ch3/Ch4_P1 (site PDFs used as canonical); Statistics sources are scanned
handwritten notes (read visually page by page); Drive has no Statistics
labs/problems/exams.
