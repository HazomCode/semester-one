# شرح · Semester One

Bilingual (English / Egyptian Arabic) study site for six first-semester courses:
Data Structures, Database Systems, Information Security, Logic Design,
Software Engineering, and Statistics & Probability. Static site, no build step —
open `index.html` or serve the folder; progress is saved in the browser.

## Structure

- `index.html` — shell; asset URLs carry `?v=` cache-busting hashes.
- `data.js` / `english.js` — Arabic / English lessons, question banks, sources.
- `slides.js` — slide-by-slide explanations and labs/problems resources (below).
- `visuals.js` — data-driven diagrams/interactives (below), no libraries.
- `app.js` — hash routing (`#subject/N`, `#lesson/ID`, `#slides/ID/N`,
  `#resource/ID`, `#quiz`, `#cards`), rendering, quizzes, flashcards.
- `style.css` — design system (light/dark, RTL Arabic blocks).
- `pdf/` — source lecture PDFs named by lesson id, linked per page (`#page=N`).

## Slide-by-slide layer

`slideDecks` in `slides.js` maps a lesson id to `{total, slides:[...]}` where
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
tables inside steppers (relational-algebra and SQL traces). Arrow labels
sit on pills placed by collision avoidance so they never cover cells or
each other (audited at every stepper step, desktop + mobile). Only slides where a visual teaches the point get one — title/agenda/
recap and definition-only slides stay text-only. In the pilot, 66 of 92 slides
have a visual (16 of them step-through interactives); a few lab/midterm
problems carry one too. Lectures 2–5 add 193 visuals (57 step-through
traces: linked-list insert/delete, stack conversion/evaluation, circular
queue wrap-around, tree traversals). Database adds 187 visuals (27 ER
diagrams, 29 steppers, 13 schema tables) on the slides that need them. Single-zone memory diagrams flow in a
wrapping row so node arrows stay short. Future per-course PRs reuse the
same spec types.

## Labs & problems

`courseResources` in `slides.js` maps a course index (`0`–`5`) to resources
`{id, kind, title, titleAr, pages, summary, summaryAr, objectives, problems}`.
Each problem has a hint and an explanation; explanations are study
explanations, not official solutions. Data Structures labs/sheet/midterm are populated, and Database adds its
Drive labs (1, 2/section, 3, 4, 6, 7, 8), the 55-question SQL practice
set and a CompanyDB schema walkthrough (129 problems); other courses
fill in with their slide-by-slide PRs.

## Roadmap (staged PRs)

1. Foundation: slide-by-slide template, coverage counter, labs/problems
   structure, DS Lecture 1 pilot (92/92).
2. Data Structures → 3. Database → 4. Logic Design → 5. Statistics →
6. Software Engineering → 7. Information Security + past exams/gaps.

Known source gaps: Information Security Lecture 4 is absent from the Drive
material; Software Engineering "Software Testing" is the probable Lecture 5;
Logic Design Drive material lacks Ch3/Ch4_P1; Statistics Lecture 1 is a
scanned PDF that needs OCR.
