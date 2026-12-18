'use strict';
const $=s=>document.querySelector(s),main=$('#main'),dialog=$('#search');
/* ===== Database practical (العملي) window =====
   Available for two days only. To extend or reopen it, change this ONE date.
   Static site => this gate is client-side: after the deadline the section
   locks and practical.js is never fetched, but files already downloaded
   by a visitor cannot be recalled. */
const PRACTICAL_END=new Date('2026-12-20T23:59:59+02:00'); // 20 Dec 2026, 23:59 Africa/Cairo
const practicalOpen=()=>Date.now()<PRACTICAL_END.getTime();
function practicalCountdownText(){
 const ms=PRACTICAL_END-Date.now();
 if(ms<=0)return 'انتهت';
 const sec=Math.floor(ms/1000),d=Math.floor(sec/86400),h=Math.floor(sec%86400/3600),m=Math.floor(sec%3600/60),x=sec%60;
 const p=n=>String(n).padStart(2,'0');
 return (d?d+' يوم و ':'')+'\u2066'+p(h)+':'+p(m)+':'+p(x)+'\u2069';
}
let practicalWasOpen=practicalOpen();
setInterval(()=>{
 document.querySelectorAll('[data-practical-countdown]').forEach(e=>e.textContent=practicalCountdownText());
 const open=practicalOpen();
 if(practicalWasOpen&&!open&&location.hash.startsWith('#practical'))render();
 practicalWasOpen=open;
},1000);
const paths={
home:'M3 10 12 3l9 7v10h-6v-7H9v7H3z',book:'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14',
cards:'M6 5l13-2 2 15-13 2zM4 8l-2 1 2 13 10-1',quiz:'M9 5H5v16h14V5h-4M9 3h6v4H9zM8 14l3 3 5-6',
save:'M6 3h12v18l-6-4-6 4z',search:'M18 10a8 8 0 1 1-16 0 8 8 0 1 1 16 0m-2 6 6 6',moon:'M21 13A9 9 0 0 1 11 3 9.1 9.1 0 1 0 21 13z',
sun:'M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0M12 1v2m0 18v2M1 12h2m18 0h2M4 4l2 2m12 12 2 2M4 20l2-2M18 6l2-2',
left:'M4 12h16m-7-7 7 7-7 7',next:'M9 5l7 7-7 7',grid:'M3 3h7v7H3zm11 0h7v7h-7zM3 14h7v7H3zm11 0h7v7h-7z',list:'M4 5h1m4 0h11M4 12h1m4 0h11M4 19h1m4 0h11',
cap:'M2 9l10-5 10 5-10 5zM6 11v5q6 5 12 0v-5m4-2v8',
down:'M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5',check:'M4 12l5 5L20 6',
ds:'M9 2h6v6H9zm3 6v4m-7 3v-3h14v3M2 15h6v6H2zm14 0h6v6h-6z',
db:'M4 6a8 3 0 0 0 16 0 8 3 0 0 0-16 0v12a8 3 0 0 0 16 0V6M4 12a8 3 0 0 0 16 0',
sec:'M12 2 3.5 5v6q0 7 8.5 11 8.5-4 8.5-11V5zM9 11l2 2 4-4',
logic:'M5 5h14v14H5zM9 9h6v6H9zM9 2v3m6-3v3M9 19v3m6-3v3M2 9h3m-3 6h3M19 9h3m-3 6h3',
sw:'M7 7l-5 5 5 5M17 7l5 5-5 5M14 4l-4 16',stats:'M3 20V4M3 20h18M8 16v-5m5 5V5m5 11V8',
clock:'M22 12A10 10 0 1 1 2 12a10 10 0 1 1 20 0M12 6v6l4 2',doc:'M6 2h8l5 5v15H5V2h1m8 0v6h5m-10 4h6m-6 5h6'
};
const I=n=>'<svg aria-hidden="true" viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[n]+'"/></svg>';
const covers=["<svg aria-hidden=\"true\" xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 380 144\" stroke=\"#235d50\" stroke-linejoin=\"round\" stroke-linecap=\"round\"><g opacity=\".35\" stroke-width=\"1\" stroke-dasharray=\"3 4\" fill=\"none\"><path d=\"M-4 122l101-51 90 45 161-80 48 24M-8 27l89 45 137-68 147 73 42-21M-2 56l162 81 121-61 110 54\"/></g><g opacity=\".6\"><circle cx=\"53\" cy=\"84\" r=\"2.75\" fill=\"#f6fff7\" stroke-width=\"1\"/><circle cx=\"81\" cy=\"72\" r=\"2.75\" fill=\"#f6fff7\" stroke-width=\"1\"/><circle cx=\"324\" cy=\"48\" r=\"2.75\" fill=\"#f6fff7\" stroke-width=\"1\"/><circle cx=\"308\" cy=\"89\" r=\"2.75\" fill=\"#f6fff7\" stroke-width=\"1\"/><path d=\"M110 35h8m-4 -4v8\" stroke-width=\"1\" fill=\"none\" /><path d=\"M284 112h8m-4 -4v8\" stroke-width=\"1\" fill=\"none\" /><path d=\"M329 76h8m-4 -4v8\" stroke-width=\"1\" fill=\"none\" /><path d=\"M72 111h8m-4 -4v8\" stroke-width=\"1\" fill=\"none\" /></g><path d=\"M190 39v21l-62 31m62-31 62 31M159 76l27 14 36-18M186 90v21\" stroke-width=\"2.2\" fill=\"none\" /><g transform=\"translate(190 25)\"><path d=\"M0 -9.0l18 9.0 -18 9.0 -18 -9.0Z\" stroke-width=\"1.45\" fill=\"#9ecdb4\" /><path d=\"M-18 0v17l18 9.0v-17z\" stroke-width=\"1.45\" fill=\"#235d50\" /><path d=\"M18 0v17l-18 9.0v-17z\" stroke-width=\"1.45\" fill=\"#47907c\" /></g><g transform=\"translate(129 86)\"><path d=\"M0 -9.0l18 9.0 -18 9.0 -18 -9.0Z\" stroke-width=\"1.45\" fill=\"#f6fff7\" /><path d=\"M-18 0v17l18 9.0v-17z\" stroke-width=\"1.45\" fill=\"#47907c\" /><path d=\"M18 0v17l-18 9.0v-17z\" stroke-width=\"1.45\" fill=\"#9ecdb4\" /></g><g transform=\"translate(251 86)\"><path d=\"M0 -9.0l18 9.0 -18 9.0 -18 -9.0Z\" stroke-width=\"1.45\" fill=\"#f6fff7\" /><path d=\"M-18 0v17l18 9.0v-17z\" stroke-width=\"1.45\" fill=\"#47907c\" /><path d=\"M18 0v17l-18 9.0v-17z\" stroke-width=\"1.45\" fill=\"#9ecdb4\" /></g><g transform=\"translate(186 100)\"><path d=\"M0 -9.0l18 9.0 -18 9.0 -18 -9.0Z\" stroke-width=\"1.45\" fill=\"#f6fff7\" /><path d=\"M-18 0v17l18 9.0v-17z\" stroke-width=\"1.45\" fill=\"#47907c\" /><path d=\"M18 0v17l-18 9.0v-17z\" stroke-width=\"1.45\" fill=\"#9ecdb4\" /></g><circle cx=\"159\" cy=\"76\" r=\"3\" fill=\"#f6fff7\" stroke-width=\"1.35\"/><circle cx=\"222\" cy=\"76\" r=\"3\" fill=\"#f6fff7\" stroke-width=\"1.35\"/></svg>", "<svg aria-hidden=\"true\" xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 380 144\" stroke=\"#285782\" stroke-linejoin=\"round\" stroke-linecap=\"round\"><g opacity=\".35\" stroke-width=\"1\" stroke-dasharray=\"3 4\" fill=\"none\"><path d=\"M-4 122l101-51 90 45 161-80 48 24M-8 27l89 45 137-68 147 73 42-21M-2 56l162 81 121-61 110 54\"/></g><g opacity=\".6\"><circle cx=\"53\" cy=\"84\" r=\"2.75\" fill=\"#f5faff\" stroke-width=\"1\"/><circle cx=\"81\" cy=\"72\" r=\"2.75\" fill=\"#f5faff\" stroke-width=\"1\"/><circle cx=\"324\" cy=\"48\" r=\"2.75\" fill=\"#f5faff\" stroke-width=\"1\"/><circle cx=\"308\" cy=\"89\" r=\"2.75\" fill=\"#f5faff\" stroke-width=\"1\"/><path d=\"M110 35h8m-4 -4v8\" stroke-width=\"1\" fill=\"none\" /><path d=\"M284 112h8m-4 -4v8\" stroke-width=\"1\" fill=\"none\" /><path d=\"M329 76h8m-4 -4v8\" stroke-width=\"1\" fill=\"none\" /><path d=\"M72 111h8m-4 -4v8\" stroke-width=\"1\" fill=\"none\" /></g><path d=\"M200 93l53-26 29 14m-127 18-29-15-21 11M155 48l-20-10-20 10\" stroke-width=\"1.6\" fill=\"none\" /><circle cx=\"282\" cy=\"81\" r=\"4\" fill=\"#f5faff\" stroke-width=\"1.35\"/><circle cx=\"105\" cy=\"95\" r=\"4\" fill=\"#f5faff\" stroke-width=\"1.35\"/><circle cx=\"115\" cy=\"48\" r=\"4\" fill=\"#f5faff\" stroke-width=\"1.35\"/><g transform=\"translate(190 82)\"><path d=\"M-44 0v19a44 17 0 0 0 88 0V0\" stroke-width=\"1.45\" fill=\"#9fc5e9\" /><path d=\"M-44 0v19q0 10 24 15V15Z\" stroke-width=\"0\" fill=\"#5b8fc6\" /><path d=\"M22 14v19l7-2V12Z\" stroke-width=\"0\" fill=\"#f5faff\" /><path d=\"M-44 0v19a44 17 0 0 0 88 0V0\" stroke-width=\"1.4\" fill=\"none\" /><ellipse rx=\"44\" ry=\"17\" fill=\"#f5faff\" stroke-width=\"1.6\"/><circle cx=\"-30\" cy=\"18\" r=\"2\" fill=\"#f5faff\" stroke-width=\"0.9\"/><circle cx=\"-23\" cy=\"21\" r=\"2\" fill=\"#f5faff\" stroke-width=\"0.9\"/></g><g transform=\"translate(190 59)\"><path d=\"M-44 0v19a44 17 0 0 0 88 0V0\" stroke-width=\"1.45\" fill=\"#9fc5e9\" /><path d=\"M-44 0v19q0 10 24 15V15Z\" stroke-width=\"0\" fill=\"#5b8fc6\" /><path d=\"M22 14v19l7-2V12Z\" stroke-width=\"0\" fill=\"#f5faff\" /><path d=\"M-44 0v19a44 17 0 0 0 88 0V0\" stroke-width=\"1.4\" fill=\"none\" /><ellipse rx=\"44\" ry=\"17\" fill=\"#f5faff\" stroke-width=\"1.6\"/><circle cx=\"-30\" cy=\"18\" r=\"2\" fill=\"#f5faff\" stroke-width=\"0.9\"/><circle cx=\"-23\" cy=\"21\" r=\"2\" fill=\"#f5faff\" stroke-width=\"0.9\"/></g><g transform=\"translate(190 36)\"><path d=\"M-44 0v19a44 17 0 0 0 88 0V0\" stroke-width=\"1.45\" fill=\"#9fc5e9\" /><path d=\"M-44 0v19q0 10 24 15V15Z\" stroke-width=\"0\" fill=\"#5b8fc6\" /><path d=\"M22 14v19l7-2V12Z\" stroke-width=\"0\" fill=\"#f5faff\" /><path d=\"M-44 0v19a44 17 0 0 0 88 0V0\" stroke-width=\"1.4\" fill=\"none\" /><ellipse rx=\"44\" ry=\"17\" fill=\"#f5faff\" stroke-width=\"1.6\"/><circle cx=\"-30\" cy=\"18\" r=\"2\" fill=\"#f5faff\" stroke-width=\"0.9\"/><circle cx=\"-23\" cy=\"21\" r=\"2\" fill=\"#f5faff\" stroke-width=\"0.9\"/></g><ellipse cx=\"190\" cy=\"36\" rx=\"30\" ry=\"10\" fill=\"#9fc5e9\" stroke-width=\"1.15\"/><path d=\"M171 34q17 -7 34 -1\" stroke-width=\"1\" fill=\"none\" /></svg>", "<svg aria-hidden=\"true\" xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 380 144\" stroke=\"#94502a\" stroke-linejoin=\"round\" stroke-linecap=\"round\"><g opacity=\".35\" stroke-width=\"1\" stroke-dasharray=\"3 4\" fill=\"none\"><path d=\"M-4 122l101-51 90 45 161-80 48 24M-8 27l89 45 137-68 147 73 42-21M-2 56l162 81 121-61 110 54\"/></g><g opacity=\".6\"><circle cx=\"53\" cy=\"84\" r=\"2.75\" fill=\"#fffbf1\" stroke-width=\"1\"/><circle cx=\"81\" cy=\"72\" r=\"2.75\" fill=\"#fffbf1\" stroke-width=\"1\"/><circle cx=\"324\" cy=\"48\" r=\"2.75\" fill=\"#fffbf1\" stroke-width=\"1\"/><circle cx=\"308\" cy=\"89\" r=\"2.75\" fill=\"#fffbf1\" stroke-width=\"1\"/><path d=\"M110 35h8m-4 -4v8\" stroke-width=\"1\" fill=\"none\" /><path d=\"M284 112h8m-4 -4v8\" stroke-width=\"1\" fill=\"none\" /><path d=\"M329 76h8m-4 -4v8\" stroke-width=\"1\" fill=\"none\" /><path d=\"M72 111h8m-4 -4v8\" stroke-width=\"1\" fill=\"none\" /></g><path d=\"M139 40q28-5 49-24l11 3q19 16 42 19-2 64-44 89l-11-3q-45-17-47-84\" stroke-width=\"1.45\" fill=\"#d47c44\" /><path d=\"M150 43q27-6 49-24 15 14 42 19-2 63-44 89-41-17-47-84\" stroke-width=\"1.45\" fill=\"#f0b887\" /><path d=\"M159 49q23-7 39-19 14 11 34 15-6 48-35 70-31-18-38-66\" stroke-width=\"1.2\" fill=\"#fffbf1\" /><path d=\"M196 48v-5a12 12 0 0 1 24 0v5\" stroke-width=\"0\" fill=\"none\" opacity=\"0\"/><path d=\"M185 66v-7a11 11 0 1 1 22 0v7\" stroke-width=\"4\" fill=\"none\" /><path d=\"M179 66l35-3v24l-35 3Z\" stroke-width=\"1.45\" fill=\"#d47c44\" /><path d=\"M196 72a3 3 0 1 0 3 5v5h-5v-5a3 3 0 0 0 2-5\" stroke-width=\"1\" fill=\"#fffbf1\" /><path d=\"M149 43l-10-3\" stroke-width=\"1.4\" fill=\"none\" /></svg>", "<svg aria-hidden=\"true\" xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 380 144\" stroke=\"#594686\" stroke-linejoin=\"round\" stroke-linecap=\"round\"><g opacity=\".35\" stroke-width=\"1\" stroke-dasharray=\"3 4\" fill=\"none\"><path d=\"M-4 122l101-51 90 45 161-80 48 24M-8 27l89 45 137-68 147 73 42-21M-2 56l162 81 121-61 110 54\"/></g><g opacity=\".6\"><circle cx=\"53\" cy=\"84\" r=\"2.75\" fill=\"#fbfaff\" stroke-width=\"1\"/><circle cx=\"81\" cy=\"72\" r=\"2.75\" fill=\"#fbfaff\" stroke-width=\"1\"/><circle cx=\"324\" cy=\"48\" r=\"2.75\" fill=\"#fbfaff\" stroke-width=\"1\"/><circle cx=\"308\" cy=\"89\" r=\"2.75\" fill=\"#fbfaff\" stroke-width=\"1\"/><path d=\"M110 35h8m-4 -4v8\" stroke-width=\"1\" fill=\"none\" /><path d=\"M284 112h8m-4 -4v8\" stroke-width=\"1\" fill=\"none\" /><path d=\"M329 76h8m-4 -4v8\" stroke-width=\"1\" fill=\"none\" /><path d=\"M72 111h8m-4 -4v8\" stroke-width=\"1\" fill=\"none\" /></g><path d=\"M172 45l-17 -8.5h-13\" stroke-width=\"1.5\" fill=\"none\" /><circle cx=\"142\" cy=\"36.5\" r=\"1.7\" fill=\"#fbfaff\" stroke-width=\"1\"/><path d=\"M172 101l-17 8.5h-13\" stroke-width=\"1.5\" fill=\"none\" /><circle cx=\"142\" cy=\"109.5\" r=\"1.7\" fill=\"#fbfaff\" stroke-width=\"1\"/><path d=\"M208 45l17 -8.5h13\" stroke-width=\"1.5\" fill=\"none\" /><circle cx=\"238\" cy=\"36.5\" r=\"1.7\" fill=\"#fbfaff\" stroke-width=\"1\"/><path d=\"M208 101l17 8.5h13\" stroke-width=\"1.5\" fill=\"none\" /><circle cx=\"238\" cy=\"109.5\" r=\"1.7\" fill=\"#fbfaff\" stroke-width=\"1\"/><path d=\"M164 49l-17 -8.5h-13\" stroke-width=\"1.5\" fill=\"none\" /><circle cx=\"134\" cy=\"40.5\" r=\"1.7\" fill=\"#fbfaff\" stroke-width=\"1\"/><path d=\"M164 97l-17 8.5h-13\" stroke-width=\"1.5\" fill=\"none\" /><circle cx=\"134\" cy=\"105.5\" r=\"1.7\" fill=\"#fbfaff\" stroke-width=\"1\"/><path d=\"M216 49l17 -8.5h13\" stroke-width=\"1.5\" fill=\"none\" /><circle cx=\"246\" cy=\"40.5\" r=\"1.7\" fill=\"#fbfaff\" stroke-width=\"1\"/><path d=\"M216 97l17 8.5h13\" stroke-width=\"1.5\" fill=\"none\" /><circle cx=\"246\" cy=\"105.5\" r=\"1.7\" fill=\"#fbfaff\" stroke-width=\"1\"/><path d=\"M156 53l-17 -8.5h-13\" stroke-width=\"1.5\" fill=\"none\" /><circle cx=\"126\" cy=\"44.5\" r=\"1.7\" fill=\"#fbfaff\" stroke-width=\"1\"/><path d=\"M156 93l-17 8.5h-13\" stroke-width=\"1.5\" fill=\"none\" /><circle cx=\"126\" cy=\"101.5\" r=\"1.7\" fill=\"#fbfaff\" stroke-width=\"1\"/><path d=\"M224 53l17 -8.5h13\" stroke-width=\"1.5\" fill=\"none\" /><circle cx=\"254\" cy=\"44.5\" r=\"1.7\" fill=\"#fbfaff\" stroke-width=\"1\"/><path d=\"M224 93l17 8.5h13\" stroke-width=\"1.5\" fill=\"none\" /><circle cx=\"254\" cy=\"101.5\" r=\"1.7\" fill=\"#fbfaff\" stroke-width=\"1\"/><path d=\"M148 57l-17 -8.5h-13\" stroke-width=\"1.5\" fill=\"none\" /><circle cx=\"118\" cy=\"48.5\" r=\"1.7\" fill=\"#fbfaff\" stroke-width=\"1\"/><path d=\"M148 89l-17 8.5h-13\" stroke-width=\"1.5\" fill=\"none\" /><circle cx=\"118\" cy=\"97.5\" r=\"1.7\" fill=\"#fbfaff\" stroke-width=\"1\"/><path d=\"M232 57l17 -8.5h13\" stroke-width=\"1.5\" fill=\"none\" /><circle cx=\"262\" cy=\"48.5\" r=\"1.7\" fill=\"#fbfaff\" stroke-width=\"1\"/><path d=\"M232 89l17 8.5h13\" stroke-width=\"1.5\" fill=\"none\" /><circle cx=\"262\" cy=\"97.5\" r=\"1.7\" fill=\"#fbfaff\" stroke-width=\"1\"/><path d=\"M140 61l-17 -8.5h-13\" stroke-width=\"1.5\" fill=\"none\" /><circle cx=\"110\" cy=\"52.5\" r=\"1.7\" fill=\"#fbfaff\" stroke-width=\"1\"/><path d=\"M140 85l-17 8.5h-13\" stroke-width=\"1.5\" fill=\"none\" /><circle cx=\"110\" cy=\"93.5\" r=\"1.7\" fill=\"#fbfaff\" stroke-width=\"1\"/><path d=\"M240 61l17 -8.5h13\" stroke-width=\"1.5\" fill=\"none\" /><circle cx=\"270\" cy=\"52.5\" r=\"1.7\" fill=\"#fbfaff\" stroke-width=\"1\"/><path d=\"M240 85l17 8.5h13\" stroke-width=\"1.5\" fill=\"none\" /><circle cx=\"270\" cy=\"93.5\" r=\"1.7\" fill=\"#fbfaff\" stroke-width=\"1\"/><g transform=\"translate(190 65)\"><path d=\"M0 -29.0l58 29.0 -58 29.0 -58 -29.0Z\" stroke-width=\"1.45\" fill=\"#c8b8e7\" /><path d=\"M-58 0v12l58 29.0v-12z\" stroke-width=\"1.45\" fill=\"#594686\" /><path d=\"M58 0v12l-58 29.0v-12z\" stroke-width=\"1.45\" fill=\"#8a73bc\" /></g><g transform=\"translate(190 55)\"><path d=\"M0 -19.0l38 19.0 -38 19.0 -38 -19.0Z\" stroke-width=\"1.45\" fill=\"#fbfaff\" /><path d=\"M-38 0v9l38 19.0v-9z\" stroke-width=\"1.45\" fill=\"#8a73bc\" /><path d=\"M38 0v9l-38 19.0v-9z\" stroke-width=\"1.45\" fill=\"#c8b8e7\" /></g><path d=\"M190 43l24 12-24 12-24-12z\" stroke-width=\"1.45\" fill=\"#8a73bc\" /><circle cx=\"150\" cy=\"65\" r=\"2\" fill=\"#fbfaff\" stroke-width=\"1.35\"/></svg>", "<svg aria-hidden=\"true\" xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 380 144\" stroke=\"#8f4446\" stroke-linejoin=\"round\" stroke-linecap=\"round\"><g opacity=\".35\" stroke-width=\"1\" stroke-dasharray=\"3 4\" fill=\"none\"><path d=\"M-4 122l101-51 90 45 161-80 48 24M-8 27l89 45 137-68 147 73 42-21M-2 56l162 81 121-61 110 54\"/></g><g opacity=\".6\"><circle cx=\"53\" cy=\"84\" r=\"2.75\" fill=\"#fff9f4\" stroke-width=\"1\"/><circle cx=\"81\" cy=\"72\" r=\"2.75\" fill=\"#fff9f4\" stroke-width=\"1\"/><circle cx=\"324\" cy=\"48\" r=\"2.75\" fill=\"#fff9f4\" stroke-width=\"1\"/><circle cx=\"308\" cy=\"89\" r=\"2.75\" fill=\"#fff9f4\" stroke-width=\"1\"/><path d=\"M110 35h8m-4 -4v8\" stroke-width=\"1\" fill=\"none\" /><path d=\"M284 112h8m-4 -4v8\" stroke-width=\"1\" fill=\"none\" /><path d=\"M329 76h8m-4 -4v8\" stroke-width=\"1\" fill=\"none\" /><path d=\"M72 111h8m-4 -4v8\" stroke-width=\"1\" fill=\"none\" /></g><path d=\"M121 38l98-19 10 5v73l-98 22-10-6Z\" stroke-width=\"1.45\" fill=\"#bf6660\" /><path d=\"M131 43l98-19v73l-98 22z\" stroke-width=\"1.45\" fill=\"#fff9f4\" /><path d=\"M131 43l98-19v14l-98 20z\" stroke-width=\"1.45\" fill=\"#edaaa2\" /><path d=\"M121 38l10 5\" stroke-width=\"1.4\" fill=\"none\" /><circle cx=\"139\" cy=\"49.0\" r=\"1.7\" fill=\"#8f4446\" stroke-width=\"0.6\"/><circle cx=\"146\" cy=\"47.6\" r=\"1.7\" fill=\"#8f4446\" stroke-width=\"0.6\"/><circle cx=\"153\" cy=\"46.2\" r=\"1.7\" fill=\"#8f4446\" stroke-width=\"0.6\"/><path d=\"M142 68l23-5m-23 14 18-4m-18 13 9-2m-9 11 17-4\" stroke-width=\"2\" fill=\"none\" /><path d=\"M171 61l81-16 7 5v51l-81 17-7-5Z\" stroke-width=\"1.45\" fill=\"#edaaa2\" /><path d=\"M178 66l81-16v51l-81 17Z\" stroke-width=\"1.45\" fill=\"#bf6660\" /><path d=\"M178 66l-7-5\" stroke-width=\"1.4\" fill=\"none\" /><g stroke=\"#fff9f4\"><path d=\"M204 80l-11 11 11 7m28-24 11 7-11 11m-10-22-9 32\" stroke-width=\"3.3\" fill=\"none\" /></g></svg>", "<svg aria-hidden=\"true\" xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 380 144\" stroke=\"#205e6c\" stroke-linejoin=\"round\" stroke-linecap=\"round\"><g opacity=\".35\" stroke-width=\"1\" stroke-dasharray=\"3 4\" fill=\"none\"><path d=\"M-4 122l101-51 90 45 161-80 48 24M-8 27l89 45 137-68 147 73 42-21M-2 56l162 81 121-61 110 54\"/></g><g opacity=\".6\"><circle cx=\"53\" cy=\"84\" r=\"2.75\" fill=\"#f8ffff\" stroke-width=\"1\"/><circle cx=\"81\" cy=\"72\" r=\"2.75\" fill=\"#f8ffff\" stroke-width=\"1\"/><circle cx=\"324\" cy=\"48\" r=\"2.75\" fill=\"#f8ffff\" stroke-width=\"1\"/><circle cx=\"308\" cy=\"89\" r=\"2.75\" fill=\"#f8ffff\" stroke-width=\"1\"/><path d=\"M110 35h8m-4 -4v8\" stroke-width=\"1\" fill=\"none\" /><path d=\"M284 112h8m-4 -4v8\" stroke-width=\"1\" fill=\"none\" /><path d=\"M329 76h8m-4 -4v8\" stroke-width=\"1\" fill=\"none\" /><path d=\"M72 111h8m-4 -4v8\" stroke-width=\"1\" fill=\"none\" /></g><path d=\"M105 113H270M105 94h157M105 75h157M105 56h157M105 37h157\" stroke-width=\"0.5\" fill=\"none\" /><g transform=\"translate(134 91)\"><path d=\"M0 -6.5l13 6.5 -13 6.5 -13 -6.5Z\" stroke-width=\"1.45\" fill=\"#f8ffff\" /><path d=\"M-13 0v19l13 6.5v-19z\" stroke-width=\"1.45\" fill=\"#39889c\" /><path d=\"M13 0v19l-13 6.5v-19z\" stroke-width=\"1.45\" fill=\"#88c5d2\" /></g><g transform=\"translate(163 72)\"><path d=\"M0 -6.5l13 6.5 -13 6.5 -13 -6.5Z\" stroke-width=\"1.45\" fill=\"#f8ffff\" /><path d=\"M-13 0v38l13 6.5v-38z\" stroke-width=\"1.45\" fill=\"#39889c\" /><path d=\"M13 0v38l-13 6.5v-38z\" stroke-width=\"1.45\" fill=\"#88c5d2\" /></g><g transform=\"translate(192 41)\"><path d=\"M0 -6.5l13 6.5 -13 6.5 -13 -6.5Z\" stroke-width=\"1.45\" fill=\"#f8ffff\" /><path d=\"M-13 0v69l13 6.5v-69z\" stroke-width=\"1.45\" fill=\"#39889c\" /><path d=\"M13 0v69l-13 6.5v-69z\" stroke-width=\"1.45\" fill=\"#39889c\" /></g><g transform=\"translate(221 62)\"><path d=\"M0 -6.5l13 6.5 -13 6.5 -13 -6.5Z\" stroke-width=\"1.45\" fill=\"#f8ffff\" /><path d=\"M-13 0v48l13 6.5v-48z\" stroke-width=\"1.45\" fill=\"#39889c\" /><path d=\"M13 0v48l-13 6.5v-48z\" stroke-width=\"1.45\" fill=\"#88c5d2\" /></g><g transform=\"translate(250 80)\"><path d=\"M0 -6.5l13 6.5 -13 6.5 -13 -6.5Z\" stroke-width=\"1.45\" fill=\"#f8ffff\" /><path d=\"M-13 0v30l13 6.5v-30z\" stroke-width=\"1.45\" fill=\"#39889c\" /><path d=\"M13 0v30l-13 6.5v-30z\" stroke-width=\"1.45\" fill=\"#88c5d2\" /></g><path d=\"M109 93C142 90 157 23 192 23S236 91 278 93\" stroke-width=\"2.3\" fill=\"none\" /><circle cx=\"109\" cy=\"93\" r=\"3.6\" fill=\"#f8ffff\" stroke-width=\"1.8\"/><circle cx=\"192\" cy=\"23\" r=\"3.6\" fill=\"#f8ffff\" stroke-width=\"1.8\"/><circle cx=\"278\" cy=\"93\" r=\"3.6\" fill=\"#f8ffff\" stroke-width=\"1.8\"/></svg>"];

