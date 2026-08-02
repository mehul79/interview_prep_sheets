#!/usr/bin/env node
// Render public/data/<slug>.json to a clean PDF at pdf/<slug>.pdf using headless Edge.
//
// Usage: node scripts/build-pdf.mjs <slug>

import { writeFileSync, readFileSync, existsSync, mkdirSync } from 'fs';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';
import { execFileSync } from 'child_process';
import { escapeHtml, mdToHtml } from '../public/markdown.mjs';

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const EDGE_PATHS = [
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
];

const slug = process.argv[2];
if (!slug) {
  console.error('Usage: node scripts/build-pdf.mjs <slug>');
  process.exit(1);
}

const dataPath = join(ROOT, 'public', 'data', `${slug}.json`);
if (!existsSync(dataPath)) {
  console.error(`No such sheet data file: ${dataPath}`);
  process.exit(1);
}
const sheet = JSON.parse(readFileSync(dataPath, 'utf8'));

let body = '';
sheet.questions.forEach((q, i) => {
  body += `<section class="qa">
  <h2><span class="qnum">Q${i + 1}.</span> ${escapeHtml(q.question)}</h2>
  <div class="answer">${mdToHtml(q.answer)}</div>
</section>\n`;
});

const html = `<!doctype html>
<html>
<head>
<meta charset="utf-8">
<title>${escapeHtml(sheet.name)}</title>
<style>
  @page { margin: 2cm 1.6cm; }
  body { font-family: Georgia, 'Times New Roman', serif; color: #1a1a1a; line-height: 1.5; font-size: 11pt; }
  h1.title { font-size: 24pt; margin-bottom: 4px; font-family: Arial, sans-serif; }
  p.subtitle { color: #555; font-family: Arial, sans-serif; font-size: 11pt; margin-top: 0; margin-bottom: 28px; }
  .cover { page-break-after: always; padding-top: 30%; text-align: center; }
  .cover .src { margin-top: 40px; font-size: 9pt; color: #888; font-family: Arial, sans-serif; }
  section.qa { page-break-inside: avoid; margin-bottom: 26px; }
  h2 { font-family: Arial, sans-serif; font-size: 13.5pt; color: #0b3d91; border-bottom: 1px solid #cfd8ea; padding-bottom: 6px; margin-bottom: 10px; }
  .qnum { color: #888; font-weight: normal; margin-right: 4px; }
  h4 { font-family: Arial, sans-serif; font-size: 10.5pt; text-transform: uppercase; letter-spacing: 0.4px; color: #444; margin: 14px 0 4px; }
  p { margin: 6px 0; }
  ul, ol { margin: 4px 0 10px 20px; padding: 0; }
  li { margin: 3px 0; }
  code { background: #f2f2f2; padding: 1px 4px; border-radius: 3px; font-family: Consolas, monospace; font-size: 9.5pt; }
  pre { background: #f6f6f6; border: 1px solid #e0e0e0; border-radius: 5px; padding: 10px 12px; overflow-x: auto; font-size: 9pt; }
  pre code { background: none; padding: 0; }
  strong { color: #111; }
</style>
</head>
<body>
<div class="cover">
  <h1 class="title">${escapeHtml(sheet.name)}</h1>
  <p class="subtitle">${sheet.questions.length} Question &amp; Answer pairs, scraped and formatted</p>
  <div class="src">Source: ${escapeHtml(sheet.source)}</div>
</div>
${body}
</body>
</html>`;

const pdfDir = join(ROOT, 'pdf');
if (!existsSync(pdfDir)) mkdirSync(pdfDir, { recursive: true });
const htmlPath = join(pdfDir, `.${slug}.tmp.html`);
const pdfPath = join(pdfDir, `${slug}.pdf`);
writeFileSync(htmlPath, html);

const edge = EDGE_PATHS.find(existsSync);
if (!edge) {
  console.error('Microsoft Edge not found at expected paths — install it or adjust EDGE_PATHS in this script.');
  process.exit(1);
}

execFileSync(edge, [
  '--headless',
  '--disable-gpu',
  `--print-to-pdf=${pdfPath}`,
  '--no-pdf-header-footer',
  `file:///${htmlPath}`,
], { stdio: 'pipe' });

console.log(`Wrote ${pdfPath}`);
