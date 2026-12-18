# شرح · Semester One

Bilingual (English / Egyptian Arabic) study site for six first-semester courses:
Data Structures, Database Systems, Information Security, Logic Design,
Software Engineering, and Statistics & Probability. Static site, no build step —
open `index.html` or serve the folder; progress is saved in the browser.

## Structure

- `index.html` — shell; asset URLs carry `?v=` cache-busting hashes.
- `data.js` / `english.js` — Arabic / English lessons, question banks, sources.
- `slides.js` — slide-by-slide explanations and labs/problems resources (below).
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

## Labs & problems

`courseResources` in `slides.js` maps a course index (`0`–`5`) to resources
`{id, kind, title, titleAr, pages, summary, summaryAr, objectives, problems}`.
Each problem has a hint and an explanation; explanations are study
explanations, not official solutions. Data Structures labs/sheet/midterm are
populated; other courses fill in with their slide-by-slide PRs.

## Roadmap (staged PRs)

1. Foundation: slide-by-slide template, coverage counter, labs/problems
   structure, DS Lecture 1 pilot (92/92).
2. Data Structures → 3. Database → 4. Logic Design → 5. Statistics →
6. Software Engineering → 7. Information Security + past exams/gaps.

Known source gaps: Information Security Lecture 4 is absent from the Drive
material; Software Engineering "Software Testing" is the probable Lecture 5;
Logic Design Drive material lacks Ch3/Ch4_P1; Statistics Lecture 1 is a
scanned PDF that needs OCR.