const subjects=[
['Data Structures','هياكل البيانات','ds','#dfede5','#235d50'],
['Database Systems','قواعد البيانات','db','#e3edf8','#285782'],
['Information Security','أمن المعلومات','sec','#f8ecdf','#94502a'],
['Logic Design','التصميم المنطقي','logic','#eee9f8','#594686'],
['Software Engineering','هندسة البرمجيات','sw','#f7e6e3','#8f4446'],
['Statistics & Probability','الإحصاء والاحتمالات','stats','#e1f0f1','#205e6c']];
const extras=[
['1_0','Database lab manual','Ten labs, from database fundamentals to normalization.'],
['1_5','ER diagrams in practice','Work through university registration, lending and hospital records.'],
['1_4','November 2026 midterm','Paper A with answers · 60 minutes · 15 marks'],
['1_7','Multiple-choice question bank','150 questions from the first three chapters.'],
['1_6','True or false question bank','136 statements, numbered as in the source PDF.']];
const arMap=Object.fromEntries(lessons.map(l=>[l.id,l]));
const answerAR=Object.fromEntries(banks.map(([f,p,n,q,ops,why])=>[f+'b'+n,why]));
const byId=Object.fromEntries(topics.map(l=>[l.id,l])),inSub=s=>topics.filter(l=>l.id[0]==s);
const basic=topics.flatMap(l=>l.quiz.map(([q,ops,why],i)=>({id:l.id+'q'+i,l:l.id,q,ops,why})));
const library=questionBank.map(([f,p,n,q,ops,why])=>({id:f+'b'+n,f,p,n,q,ops,why})),allq=[...basic,...library];
const cards=topics.flatMap(l=>l.cards.map(([q,a],i)=>({id:l.id+'c'+i,l:l.id,q,a})));
let S={done:[],saved:[],wrong:[],answers:{},notes:{},known:[],history:[],pos:{},lang:'both',...savedStudy};
let tm,clock,run,deck,pointer,turned=false,sub='all',mode='practice',source='all',count='10';
function save(){try{localStorage.setItem('midad1',JSON.stringify(S))}catch{toast('Storage unavailable')}}
function toast(t){clearTimeout(tm);$('#toast').textContent=t;tm=setTimeout(()=>$('#toast').textContent='',2200)}
const pct=(n,d)=>d?Math.round(n*100/d):0;
const esc=t=>String(t??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const tx=t=>String(t??"").split(/([A-Za-z0-9Α-ωΣπσλμ∑∫√][A-Za-z0-9Α-ωπσλμ₀-₉²³_#{}()'"=≈∪∩∑∫√+*\/.%→⊕&;:<>≥≤−^-]*(?: +[A-Za-z0-9Α-ωπσλμ₀-₉²³_#{}()'"=≈∪∩∑∫√+*\/.%→⊕&;:<>≥≤−^-]+)*)/g).map((x,i)=>i%2?'<bdi dir="ltr">'+esc(x)+'</bdi>':esc(x)).join('').replaceAll('\n','<br>');
const A=(url,label,c='btn')=>' <a class="'+c+'" href="#'+url+'">'+label+'</a>';
const B=(fn,t,c='',title='')=>'<button class="'+c+'" onclick="'+fn+'" '+(title?'aria-label="'+title+'" title="'+title+'"':'')+'>'+t+'</button>';
const track=n=>'<div class="track"><b style="width:'+n+'%"></b></div>';
const tag=t=>'<span class="badge">'+t+'</span>';
const color=i=>'style="--tint:'+subjects[i][3]+';--tone:'+subjects[i][4]+'"';
const tile=i=>'<span class="tile" '+color(i)+'>'+I(subjects[i][2])+'</span>';
const head=(t,x='')=>'<div class="barhead"><h2>'+t+'</h2>'+x+'</div>';
const wrap=(a,c='')=>'<section class="panel '+c+'">'+a+'</section>';
const empty=t=>wrap('<h3>'+t+'</h3>'+A('home','Browse courses','btn primary'),'empty');
const crumb=(...x)=>'<div class="crumb">'+[A('home','Courses',''),...x].join(I('next'))+'</div>';
const completed=l=>S.done.includes(l.id),shuf=a=>{a=a.slice();for(let i=a.length-1;i>0;i--){let j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
function toggle(key,id){S[key]=S[key].includes(id)?S[key].filter(k=>k!==id):[...S[key],id];save()}
function bookmark(id){return B("mark('"+id+"')",I('save'),'icon mark'+id+(S.saved.includes(id)?' saved':''),S.saved.includes(id)?'Remove bookmark':'Bookmark lesson')}
function mark(id){toggle('saved',id);document.querySelectorAll('.mark'+id).forEach(b=>b.outerHTML=bookmark(id));toast(S.saved.includes(id)?'Saved to bookmarks':'Bookmark removed');if(location.hash=='#saved')render()}
function pdf(id,p=0,label=''){return '<a class="'+(p?'badge':'btn pdf')+'" href="pdf/'+id+'.pdf'+(p?'#page='+p+'" target="_blank" rel="noopener"':'" download="'+esc(sources[id][0].replace(/\.pptx$/,'.pdf').replace(/^2_Lec/,'Study_extract_2_Lec'))+'"')+'>'+(p?(label||'p. '+p):I('down')+' PDF')+'</a>'}

const deckOf=id=>(typeof slideDecks!=='undefined'&&slideDecks[id])||null;
const coverage=id=>{const d=deckOf(id);if(d)return{done:d.slides.length,total:d.total};const c=typeof slideManifest!=='undefined'&&slideManifest.coverage[id];return c?{done:c[0],total:c[1]}:null};
const coverageTag=id=>{const c=coverage(id);return c?tag('Slides explained '+c.done+' / '+c.total):''};
const allResources=()=>{const full=Object.entries(courseResources).flatMap(([i,rs])=>rs.map(r=>({...r,course:i})));
 const have=new Set(full.map(r=>r.id));
 const stubs=Object.entries(slideManifest.resources).filter(([id])=>!have.has(id)).map(([id,r])=>({id,...r,problems:Array(r.problems)}));
 return full.concat(stubs)};
function bar(){
 const dark=S.dark??systemTheme.matches;
 applyTheme(dark);
 document.documentElement.dataset.lang=S.lang;
 const button=$('#theme');
 button.title=dark?'Switch to light mode':'Switch to dark mode';
 button.setAttribute('aria-label',button.title);
 button.innerHTML=I(dark?'sun':'moon')
}
const dual=(en,ar)=>`<div class="dual"><div lang="en">${en}</div><div dir="rtl" lang="ar">${ar}</div></div>`
const pairText=(en,ar)=>dual(esc(en).replaceAll('\n','<br>'),tx(ar))
const menu=()=>`<div class="language"><span>Explanations</span><div role="group" aria-label="Explanation language" class="switch languageSwitch">${[['en','English'],['ar','عربي'],['both','Both']].map(([k,t])=>`<button data-mode="${k}" aria-pressed="${S.lang===k}" onclick="readIn('${k}')" >${t}</button>`).join('')}</div></div>`
function keepPlace(change){
 const item=[...document.querySelectorAll('article>section,.review,.block')].find(el=>el.getBoundingClientRect().bottom>125);
 const before=item?.getBoundingClientRect();
 change();
 if(before&&before.top<=170){
 const after=item.getBoundingClientRect(),offset=Math.max(0,100-before.top);
 const target=before.top>=0?before.top:100-offset*after.height/before.height;
 const adjust=()=>scrollTo(0,scrollY+item.getBoundingClientRect().top-target);
 adjust();requestAnimationFrame(adjust)
 }
}
function readIn(lang){
 keepPlace(()=>{
 S.lang=lang;save();bar();
 document.querySelectorAll('[data-mode]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.mode===lang));
 })
}
const meta=(...items)=>'<div class="meta">'+items.filter(Boolean).join('<i></i>')+'</div>';
const qCount=i=>allq.filter(q=>(q.l||q.f)[0]==i).length;
const cover=i=>`<div class="cover" style="--hue:${subjects[i][3]}">${covers[i]}</div>`;
function practicalBanner(){
 const open=practicalOpen();
 return `<a href="#practical" class="practicalBanner${open?'':' expired'}">
 <span class="tile" style="--tint:#e3edf8;--tone:#285782">${I('db')}</span>
 <span class="grow"><b dir="rtl" lang="ar">عملي الداتا بيز — اكتب <bdi dir="ltr">SQL</bdi> وشغّله هنا</b>
 <small dir="rtl" lang="ar">${open?'مسائل بنفس سطمبة الامتحان، بمحرر وتشغيل وتحقق فوري':'المدة خلصت، بالتوفيق في الامتحان'}</small></span>
 <span class="badge" dir="rtl" lang="ar">${open?'فاضل <span data-practical-countdown>'+practicalCountdownText()+'</span>':'انتهت'}</span></a>`
}
function home(){
 const last=byId[S.last],slides=last&&S.lastView==='slides'&&coverage(last.id);
 const position=slides?S.pos['slides:'+last.id]:null;
 const resumeRoute=slides?'slides/'+last.id+'/'+(position||0):'lesson/'+S.last+'/resume';
 return `<div class="overview"><div><h1>Semester One</h1>${meta('6 courses',topics.length+' lessons',allq.length+' questions')}</div>${menu()}</div>
 ${last?`<div class="resume">${tile(last.id[0])}<div class="grow"><small>Continue reading · ${subjects[last.id[0]][0]}${slides?' · Slide '+((position||0)+1):''}</small><h3>${esc(last.title)}</h3></div>${A(resumeRoute,'Resume '+I('left'),'go')}</div>`:''}
 <div class="grid">${subjects.map(([en,ar],i)=>{
 const a=inSub(i),n=a.filter(completed).length;
 return `<a href="#subject/${i}" class="course" ${color(i)}>${cover(i)}
 <div class="info"><div class="line"><h2>${en}</h2>${I('left')}</div>
 ${meta(a.length+' lessons',qCount(i)+' questions',n?n+' completed':'')}</div>${n?track(pct(n,a.length)):''}</a>`
 }).join('')}</div>`
}
function row(l,showCourse=false){
 return `<div class="row">${bookmark(l.id)}<div class="grow">
 ${meta(showCourse?subjects[l.id[0]][0]:'',esc(l.label),sources[l.id][1]+' pages',l.id==='2_3'?'Study extract':'',completed(l)?'<b class="done">Completed</b>':'',coverage(l.id)?'Slides '+coverage(l.id).done+'/'+coverage(l.id).total+' explained':'')}
 <h3>${A('lesson/'+l.id,esc(l.title),'')}</h3></div>
 <div class="pair">${pdf(l.id)+A('lesson/'+l.id,'Read '+I('left'),'btn soft')}</div></div>`
}
function subject(i){
 const a=inSub(i),n=a.filter(completed).length;
 return crumb(subjects[i][0])+`<div class="intro" ${color(i)}><div class="grow"><h1>${subjects[i][0]}</h1>
 ${meta(n+' of '+a.length+' complete',qCount(i)+' questions')}
 <div class="pair">${A('quiz/'+i+'/practice',I('quiz')+' Practice','btn primary')+A('quiz/'+i+'/exam',I('clock')+' Exam')+A('cards/'+i,I('cards')+' Cards')+A('written/'+i,'Problems')+(i==1?A('practical','العملي · SQL','btn soft'):'')}</div></div>${cover(i)}</div>
 ${head('Lessons',menu())}<div class="rows">${a.map(l=>row(l)).join('')}
 ${i==2?'<div class="row muted">'+I('clock')+'<div class="grow"><h3>Final lecture</h3></div>'+tag('Coming soon')+'</div>':''}</div>`+resources(i)
}
function resources(i){
 const rs=loadedSubjects[i]?courseResources[i]:Object.entries(slideManifest.resources).filter(([,r])=>r.course==i).map(([id,r])=>({id,...r}));
 let rows=rs.map(r=>`<div class="row">${I('doc')}<div class="grow">${meta(esc(r.kind),r.pages?r.pages+' pages':'',(Array.isArray(r.problems)?r.problems.length:r.problems)?(Array.isArray(r.problems)?r.problems.length:r.problems)+' problems':'')}<h3>${A('resource/'+r.id,esc(r.title),'')}</h3><p class="muted">${esc(r.summary)}</p></div><div class="pair">${A('resource/'+r.id,'Open '+I('left'),'btn soft')}</div></div>`).join('');
 if(i==1)rows+=extras.map(([id,t,b])=>`<div class="row">${I('doc')}<div class="grow"><h3>${t}</h3><p class="muted">${b}</p>${guides[id]?A('extra/'+id,'Study guide →','go'):A('quiz/1/'+id,'Practice questions →','go')}</div><div class="pair">${pdf(id,1,'View PDF')+pdf(id)}</div></div>`).join('');
 if(!rows)rows=`<div class="row muted">${I('clock')}<div class="grow"><h3>Labs & problems</h3><p class="muted">No separate lab sheets or past papers are available for this course yet.</p></div>${tag('Unavailable')}</div>`;
 return head('Lab work, problems & past papers')+'<div class="rows">'+rows+'</div>'
}
function resourcePage(r){
 const i=r.course;
 return '<div class="quiz">'+crumb(A('subject/'+i,subjects[i][0],''),'Labs & problems')+
 `<div class="titlebox"><div class="line"><h1>${esc(r.title)}</h1>${tag(esc(r.kind))}</div>${meta(r.pages?r.pages+' source pages':'',r.problems?.length?r.problems.length+' problems':'','Explanations are study explanations, not official solutions')}</div>`+
 (r.visual&&typeof vizHTML!=='undefined'?vizHTML(r.visual,'res-'+r.id):'')+
 wrap(pairText(r.summary,r.summaryAr||r.summary)+(r.objectives?.length?'<h3>Objectives</h3>'+items(r.objectives):''))+
 (r.problems||[]).map((q,j)=>wrap('<div class="eyebrow">Problem '+(j+1)+'</div><div class="question" dir="auto">'+esc(q.q).replaceAll('\n','<br>')+'</div>'+(q.visual&&typeof vizHTML!=='undefined'?vizHTML(q.visual,'prob-'+r.id+'-'+j):'')+(q.hint?'<details><summary>Hint · تلميح</summary><p dir="rtl" lang="ar">'+tx(q.hint)+'</p></details>':'')+(q.explain?'<details><summary>Explanation · الشرح</summary><p dir="rtl" lang="ar">'+tx(q.explain)+'</p></details>':''),'block')).join('')+
 '<div class="pair spaced">'+A('subject/'+i,'Back to course')+'</div></div>'
}
function slidesPage(l){
 const d=deckOf(l.id),i=l.id[0],c=coverage(l.id);
 let nav=d.slides.map(sl=>`<a href="#slides/${l.id}/${sl.n-1}" data-section="${sl.n-1}"><span>${sl.n}</span>${esc(sl.title)}</a>`).join('');
 return crumb(A('subject/'+i,subjects[i][0],''),A('lesson/'+l.id,esc(l.label),''),'Slide by slide')+
 `<div class="titlebox"><div class="line"><h1>${esc(l.title)}</h1>${coverageTag(l.id)}</div>
 <p class="muted">Every slide explained in detail · <span dir="rtl" lang="ar">شرح كل سلايد بالتفصيل، من غير ما نعدي أي سلايد</span> · Detailed explanations in Egyptian Arabic, terms in English as they appear in exams.</p>
 <div class="coverage">${track(pct(c.done,c.total))}<span>Explained <b>${c.done} of ${c.total}</b> slides</span></div>
 <div class="pair">${A('lesson/'+l.id,'Lesson summary','btn soft')+pdf(l.id,1,'View PDF ↗')+pdf(l.id)}</div></div>
 <div class="reading"><aside class="toc"><div>Slides · ${c.done}/${c.total}</div>${nav}</aside>
 <dialog id="outline" aria-label="Slides"><div class="line"><b>Slides · ${c.done}/${c.total}</b><button onclick="this.closest('dialog').close()">Close</button></div>${nav}</dialog>
 <article><div class="readerbar">${B("document.getElementById('outline').showModal()",I('list'),'outlineBtn','Slide contents')}<span class="muted">Slide-by-slide · ${c.done}/${c.total}</span><div class="fontbar"><a href="#home" class="readerHome" title="Back to courses" aria-label="Back to courses">${I('home')}</a>${B('textSize(-1)','A−','','Smaller text')+B('textSize(1)','A+','','Larger text')}</div></div>
 ${d.slides.map(sl=>`<section id="s${sl.n-1}"><div class="line"><div class="eyebrow">Slide ${sl.n} / ${d.total} &nbsp;·&nbsp; ${esc(sl.title)}</div>${pdf(l.id,sl.n)}</div>
 <p class="slideGoal" lang="en"><b>Goal:</b> ${esc(sl.goal)}</p>
 ${sl.visual&&typeof vizHTML!=='undefined'?vizHTML(sl.visual,'s'+sl.n):''}
 <div dir="rtl" lang="ar" class="arText"><p>${tx(sl.explain)}</p></div>
 ${sl.example?(/\n|;|\{|#include/.test(sl.example)?'<pre><code>'+esc(sl.example)+'</code></pre>':'<p dir="auto" class="exampleText"><b>Example:</b> '+tx(sl.example)+'</p>'):''}
 ${sl.mistake?'<div class="warn slideWarn"><h3>Common mistake · <span dir="rtl" lang="ar">غلطة شائعة</span></h3><p dir="rtl" lang="ar">'+tx(sl.mistake)+'</p></div>':''}
 ${sl.check?'<details class="checkQ"><summary>Check yourself · <span dir="rtl" lang="ar">اختبر نفسك</span></summary><p dir="auto">'+tx(sl.check.q)+'</p>'+(sl.check.hint?'<details><summary>Hint · تلميح</summary><p dir="rtl" lang="ar">'+tx(sl.check.hint)+'</p></details>':'')+'<details><summary>Answer · الإجابة</summary><p dir="rtl" lang="ar">'+tx(sl.check.answer)+'</p></details></details>':''}
 <div class="pair spaced">${sl.n>1?A('slides/'+l.id+'/'+(sl.n-2),'← Slide '+(sl.n-1),'btn soft'):''}${sl.n<d.total?A('slides/'+l.id+'/'+sl.n,'Slide '+(sl.n+1)+' →','btn soft'):A('lesson/'+l.id,'Back to lesson','btn primary')}</div>
 </section>`).join('')}
 </article></div>`
}
const items=(xs,ar=false,el='ol')=>'<'+el+'>'+xs.map(x=>'<li>'+(ar?tx(x):esc(x))+'</li>').join('')+'</'+el+'>';
function problem(l){
 const a=arMap[l.id];
 return `<div class="question">${pairText(l.problem,a.problem)}</div><details><summary>Hint</summary>${pairText(l.hint,a.hint)}</details><details><summary>Step-by-step solution</summary>${dual(items(l.steps),items(a.steps,true))}</details>`
}
function lesson(l){
 const i=l.id[0],next=inSub(i)[inSub(i).indexOf(l)+1],a=arMap[l.id],n=l.sections.length;
 S.last=l.id;S.lastView='lesson';save();
 let nav=[...l.sections.map(s=>s.en),'Worked example','Key takeaways','My notes'].map((title,j)=>`<a href="#lesson/${l.id}/${j}" data-section="${j}"><span>${String(j+1).padStart(2,'0')}</span>${esc(title)}</a>`).join('');
 return crumb(A('subject/'+i,subjects[i][0],''),esc(l.label))+`
 <div class="titlebox"><div class="line"><h1>${esc(l.title)}</h1>${bookmark(l.id)}</div>
 <div class="pair">${A('quiz/'+l.id+'/practice',I('quiz')+' Practice','btn primary')+A('cards/'+l.id,I('cards')+' Cards')+pdf(l.id,1,'View PDF ↗')+pdf(l.id)}${sources[l.id][0].endsWith('.pptx')?'<a class="btn" download href="pdf/'+l.id+'.pptx">PPTX</a>':''}</div>
 ${l.id==='2_3'?'<p class="muted">Study extract · PDF pages 1–17. Practical reconnaissance examples are omitted.</p>':''}
 ${l.id==='2_0'?'<p><a class="go" target="_blank" rel="noopener" href="https://csrc.nist.gov/pubs/fips/197/final">Correction to p. 7 · NIST FIPS 197 ↗</a></p>':''}</div>
 ${coverage(l.id)?`<div class="coverageBanner">${I('list')}<div class="grow"><h3>Slide by slide · <span dir="rtl" lang="ar">شرح كل سلايد بالتفصيل</span></h3><p class="muted">Explained ${coverage(l.id).done} of ${coverage(l.id).total} slides — none skipped.</p>${track(pct(coverage(l.id).done,coverage(l.id).total))}</div>${A('slides/'+l.id,'Open slides '+I('left'),'btn primary')}</div>`:''}
 <div class="reading"><aside class="toc"><div>In this lesson</div>${nav}</aside>
 <dialog id="outline" aria-label="In this lesson"><div class="line"><b>In this lesson</b><button onclick="this.closest('dialog').close()">Close</button></div>${nav}</dialog>
 <article><div class="readerbar">${B("document.getElementById('outline').showModal()",I('list'),'outlineBtn','Lesson contents')}${menu()}<div class="fontbar"><a href="#home" class="readerHome" title="Back to courses" aria-label="Back to courses">${I('home')}</a>${B('textSize(-1)','A−','','Smaller text')+B('textSize(1)','A+','','Larger text')}</div></div>
 <div class="lead">${pairText(l.intro,a.intro)}</div>
 ${l.sections.map((s,j)=>{
 let alt=a.sections[j];
 let code=s.code||alt.code||'';
 return `<section id="s${j}"><div class="line"><div class="eyebrow">${String(j+1).padStart(2,'0')} &nbsp; / &nbsp; ${esc(s.en)}</div>${pdf(l.id,s.p)}</div>
 ${dual('<h2>'+esc(s.t)+'</h2><p>'+esc(s.body).replaceAll('\n','<br>')+'</p>','<h2>'+tx(alt.t)+'</h2><p>'+tx(alt.body)+'</p>')}
 ${code?'<pre><code>'+esc(code)+'</code></pre>':''}</section>`
 }).join('')}
 <section id="s${n}"><h2>Worked example</h2>${problem(l)}<div class="lab" id="lab"></div></section>
 <section id="s${n+1}"><div class="warn"><h3>Common mistake</h3>${pairText(l.trap,a.trap)}</div><h2>Key takeaways</h2>${dual(items(l.recap,false,'ul'),items(a.recap,true,'ul'))}</section>
 <section id="s${n+2}"><h2>My notes</h2><textarea dir="auto" rows="4" aria-label="Lesson notes" placeholder="Write a reminder or a question…">${esc(S.notes[l.id])}</textarea><small>Saved automatically in this browser.</small>
 <div class="pair spaced">${B("finishLesson('"+l.id+"')",(completed(l)?'Completed ✓':'Mark complete'),'primary complete')+A('quiz/'+l.id+'/practice','Practice')+(next?A('lesson/'+next.id,'Next lesson '+I('left')):A('subject/'+i,'Back to course'))}</div></section></article></div>`
}
function finishLesson(id){toggle('done',id);$('.complete').textContent=S.done.includes(id)?'Completed ✓':'Mark complete';toast(S.done.includes(id)?'Progress saved':'Marked as incomplete')}
function textSize(change){keepPlace(()=>{S.size=Math.min(22,Math.max(15,(S.size||17)+change));document.documentElement.style.setProperty('--size',S.size+'px');save()})}

function options(value,values){return values.map(([id,t])=>'<option value="'+id+'" '+(value==id?'selected':'')+'>'+t+'</option>').join('')}
const subjectOptions=()=>options(sub,[['all','All courses'],...subjects.map((s,i)=>[i,s[0]]),...(byId[sub]?[[sub,byId[sub].title]]:[])]);
function scope(list){return list.filter(q=>sub==='all'||(q.l||q.f)===sub||(q.l||q.f)[0]===sub)}
function pool(){
 let qs=scope(allq);
 if(source=='wrong')return qs.filter(q=>S.wrong.includes(q.id));
 if(source=='new')return qs.filter(q=>!q.f);
 if(source=='tf')return qs.filter(q=>q.ops.length===2);
 if(source=='mc')return qs.filter(q=>q.ops.length>2);
 if(source.startsWith('1_'))return qs.filter(q=>q.f===source);
 return qs
}
function setup(){
 let qs=pool(),size=Math.min(count=='all'?qs.length:+count,qs.length);
 return '<div class="quiz">'+crumb('Practice')+wrap('<h1>Test yourself</h1><p class="muted">Practice gives instant feedback. A timed exam allows one minute per question and shows solutions after submission.</p><div class="switch spaced">'+B("mode='practice';refreshQ()",'Practice',(mode=='practice'?'active ':'')+'wide')+B("mode='exam';refreshQ()",'Timed exam',(mode=='exam'?'active ':'')+'wide')+'</div>'+
 '<label>Course<select id="scope" onchange="sub=this.value;source=\'all\';refreshQ()">'+subjectOptions()+'</select></label><label>Question set<select id="pool" onchange="source=this.value;refreshQ()">'+options(source,[['all','All questions'],['new','Lesson questions'],['mc','Multiple choice'],['tf','True or false'],['wrong','Previous mistakes'],...(['all','1'].includes(sub)?[['1_7','Database bank · Multiple choice'],['1_6','Database bank · True or false']]:[])])+'</select></label><label>Number of questions<select onchange="count=this.value;refreshQ()">'+options(count,[[5,'5 questions'],[10,'10 questions'],[20,'20 questions'],['all','All available']])+'</select></label>'+
 '<div class="line"><span class="muted">Available · '+qs.length+' questions</span>'+(size?B('startQuiz()','Start · '+size+' questions'+(mode=='exam'?' · '+size+' min':''),'primary'):'<span>No questions match this selection.</span>')+'</div>')+
 wrap('<h3>Written problems</h3><p class="muted">Try a problem, then compare your reasoning with the worked solution.</p>'+A('written/'+sub,'View problems '+I('left'),'go'))+'</div>'
}
function refreshQ(){main.innerHTML=setup()}
function startQuiz(custom){
 let a=shuf(pool());
 if(sub=='all'&&source=='all'&&!custom){
  const groups=subjects.map((_,i)=>a.filter(q=>(q.l||q.f)[0]==i));a=[];
  while(groups.some(g=>g.length))for(const g of shuf(groups))if(g.length)a.push(g.pop())
 }
 let qs=(custom||a.slice(0,count==='all'?a.length:+count)).map(q=>({...q,choices:q.ops.length===2?['True','False']:shuf(q.ops)}));
 if(!qs.length)return;
 run={qs,mode,i:0,ans:[],end:Date.now()+60000*qs.length,sub,source};saveRun();showQ()
}
function saveRun(){sessionStorage.setItem('sharhQuizEN',JSON.stringify(run))}
function reason(q){
 const title=q.f?pdf(q.f,q.p,'Q'+q.n+' · p. '+q.p):A('lesson/'+q.l,esc(byId[q.l].title),'go');
 const ar=q.f?answerAR[q.id]:arMap[q.l].quiz[Number(q.id.split('q')[1])][2];
 return '<div class="feedback"><small>Correct answer</small><h3>'+esc(q.ops[0])+'</h3>'+pairText(q.why,ar||q.why)+title+'</div>'
}
function tick(){
 if(!run||run.mode!=='exam')return;
 let left=Math.ceil((run.end-Date.now())/1000);
 if(left<=0)return result(true);
 $('#timer').textContent=Math.floor(left/60)+':'+String(left%60).padStart(2,'0')
}
function showQ(){
 clearInterval(clock);
 const {i,qs,ans,mode}=run,q=qs[i],locked=ans[i]!==undefined&&mode==='practice';
 main.innerHTML='<div class="quiz">'+wrap('<div class="line">'+tag(subjects[(q.l||q.f)[0]][0])+'<span>Question '+(i+1)+' of '+qs.length+'</span><b id="timer" dir="ltr"></b></div>'+track(pct(i+1,qs.length))+'<small>'+(q.f?'Source question '+q.n:byId[q.l].label)+' · '+(q.ops.length==2?'True or false':'Multiple choice')+'</small><h2 dir="auto">'+esc(q.q)+'</h2>'+
 q.choices.map((op,j)=>'<button dir="auto" class="answer '+(locked?(op===q.ops[0]?'yes':ans[i]===op?'no':''):ans[i]===op?'soft saved':'')+'" '+(locked?'disabled':'')+' onclick="answer('+j+')">'+esc(op)+'</button>').join('')+
 (locked?'<strong class="'+(ans[i]===q.ops[0]?'yes':'no')+'">'+(ans[i]===q.ops[0]?'Correct ✓':'Incorrect')+'</strong>'+menu()+reason(q):'')+
 '<div class="line spaced">'+(i?B('stepQ(-1)','Previous'):'<span></span>')+(ans[i]!==undefined?B('stepQ(1)',i===qs.length-1?'Submit':'Next question','primary'):'<small>Choose an answer to continue</small>')+'</div>')+'</div>';
 if(mode==='exam'){clock=setInterval(tick,500);tick()}
}
function record(q,a){if(S.answers[q.id]===undefined)S.answers[q.id]=[];S.answers[q.id].push(a);S.wrong=S.wrong.filter(x=>x!==q.id);if(q.ops[0]!==a)S.wrong.push(q.id)}
function answer(j){let {i,qs,ans,mode}=run,q=qs[i];if(mode==='exam'&&Date.now()>=run.end)return result(true);if(mode=='practice'&&ans[i]!==undefined)return;ans[i]=q.choices[j];if(mode==='practice'){record(q,ans[i]);save()}saveRun();showQ()}
function stepQ(n){if(run.i+n===run.qs.length)return result(false);run.i+=n;saveRun();showQ();scrollTo(0,0)}
function result(expired){
 clearInterval(clock);const {qs,ans,mode:m}=run;
 const errors=qs.filter((q,i)=>q.ops[0]!==ans[i]);if(m==='exam')qs.forEach((q,i)=>record(q,ans[i]??null));
 const score=qs.length-errors.length;
 S.history.unshift([new Date().toLocaleDateString('en-GB'),score,qs.length,m,sub]);save();sessionStorage.removeItem('sharhQuizEN');run=null;
 main.innerHTML='<div class="quiz">'+wrap(tag(expired?'Time is up':'Result')+'<h1>'+pct(score,qs.length)+'%</h1><p>You got '+score+' out of '+qs.length+' correct.</p><div class="pair spaced">'+(errors.length?B('retry()','Retry mistakes','primary'):'')+B('refreshQ()','New session')+A('progress','Progress')+'</div>')+head('Answer review',menu())+qs.map((q,i)=>wrap('<b class="'+(q.ops[0]===ans[i]?'yes':'no')+'">'+(i+1)+' · '+(q.ops[0]===ans[i]?'Correct':'Review')+'</b><h3 dir="auto">'+esc(q.q)+'</h3><p>Your answer <bdi>'+esc(ans[i]??'Unanswered')+'</bdi></p>'+reason(q))).join('')+'</div>';
 window.retry=()=>{mode='practice';startQuiz(errors);scrollTo(0,0)};scrollTo(0,0)
}
function flash(reset=false){
 if(reset){deck=scope(cards);pointer=0;turned=false}
 let c=deck[pointer];
 main.innerHTML='<div class="quiz">'+crumb('Flashcards')+wrap('<div class="line"><h1>Flashcards</h1>'+menu()+'</div><select class="spaced" aria-label="Course" onchange="sub=this.value;flash(true)">'+subjectOptions()+'</select><div class="line">'+tag(subjects[c.l[0]][0])+'<span>'+(pointer+1)+' / '+deck.length+'</span>'+B("deck=shuf(deck);pointer=0;turned=false;flash()",'Shuffle')+'</div>'+track(pct(deck.filter(a=>S.known.includes(a.id)).length,deck.length))+
 B("turned=!turned;flash()",(turned?pairText(c.a,arMap[c.l].cards[Number(c.id.split('c')[1])][1]):'<bdi>'+esc(c.q)+'</bdi>')+'<small>'+(turned?'Flip back':'Tap to reveal')+'</small>','flash '+(turned?'back':''))+
 '<div class="line">'+B('cardMove(-1)','Previous')+B("toggle('known','"+c.id+"');flash()",S.known.includes(c.id)?'Learned ✓':'Mark as learned','soft')+B('cardMove(1)','Next','primary')+'</div><p class="muted">Learned '+deck.filter(a=>S.known.includes(a.id)).length+' of '+deck.length+'</p>'+A('lesson/'+c.l,byId[c.l].title,'go'))+'</div>'
}
function cardMove(d){pointer=(pointer+d+deck.length)%deck.length;turned=false;flash()}
function progress(){return crumb('Progress')+head('Your progress','<small>Progress is saved in this browser.</small>')+'<div class="grid">'+[['Lessons completed',S.done.length,topics.length],['Questions attempted',Object.keys(S.answers).length,allq.length],['Cards learned',S.known.length,cards.length]].map(([t,n,d])=>wrap('<h3>'+t+'</h3><h2>'+n+' of '+d+'</h2>'+track(pct(n,d)))).join('')+'</div>'+head('Recent attempts',A('quiz/all/wrong','Practice mistakes · '+S.wrong.length,'btn primary'))+'<div class="rows">'+(S.history.slice(0,20).map(([date,n,d,m,k])=>'<div class="row"><b class="grow">'+(m==='exam'?'Exam':'Practice')+' · '+(byId[k]?.title||subjects[k]?.[0]||'All courses')+'</b><small>'+date+'</small>'+tag(n+' of '+d)+'</div>').join('')||empty('Your first result will appear here.'))+'</div>'+head('My notes')+(topics.filter(l=>S.notes[l.id]?.trim()).map(l=>wrap(A('lesson/'+l.id+'/'+(l.sections.length+2),l.title,'go')+'<p dir="auto">'+esc(S.notes[l.id])+'</p>')).join('')||'Open any lesson to write your first note.')}
function written(){return '<div class="quiz">'+crumb('Written problems')+head('Written problems',menu())+scope(topics.map(l=>({l:l.id}))).map(({l:id})=>{let l=byId[id];return wrap(A('lesson/'+id,l.title,'go')+problem(l)+'<textarea dir="auto" aria-label="Your solution" placeholder="Write your solution here…" oninput="S.notes[\'work'+id+'\']=this.value;save()">'+esc(S.notes['work'+id])+'</textarea>')}).join('')+'</div>'}


const arGuides={
'1_0':[
[2,'فهم النظام','ارسم حد للنظام اللي بتمثّله. في مكتبة، الكتاب بيانات، وأسلوب تخزين رقم الكتاب جزء من وصف البيانات. فرّق بين مسؤول الصلاحيات والمستخدم اللي بيسجل الإعارة.'],
[7,'هيكل القاعدة','تتبّع الطلب من واجهة المستخدم لمخطط القاعدة ثم التخزين. تغيير الفهرس من غير تغيير الجداول مثال لاستقلالية التخزين.'],
[13,'الرسم','حط الطلاب والمقررات ككيانات، والتسجيل كعلاقة. لو الدرجة بتتحدد لطالب في مقرر، اربطها بالتسجيل.'],
[17,'التخصيص في EER','ابدأ بكيان الشخص ووزّع الصفات المشتركة على الأصل. هل الشخص ممكن يكون طالب وموظف في نفس الوقت؟ ده يحدد التداخل. هل كل شخص لازم ينتمي لفرع؟ ده يحدد الشمول.'],
[19,'إنشاء الجداول','اعمل الجدول المرجعي الأول. جرّب إدخال مفتاح مكرر ثم مرجع مش موجود وفسّر سبب رفض كل حالة.'],
[23,'الاستعلامات','حدّد الجدول، اختار الصفوف بشرط WHERE، ثم الأعمدة. اتأكد هل التكرار منطقي قبل ما تستخدم DISTINCT.'],
[25,'التجميع والتدريب','عدّ العاملين لكل قسم. WHERE بتفلتر الصفوف قبل التجميع وHAVING بتفلتر المجموعات بعد الحساب. راجع أمثلة الاستعلامات من ص ٢٧.','SELECT DeptID, COUNT(*) AS total\nFROM Employee\nGROUP BY DeptID\nHAVING COUNT(*) > 2;'],
[51,'العروض','الـView بتدي اسم لاستعلام قابل لإعادة الاستخدام. اختار الأعمدة المطلوبة بس وجرّب الاستعلام على العرض بعد تغيير البيانات الأصلية.'],
[53,'الجبر','استخدم الاختيار لتقليل الصفوف، والإسقاط لتحديد الأعمدة، والربط لما تحتاج معلومة من جدول تاني.'],
[55,'التطبيع','اكتب الاعتماديات وحدّد المفاتيح المرشحة. افحص التكرار والاعتماد الجزئي والمتعدي، وبعد التقسيم تأكد إن الربط يرجّع الصفوف الأصلية.']],
'1_5':[
[1,'طريقة الرسم','استخرج الأسماء ككيانات محتملة، والأفعال كعلاقات. حدّد مفتاح كل كيان. اسأل عن الحد الأقصى والحد الأدنى لكل طرف لوحده قبل رسم الخطوط.'],
[2,'التسجيل في الجامعة','كل طالب بيسجل في مقررات، والمقرر ممكن يسجّل فيه طلاب كتير. الدرجة تخص العلاقة لأنك محتاج تعرف الطالب والمقرر مع بعض. تدريس المقرر إجباري من جهة المقرر.','ENROLLED_IN(Student_ID, Course_code, Grade)\nPK = (Student_ID, Course_code)'],
[4,'إعارة الكتب','فرّق بين الكتاب والنسخة. رقم النسخة ممكن يتكرر مع كتاب تاني، فهويتها الكاملة بتشمل ISBN. تاريخ الإعارة بيفرّق بين إعارتين لنفس العضو ونفس النسخة.','COPY(ISBN, Copy_no)\nLOAN(Member_ID, ISBN, Copy_no, Loan_date)'],
[6,'المستشفى','لو طبيب بيشرف على طبيب تاني فده نفس الكيان بدورين مختلفين. في العلاقة الثلاثية اسأل هل تقسيمها لعلاقتين هيفقد ارتباط الأطراف الثلاثة في نفس الواقعة.'],
[8,'قبل التسليم','اتأكد إن كل علاقة ليها اسم، وكل صفة مرتبطة بصاحبها، والكيان الضعيف واضح مع مالكه. راجع مشاركة الأطراف وفق نص المسألة.']],
'1_4':[[1,'سؤال الإكمال · ١٠ درجات','جرّب تسترجع المصطلح من تعريفه. وصف البيانات اسمه Metadata، وإخفاء تفاصيل التخزين اسمه Data Abstraction. منع تعارض المستخدمين هو Concurrency Control، وتنفيذ المعاملة بالكامل أو إلغاؤها هو Atomicity.'],
[1,'كمّل من غير خلط','Cardinality Ratio للحد الأقصى للمشاركة، وDegree لعدد أنواع الكيانات المشاركة. الـQuery Optimizer بيختار خطة التنفيذ. الشيء المُمثّل اسمه Entity، ومختص تحديد البيانات وبنيتها Database Designer، والصفة اللي بتجمع تركيب وتعدد قيم Complex Attribute.'],
[2,'إمكانات DBMS · درجتان','اذكر الحد من التكرار، وتقييد الوصول، والتخزين المستمر، والنسخ والاسترجاع، وتنوع الواجهات وفرض القيود. مثال يوضح الفكرة هو رفض تسجيل درجة لطالب غير موجود.'],
[2,'مقارنة الاستقلالية · ٣ درجات','تغيير الفهرس من غير ما تغيّر المخطط المفاهيمي استقلالية فيزيائية. تقسيم جدول مع الحفاظ على واجهة التطبيقات القديمة استقلالية منطقية. الأخيرة أصعب لأن تغيير البنية والعلاقات ممكن يؤثر على أكتر من واجهة.']]
};
function lab(id){
 const el=$('#lab');if(!el)return;
 const cells=(a,fn=()=>false)=>'<div dir="ltr" class="pair">'+a.map((x,i)=>'<b class="cell '+(fn(x,i)?'lit':'')+'">'+x+'</b>').join('')+'</div>';
 let a=[2,5,8],v=0,seq=9,j=0;
 const draw=()=>{
 let title,t='',buttons=[],i=id[0];
 if(id==='3_8'||id==='3_7'||id==='3_6'){
  title='Explore eight-bit numbers';
  let n=v||0;let binary=n.toString(2).padStart(8,'0');
  t=cells(binary.split(''),x=>x==='1')+'<output dir="ltr">Decimal '+n+' · Octal '+n.toString(8)+' · Hex '+n.toString(16).toUpperCase()+'</output>';
  t+='<p>Signed value in two’s complement <bdi>'+(n>=128?n-256:n)+'</bdi></p><pre>Gray   '+(n^(n>>1)).toString(2).padStart(8,'0')+'\nBCD    '+String(n).split('').map(c=>(+c).toString(2).padStart(4,'0')).join(' ')+'</pre><input type="range" min="0" max="255" value="'+n+'" aria-label="Decimal value">';
  buttons=[['−1',()=>v=(v+255)%256],['153',()=>v=153],['+1',()=>v=(v+1)%256]]
 }else if(id==='3_3'||id==='3_0'||id==='3_4'){
  title='Karnaugh map';
  let order=[0,1,3,2,4,5,7,6];if(!j){v=245;j=1}
  let table='<div class="kmap" dir="ltr"><b>A / BC</b><b>00</b><b>01</b><b>11</b><b>10</b>';
  order.forEach((n,k)=>{if(k%4===0)table+='<b>'+Math.floor(k/4)+'</b>';table+='<button class="'+(v>>n&1?'primary':'')+'" aria-label="m'+n+'">'+(v>>n&1)+'</button>';buttons.push(['',()=>v^=1<<n])});
  let f=[0,1,2,3,4,5,6,7];el.innerHTML='<h3>'+title+'</h3>'+pairText('Toggle a cell to update the minterms and maxterms. In Gray order the first and last columns differ by one bit, so they are adjacent.','اضغط على أي خلية وراقب تغيّر حدود الدالة. في ترتيب Gray، أول عمود وآخر عمود بينهم فرق بت واحد، فممكن تجمعهم مع بعض.')+''+table+'</div><pre>F = Σm('+f.filter(x=>v>>x&1).join(',')+')\nF = ΠM('+f.filter(x=>!(v>>x&1)).join(',')+')</pre>'+(v===245?pairText('Group the row where A = 1, then group the outer columns. The result is F = A + C′.','جمّع الصف اللي فيه A = 1، وبعدها جمّع العمودين اللي على الطرفين. فيهم C = 0، فالناتج F = A + C′.'):'')+'<button class="spaced">Reset example</button>';
  el.querySelectorAll('button').forEach((b,k)=>b.onclick=()=>{if(k===8)v=245;else buttons[k][1]();draw()});return
 }else if(id==='3_2'){
  title='Full adder';let x=v>>2,y=(v>>1)&1,z=v&1;
  t='<output dir="ltr">A = '+x+'　 B = '+y+'　 Cin = '+z+'</output>'+cells(['Sum = '+((x+y+z)%2),'Cout = '+(x+y+z>>1)])+pairText('Toggle the input bits. The sum is the units bit. A carry appears when at least two inputs are 1.','غيّر قيم المداخل. خانة الآحاد هي Sum. لو عندك اتنين أو تلاتة من المداخل قيمتهم 1، هيطلع حمل للخانة اللي بعدها.');
  buttons=[['A',()=>v^=4],['B',()=>v^=2],['Cin',()=>v^=1]]
 }else if(id==='2_0'){
  title='Select the AES key size';let rounds=[10,12,14][j];t=pairText('The block stays at 128 bits. Number of rounds '+rounds,'حجم الكتلة ثابت عند 128 بت. مع المفتاح اللي اخترته، عدد الجولات '+rounds)+ '<pre>AddRoundKey × '+(rounds+1)+'\nMixColumns  × '+(rounds-1)+'\nWords       = '+(4*(rounds+1))+'</pre>';buttons=[128,192,256].map((x,k)=>['AES-'+x,()=>j=k])
 }else if(id==='2_3'){
  title='Caesar cipher';t='<output dir="ltr">ZOO → '+[25,14,14].map(n=>String.fromCharCode(65+(n+v)%26)).join('')+'</output><p>Shift by '+v+'</p><input type="range" min="0" max="25" value="'+v+'" aria-label="Shift">';buttons=[['−1',()=>v=(v+25)%26],['+1',()=>v=(v+1)%26]]
 }else if(id==='2_4'||(i==='4'&&id!=='4_2')||(i==='1'&&!['1_2','1_9'].includes(id))){
 const situations={
 '1_12':["Two people try to reserve the last seat in a class. What prevents double booking?", "Concurrency Control", "Backup", "Catalog", "Concurrency control coordinates overlapping operations. A backup or a table definition alone cannot resolve the race.", "التحكم في التزامن بينظّم العمليات المتداخلة. الاسترجاع بعد عطل ووصف الجداول مش هيحلّوا السباق."],
 '1_11':["Who grants access and monitors database operations?", "DBA", "End User", "Designer", "A designer plans the structure, an end user runs tasks, and the database administrator manages access and operations.", "المصمم بيحدّد البنية، والمستخدم بينفّذ شغله، وإدارة الوصول والتشغيل مسؤولية مدير القاعدة."],
 '1_8':["A new index leaves the tables and application unchanged. What kind of independence is this?", "Physical", "Logical", "External View", "Only the storage level changed. Logical independence would protect applications from a conceptual schema change.", "إضافة الفهرس غيّرت طريقة التخزين بس، وده استقلال مادي. الاستقلال المنطقي يسمح بتعديل المخطط المفاهيمي مع الحفاظ على واجهات التطبيقات."],
 '1_3':["A client calls an API, which contacts a database. How many logical tiers are there?", "3", "2", "1", "The interface, application logic and data management each form one tier.", "الواجهة ومنطق التطبيق وإدارة البيانات تلات أدوار منفصلة."],
 '1_10':["A student can take many courses. Each course can have many students. Which relationship fits?", "M:N", "1:N", "1:1", "Both sides allow multiple records. A grade belongs to one particular enrollment.", "من الطرفين الحد الأقصى أكتر من واحد. الدرجة تخص واقعة التسجيل."],
 '1_1':["The only candidate key is (student ID, course ID). A non-key student name depends only on student ID. Which normal form fails first after 1NF?", "2NF", "3NF", "BCNF", "This is a partial dependency. Move student details into their own table.", "الاسم معتمد على جزء من المفتاح. افصل بيانات الطالب عن تسجيل المقرر."],
 '2_4':["The portal works and grades are correct, but every student can see everyone else’s marks. Which property failed?", "Confidentiality", "Integrity", "Availability", "The information was disclosed to the wrong audience. This is a confidentiality problem.", "كل طالب قدر يشوف درجات زمايله من غير صلاحية. الدرجات لسه صحيحة والموقع شغّال، لكن سرّية البيانات اتكشفت."],
 '4_5':["A new technology is the main risk. Which approach reassesses that risk in every cycle?", "Spiral", "Waterfall", "Code and Fix", "Risk analysis is an explicit part of each turn of the spiral.", "النموذج الحلزوني بيحط تحليل المخاطر في كل دورة."],
 '4_3':["A team works in short fixed cycles with a Product Owner and a Sprint Review. Which method fits?", "Scrum", "Waterfall", "Code and Fix", "The Product Owner and the Sprint Review are distinctive parts of Scrum.", "في Scrum، صاحب المنتج بيرتّب الأولويات، وفي نهاية كل Sprint الفريق بيراجع اللي أنجزه مع أصحاب المصلحة."],
 '4_4':["Review has three tasks and a work-in-progress limit of three. What should the team do?", "Finish a review", "Add a fourth task", "Start more work", "Completing a review frees capacity without exceeding the limit.", "إنهاء مهمة بيفتح سعة من غير ما تتجاوز حد WIP أو تزود التكدّس."],
 '4_0':["An application needs to move to a new operating system with minimal changes. What matters most?", "Portability", "Integrity", "Reliability", "Portability describes how readily software can move to a new environment.", "قابلية النقل بتقيس سهولة التكيّف مع بيئة تشغيل مختلفة."],
 '4_1':["Registration accepts 12 to 18 credits inclusive. Which set best tests the boundaries?", "11,12,13,17,18,19", "14,15,16", "12,18", "Try the values on, just below and just above each limit to catch an incorrect comparison.", "جرّب عند كل حد وتحته وفوقه مباشرة عشان تكتشف خطأ المقارنة."]
 };
 let [question,right,b,c,why,arabic]=situations[id];if(!j){a=shuf([right,b,c]);j=1}
 title='Check your understanding';t='<p>'+question+'</p><div class="scenario">'+(v?(v===right?'Correct. ':'Try again. ')+pairText(why,arabic):'')+'</div>';buttons=a.map(x=>[x,()=>v=x])
 }else
 if(i==='0'){
  let lifo=id==='0_0',tree=id==='0_1',front=id==='0_3';title=tree?'Trace a tree traversal':lifo?'Stack operations':front?'Insert at the head':id==='0_2'?'Queue operations':'Move a pointer through an array';
  if(tree){let orders=[[5,2,8],[2,5,8],[2,8,5]];t='<div dir="ltr">'+cells([5])+'<div style="text-align:center">↙　　 ↘</div>'+cells([2,8])+'</div><output>'+'<bdi dir="ltr">'+orders[j].join(' → ')+'</bdi>'+'</output>';buttons=['Preorder','Inorder','Postorder'].map((x,k)=>[x,()=>j=k])}
  else if(id==='0_4'){t=cells(a,(x,k)=>k===j)+'<output dir="ltr">p = arr + '+j+' &nbsp; → &nbsp; *p = '+a[j]+'</output>';buttons=[['Previous',()=>j=Math.max(0,j-1)],['Next',()=>j=Math.min(2,j+1)],['(*p)++',()=>a[j]++]]}
  else{t=cells(a,(x,k)=>k===(lifo?a.length-1:0))+'<output>'+(v?'Removed '+v+' · ':'')+(a.length?'The highlighted element leaves next.':'The structure is empty.')+'</output>';buttons=[[lifo?'Push':front?'Add head':'Enqueue',()=>{if(a.length>=8)return toast('This demo holds eight items.');front?a.unshift(seq++):a.push(seq++);v=0}],[lifo?'Pop':front?'Delete head':'Dequeue',()=>{if(!a.length)return toast('There are no items to remove.');v=lifo?a.pop():a.shift()}]]}
 }else if(i==='3'){
 title='Toggle the input bits';const x=(v>>1)&1,y=v&1;
 t='<output dir="ltr">A = '+x+'　 B = '+y+'</output>'+cells(['AND '+(x&y),'OR '+(x|y),'XOR '+(x^y)])+'<output>Active decoder output</output>'+cells(['D0','D1','D2','D3'],(_,k)=>k===v);
 buttons=[['Toggle A',()=>v^=2],['Toggle B',()=>v^=1]]
 }else if(i==='1'){
 title='Compare query results';
 const rows=[['Mona',90],['Omar',55],['Ali',74]];
 t='<pre>'+['SELECT * FROM Student;','SELECT * FROM Student WHERE grade >= 60;','SELECT name FROM Student;'][j]+'</pre><output>'+rows.filter(x=>j!==1||x[1]>=60).map(x=>cells(j===2?x.slice(0,1):x)).join('')+'</output>';
 buttons=['All rows','Select rows','Project a column'].map((x,k)=>[x,()=>j=k])
 }else if(i==='2'){
 title='Change a bit to see the XOR result';let bit=n=>n.toString(2).padStart(4,'0');
 t='<output dir="ltr">'+bit(v)+' ⊕ 0110 = '+bit(v^6)+'</output>'+cells(bit(v).split(''),x=>x==='1');buttons=[8,4,2,1].map((x,k)=>['Bit '+(3-k),()=>v^=x])
 }else if(i==='4'){
 title='Choose a migration plan';
 t='<p>A payroll system needs an immediate fallback. The budget covers running two systems.</p><output>'+pairText(['Select a deployment method.','Direct cutover switches off the old system. That makes immediate fallback difficult.','Correct. Parallel operation lets staff compare results and switch back at an extra cost.','Phased deployment replaces parts of a system in stages. Both complete systems may not run together.'][j],['اختار طريقة الانتقال للنظام الجديد.','التحويل المباشر بيوقف النظام القديم، فالرجوع الفوري صعب.','صح. التشغيل المتوازي بيخلّيك تقارن النتيجتين وترجع للنظام القديم فورًا، بس بتكلفة أعلى.','التنفيذ على مراحل بيغيّر كل جزء في وقت مختلف، ومش بيضمن إن النظامين كاملين شغالين مع بعض.'][j])+'</output>';buttons=['Direct','Parallel','Phased'].map((x,k)=>[x,()=>j=k+1])
 }else{
 title='Explore the calculation';let min=1,max=6,caption='',out='';
 if(id==='5_0'){max=12;caption='Waiting time in hours at a rate of 0.5 per hour';out='P(X > '+(v||1)+') = '+Math.exp(-.5*(v||1)).toFixed(4)}
 else if(['5_1','5_3'].includes(id)){min=0;caption='Heads in six independent tosses of a fair coin';out='P(X = '+v+') = '+[1,6,15,20,15,6,1][v]+' / 64'}
 else if(id==='5_7'){min=2;max=10;caption='People available for a choice of two';let n=v||2;out='P(n,2) = '+n*(n-1)+'   •   C(n,2) = '+n*(n-1)/2}
 else if(id==='5_2'){min=0;max=10;caption='Upper bound in tenths for the density f(x) = 2x on [0, 1]';out='F('+(v/10)+') = '+(v*v/100)}
 else if(id==='5_4'){max=99;caption='Percentage supplied by factory A. Defect rates are 4% at A and 1% at B.';let p=(v||1)/100;out='P(A | defect) = '+(p*.04/(p*.04+(1-p)*.01)).toFixed(4)}
 else{caption='Upper limit on a fair die'+(id==='5_5'?' given an even result':'');let n=v||1;out='P(X ≤ '+n+(id==='5_5'?' | even) = '+Math.floor(n/2)+' / 3':') = '+n+' / 6');t=cells([1,2,3,4,5,6],x=>x<=n&&(id!=='5_5'||x%2===0))}
 const captionAR={'5_0':'وقت الانتظار بالساعات لما المعدل 0.5 في الساعة','5_1':'عدد مرات ظهور الصورة في 6 رميات مستقلة لعملة عادلة','5_3':'عدد مرات ظهور الصورة في 6 رميات مستقلة لعملة عادلة','5_7':'عدد الأشخاص المتاحين لاختيار شخصين','5_2':'الحد الأعلى بالأعشار لكثافة 2x بين صفر وواحد','5_4':'نسبة إنتاج المصنع A بالمئة. نسبة المعيب في A تساوي 4% وفي B تساوي 1%.','5_5':'أكبر قيمة بنحسب لحدّها على نرد عادل، بشرط إن النتيجة زوجية'}[id]||'أكبر قيمة بنحسب لحدّها على نرد عادل';
 t+=pairText(caption+' · '+(v||min),captionAR+' · '+(v||min))+'<input aria-label="Input value" type="range" min="'+min+'" max="'+max+'" value="'+(v||min)+'"><output dir="ltr">'+out+'</output>'
 }
 el.innerHTML='<h3>'+title+'</h3>'+t+'<div class="pair" dir="ltr">'+buttons.map(([x])=>'<button>'+x+'</button>').join('')+'</div>';
 el.querySelectorAll('button').forEach((b,k)=>b.onclick=()=>{buttons[k][1]();draw()});let input=el.querySelector('input');if(input)input.oninput=()=>{v=+input.value;const old=input;draw();el.querySelector('input').replaceWith(old);old.focus({preventScroll:true})}
 };draw()
}

const guides={
 '1_0':[
 ['Database fundamentals','Define the part of the world you need to model. In a library, a book record is data. The definition of its ID field is metadata. Distinguish the administrator who grants permissions from the employee recording a loan.'],
 ['Architecture','Trace a request from the user view through the conceptual schema to storage. Changing an index while preserving the tables illustrates physical data independence.'],
 ['ER diagrams','Draw Student and Course as entities, then connect them through Enrollment. A grade needs both the student and the course, so attach it to Enrollment.'],
 ['Specialization','Start with Person and put shared attributes there. Can a person be both a student and an employee? That determines overlap. Must everyone belong to a subtype? That determines completeness.'],
 ['Creating tables','Create the referenced table first. Try inserting a duplicate primary key, then a foreign key with no matching parent. Identify which constraint rejects each row.'],
 ['Retrieval','Choose the source table, use WHERE to restrict rows and specify the output columns. Decide whether duplicates have meaning before adding DISTINCT.'],
 ['Grouping','Count employees by department. WHERE filters individual rows before aggregation. HAVING can then remove departments with two or fewer employees.'],
 ['Views','A view names a reusable query. Select the required columns, change a row in the base table and check the view again.'],
 ['Relational algebra','Use selection to restrict rows, projection to choose columns and a join to retrieve related facts from a second table.'],
 ['Normalization','List functional dependencies and candidate keys. Check repetition, partial dependencies and transitive dependencies. Verify that joining the resulting relations reconstructs the original rows.']],
 '1_5':[
 ['Read the scenario','Find candidate entities in the nouns and relationships in the verbs. Choose a key for each entity. Work out the minimum and maximum participation of each side separately.'],
 ['Registration','Many students can take many courses. A grade depends on a specific enrollment. A course must also be assigned an instructor.'],
 ['Library loans','Distinguish a book from a physical copy. Copy numbers may repeat across books, so include ISBN in the copy key. A loan date separates two loans of the same copy to the same member.'],
 ['Hospital records','A doctor supervising a colleague participates twice in a single relationship with different roles. Before splitting a ternary relationship, check whether pairs still identify the exact three participants in one event.'],
 ['Final checks','Name every relationship, confirm what each attribute describes, and connect each weak entity to its owner. Check participation against the wording of the scenario.']],
 '1_4':[
 ['Fill in the blanks · 10 marks','Metadata describes the database. Data abstraction hides storage details. Concurrency control coordinates simultaneous access, and atomicity makes a transaction complete in full or roll back.'],
 ['Terms worth separating','Cardinality ratio concerns maximum participation. Degree counts the participating entity types. The query optimizer selects an execution plan. An entity represents a real object. Designers specify the data and structures. A complex attribute combines nesting with multiple values.'],
 ['DBMS capabilities · 2 marks','Mention controlled redundancy, restricted access, persistent storage, backup and recovery, multiple interfaces and integrity checks. For example, a foreign key can prevent a grade from being entered for a nonexistent student.'],
 ['Data independence · 3 marks','Changing an index while preserving the conceptual schema shows physical independence. Splitting a table while preserving application views shows logical independence. The latter is harder because several interfaces may rely on the original structure.']]
};
function extra(id){return '<div class="quiz">'+crumb(A('subject/1','Database Systems',''),'Resources')+head(extras.find(x=>x[0]===id)[1],pdf(id))+menu()+guides[id].map(([t,b],j)=>{
 const [p,at,ab,c]=arGuides[id][j];
 return wrap('<div class="line"><h3>'+esc(t)+'</h3>'+pdf(id,p)+'</div>'+pairText(b,ab)+(c?'<pre>'+esc(c)+'</pre>':''),'block')
 }).join('')+'</div>'}
function normalize(s){return s.toLowerCase().normalize('NFKD').replace(/[\u064b-\u065fـ]/g,'').replace(/[إأآ]/g,'ا').replace(/ة/g,'ه').replace(/ى/g,'ي')}
let searchLoadStarted=false;
function search(){
 if(!searchLoadStarted&&$('#search input').value.trim()){searchLoadStarted=true;loadAllSubjects().then(()=>{if(dialog.open)search()}).catch(()=>{searchLoadStarted=false})}
 const term=normalize($('#search input').value.trim()),a=[];
 for(const [i,[en,ar]] of subjects.entries())if(normalize(en+' '+ar).includes(term))a.push(A('subject/'+i,tile(i)+en,'searchCourse'));
 if(term)for(const l of topics){
 let ar=arMap[l.id];
 const same=(s)=>normalize(s.en+' '+s.t+' '+s.body+' '+(s.code||'')).includes(term);
 let j=l.sections.findIndex((x,k)=>same(x)||same(ar.sections[k]));
 if(j>=0||[l,ar].some(x=>normalize(x.title+' '+x.en+' '+x.label+' '+x.intro).includes(term)))a.push(A('lesson/'+l.id+(j>=0?'/'+j:''),esc(l.title)+'<small>'+subjects[l.id[0]][0]+' · '+esc(l.sections[j]?.t||l.en)+'</small>',''))
 }
 if(term)for(const [id,t,b] of extras)if(normalize(t+' '+b).includes(term))a.push(A(guides[id]?'extra/'+id:'quiz/1/'+id,t,''));
 if(term)for(const r of allResources())if(normalize(r.title+' '+(r.titleAr||'')+' '+r.summary).includes(term))a.push(A('resource/'+r.id,esc(r.title)+'<small>'+subjects[r.course][0]+' · '+esc(r.kind)+'</small>',''));
 if(term&&normalize('عملي الداتا بيز database practical sql').includes(term))a.push(A('practical','<span dir="rtl" lang="ar">عملي الداتا بيز</span><small>Database practical · SQL playground</small>',''));
 if(term)for(const l of topics){const d=deckOf(l.id);if(!d)continue;const sl=d.slides.find(x=>normalize(x.title+' '+x.goal+' '+x.explain).includes(term));if(sl)a.push(A('slides/'+l.id+'/'+(sl.n-1),esc(l.title)+'<small>Slide '+sl.n+' · '+esc(sl.title)+'</small>',''))}
 $('#matches').innerHTML=a.join('')||'<p class="spaced">Try a shorter term in English or Arabic.</p>'
}
function findOpen(){$('#search input').value='';search();dialog.showModal();$('#search input').focus()}
$('#search input').oninput=search;
$('#matches').onclick=e=>{if(e.target.closest('a'))dialog.close()};
$('#searchBtn').innerHTML=I('search')+'<span>Search</span><kbd>⌘ K</kbd>';
if(!navigator.platform.includes('Mac'))$('#searchBtn kbd').textContent='Ctrl K';
$('#searchBtn').onclick=findOpen;$('#theme').onclick=()=>{S.dark=!(S.dark??systemTheme.matches);bar();save()};
systemTheme.addEventListener?.('change',()=>{if(S.dark==null)bar()});
document.onkeydown=e=>{if((e.ctrlKey||e.metaKey)&&e.code==='KeyK'){e.preventDefault();findOpen()}};
let readerId='',lastIndex=-1,frame=0;
function followReading(){
 frame=0;
 if(!readerId)return;
 const items=[...document.querySelectorAll('article>section')];
 const index=items.findIndex(x=>x.getBoundingClientRect().bottom>130);
 if(index<0)return;
 // Don't reset saved progress when scrolling back to the header.
 if(S.pos[readerId]!==index&&(index>0||items[0].getBoundingClientRect().top<140)){
  S.pos[readerId]=index;save();
 }
 if(index===lastIndex)return;
 lastIndex=index;
 for(const link of document.querySelectorAll('a[data-section]')){
 const sel=Number(link.dataset.section)===index;
 link.classList.toggle('current',sel);
 if(sel)link.setAttribute('aria-current','location');else link.removeAttribute('aria-current')
 }
 const here=$('.toc a.current');
 if(here&&innerWidth>870){
 const box=$('.toc').getBoundingClientRect(),item=here.getBoundingClientRect();
 if(item.bottom>box.bottom||item.top<box.top) $('.toc').scrollTop+=item.top-box.top-60
 }
}
function trackReading(){if(readerId&&!frame)frame=requestAnimationFrame(followReading)}
window.addEventListener('scroll',trackReading,{passive:true});
window.addEventListener('resize',trackReading);
function goSection(i){document.getElementById('s'+i)?.scrollIntoView();trackReading()}
main.addEventListener('click',e=>{
 const link=e.target.closest('a[data-section]');
 if(!link)return;
 $('#outline')?.close();
 if(link.hash===location.hash){e.preventDefault();goSection(link.dataset.section)}
});

function lazyLoad(i){
 const hash=location.hash;
 main.innerHTML=crumb(subjects[i][0])+'<div class="row muted">'+I('clock')+'<div class="grow"><h3>Loading '+esc(subjects[i][0])+' slides…</h3><p class="muted"><span dir="rtl" lang="ar">بنحمّل شرح المادة دي بس، ثواني</span></p></div>'+tag('Loading')+'</div>';
 loadSubject(i).then(()=>{if(location.hash===hash)render()}).catch(()=>{
  if(location.hash!==hash)return;
  main.innerHTML=crumb(subjects[i][0])+'<div class="row muted">'+I('clock')+'<div class="grow"><h3>Could not load this subject</h3><p class="muted">Check your connection and try again. <span dir="rtl" lang="ar">التحميل فشل، اتأكد من النت وحاول تاني</span></p></div><div class="pair"><button class="btn primary" onclick="render()">Retry</button></div></div>'});
}
let practicalLoading=false;
function practicalPage(sub){
 if(!practicalOpen()){
  main.innerHTML=crumb('Database Systems')+`<section class="panel empty practicalLocked">
  <div class="eyebrow">Database · Practical</div>
  <h1 dir="rtl" lang="ar">العملي خلص</h1>
  <p dir="rtl" lang="ar">قسم عملي الداتا بيز كان متاح لمدة يومين وخلصت مدته. بالتوفيق في الامتحان يا بطل — ولو عايز تراجع، شرح المادة والمسائل لسه موجودين.</p>
  <div class="pair spaced">${A('subject/1','Database Systems','btn primary')+A('home','كل المواد')}</div></section>`;
  return;
 }
 if(typeof Practical!=='undefined'){Practical.render(main,sub,{});return}
 if(practicalLoading)return;
 practicalLoading=true;
 main.innerHTML=crumb('Database Systems')+'<div class="row muted">'+I('clock')+'<div class="grow"><h3 dir="rtl" lang="ar">بنجهّز العملي…</h3><p class="muted" dir="rtl" lang="ar">بنحمّل المسائل ومحرر SQL، ثواني</p></div>'+tag('Loading')+'</div>';
 const script=document.createElement('script');
 script.src='practical.js?v=heading1';
 script.onload=()=>{practicalLoading=false;if(location.hash.startsWith('#practical'))render()};
 script.onerror=()=>{practicalLoading=false;
  main.innerHTML=crumb('Database Systems')+'<div class="row muted">'+I('clock')+'<div class="grow"><h3 dir="rtl" lang="ar">التحميل فشل</h3><p class="muted" dir="rtl" lang="ar">اتأكد من النت وحاول تاني</p></div><div class="pair"><button class="btn primary" onclick="render()">Retry</button></div></div>'};
 document.head.appendChild(script);
}
function notFound(){
 return crumb('Not found')+`<section class="panel empty"><div class="eyebrow">404</div>
 <h1 dir="rtl" lang="ar">الصفحة دي مش موجودة</h1>
 <p class="muted">The link may be old or mistyped.</p>
 <div class="pair spaced">${A('home','Browse courses','btn primary')+A('quiz/all/practice','Practice')}</div></section>`
}
function render(){
 clearInterval(clock);dialog.close();
 let [route,k,t]=location.hash.slice(1).split('/');route=route||'home';sub=(byId[k]||/^[0-5]$/.test(k))?k:'all';
 if((route==='lesson'||route==='slides')&&readerId&&readerId===route+':'+k&&/^\d+$/.test(t)){
   goSection(Number(t));return
 }
 readerId='';lastIndex=-1;
 let active=['lesson','subject','extra','slides','resource'].includes(route)?'home':route==='written'?'quiz':route;
 $('#nav').innerHTML=['Courses','Practice','العملي','Flashcards','Saved','Progress'].map((name,i)=>{
  let s=['home','quiz','practical','cards','saved','progress'][i];
  let label=name==='العملي'?'<span dir="rtl" lang="ar">العملي</span><span class="navBadge" dir="rtl" lang="ar">'+(practicalOpen()?'<span data-practical-countdown>'+practicalCountdownText()+'</span>':'انتهت')+'</span>':name;
  return A(s,label,active==s?'active':'')}).join('');
 main.classList.toggle('noPageAnim',route==='practical');
 bar();scrollTo(0,0);
 document.documentElement.style.setProperty('--size',(S.size||17)+'px');
 document.title='شرح · '+(byId[k]?.title||subjects[k]?.[0]||({saved:'Saved',quiz:'Practice',cards:'Flashcards',written:'Problems',progress:'Progress',practical:'عملي الداتا بيز'})[route]||'Semester One');
 if(route==='subject'&&subjects[k])main.innerHTML=subject(k);
 else if(route==='lesson'&&byId[k]){
 let dest=t==='resume'?(S.pos['lesson:'+k]??S.pos[k]):Number(t);
 main.innerHTML=lesson(byId[k]);lab(k);$('textarea').oninput=e=>{S.notes[k]=e.target.value;save()};
 readerId='lesson:'+k;
 if(Number.isInteger(dest)){
  const hash=location.hash;goSection(dest);
  document.fonts.ready.then(()=>{if(location.hash===hash)goSection(dest)})
 }
 trackReading();
 }
 else if(route==='slides'&&byId[k]&&coverage(k)&&!deckOf(k)){lazyLoad(k[0])}
 else if(route==='slides'&&byId[k]&&deckOf(k)){
 let dest=Number(t);
 S.last=k;S.lastView='slides';save();
 main.innerHTML=slidesPage(byId[k]);
 readerId='slides:'+k;
 if(Number.isInteger(dest)){const hash=location.hash;goSection(dest);document.fonts.ready.then(()=>{if(location.hash===hash)goSection(dest)})}
 trackReading();
 }
 else if(route==='resource'&&slideManifest.resources[k]&&!loadedSubjects[slideManifest.resources[k].course]){lazyLoad(slideManifest.resources[k].course)}
 else if(route==='resource'&&allResources().find(r=>r.id===k))main.innerHTML=resourcePage(allResources().find(r=>r.id===k));
 else if(route==='saved'){let a=topics.filter(l=>S.saved.includes(l.id));main.innerHTML=crumb('Saved')+head('Saved lessons')+(a.length?'<div class="rows">'+a.map(l=>row(l,true)).join('')+'</div>':empty('Bookmark a lesson to find it here.'))}
 else if(route==='progress')main.innerHTML=progress();
 else if(route==='cards')flash(true);
 else if(route==='written')main.innerHTML=written();
 else if(route==='practical')practicalPage(k);
 else if(route==='extra'&&guides[k])main.innerHTML=extra(k);
 else if(route==='quiz'){
 mode=t==='exam'?'exam':'practice';source=['wrong','1_6','1_7'].includes(t)?t:'all';count=byId[k]?'all':'10';refreshQ();
 if(sessionStorage.getItem('sharhQuizEN'))main.insertAdjacentHTML('afterbegin',wrap('<div class="line">Unfinished session'+B('resumeQuiz()','Resume','primary')+B("sessionStorage.removeItem(\'sharhQuizEN\');refreshQ()",'Dismiss')+'</div>','spaced'))
 }else if(route==='home')main.innerHTML=home();
 else main.innerHTML=notFound();
 if(typeof vizInit!=='undefined')vizInit()
}
function resumeQuiz(){run=JSON.parse(sessionStorage.getItem('sharhQuizEN'));({sub,mode,source}=run);showQ()}
const _origHome=home;home=()=>practicalBanner()+_origHome();
if(S.dark==null)S.dark=false; // first visit is always light; only a saved choice turns dark on
window.onhashchange=render;render()


// Theme toggle extras: pressed state + spin animation.
;(()=>{const b=$('#theme');const sync=()=>b.setAttribute('aria-pressed',String(document.documentElement.classList.contains('dark')));sync();b.addEventListener('click',()=>{sync();b.classList.remove('themeSpin');void b.offsetWidth;b.classList.add('themeSpin')})})();
