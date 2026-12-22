#!/usr/bin/env node
// Scrape a theboringeducation.com interview-prep sheet page and write
// public/data/<slug>.json, then register it in public/data/sheets.json.
//
// Usage: node scripts/scrape.mjs <sheet-url>

import { writeFileSync, readFileSync, existsSync, mkdirSync } from 'fs';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const DATA_DIR = join(ROOT, 'public', 'data');

const url = process.argv[2];
if (!url) {
  console.error('Usage: node scripts/scrape.mjs <sheet-url>');
  process.exit(1);
}

const res = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0' } });
if (!res.ok) {
  console.error(`Fetch failed: HTTP ${res.status}`);
  process.exit(1);
}
const html = await res.text();

const match = html.match(/<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/);
if (!match) {
  console.error('Could not find __NEXT_DATA__ in page — site structure may have changed.');
  process.exit(1);
}

const nextData = JSON.parse(match[1]);
const sheet = nextData?.props?.pageProps?.sheet;
if (!sheet || !Array.isArray(sheet.questions)) {
  console.error('No sheet.questions found in __NEXT_DATA__ — page may not be a sheet page.');
  process.exit(1);
}

const rawSlug = nextData.props.pageProps.slug || sheet.slug || sheet.name;
const slug = String(rawSlug).split('/').pop().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

const out = {
  id: slug,
  name: sheet.name,
  description: sheet.description || '',
  source: url,
  scrapedAt: new Date(res.headers.get('date') || Date.now()).toISOString(),
  questions: sheet.questions.map((q) => ({
    question: q.question,
    answer: q.answer,
    difficulty: q.difficulty || null,
    tags: [q.frequency, q.priority, ...(q.companyTypes || [])].filter(Boolean),
  })),
};

if (!existsSync(DATA_DIR)) mkdirSync(DATA_DIR, { recursive: true });
writeFileSync(join(DATA_DIR, `${slug}.json`), JSON.stringify(out, null, 2));

const indexPath = join(DATA_DIR, 'sheets.json');
const index = existsSync(indexPath) ? JSON.parse(readFileSync(indexPath, 'utf8')) : [];
const existing = index.findIndex((s) => s.id === slug);
const entry = { id: slug, name: out.name, description: out.description, count: out.questions.length, file: `${slug}.json` };
if (existing >= 0) index[existing] = entry;
else index.push(entry);
writeFileSync(indexPath, JSON.stringify(index, null, 2));

console.log(`Wrote ${out.questions.length} questions to public/data/${slug}.json`);
console.log(`Updated public/data/sheets.json (${index.length} sheet(s) total)`);
