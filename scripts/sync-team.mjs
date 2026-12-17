import { readFile, writeFile } from 'node:fs/promises';

const sourceUrl = 'https://www.cb.com.tr/ofisler/tim';
const sourceFile = process.env.TEAM_SOURCE_HTML_PATH;
const html = sourceFile
  ? await readFile(sourceFile, 'utf8')
  : await fetch(sourceUrl, { headers: { 'user-agent': 'T-Base-TeamSync/1.0' } }).then(async response => {
      if (!response.ok) throw new Error(`CB TİM page returned ${response.status}`);
      return response.text();
    });

function decodeHtml(value) {
  return value
    .replace(/&#x([\da-f]+);/gi, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(Number(dec)))
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>');
}
function textFrom(markup) {
  return decodeHtml(markup.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim());
}
function attribute(tag, name) {
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return tag.match(new RegExp(`\\b${escaped}\\s*=\\s*(["'])(.*?)\\1`, 'i'))?.[2] ?? '';
}
function contentByClass(markup, className) {
  const escaped = className.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = markup.match(new RegExp(`<([a-z][\\w:-]*)\\b[^>]*class=["'][^"']*\\b${escaped}\\b[^"']*["'][^>]*>([\\s\\S]*?)<\\/\\1>`, 'i'));
  return match?.[2] ?? '';
}
function groupFor(title) {
  return /broker|owner|ofis|asistan|direktör/i.test(title) ? 'office' : 'advisor';
}

const members = [];
for (const match of html.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/gi)) {
  const [, opening, body] = match;
  if (!/\bteam-item\b/i.test(attribute(`<a ${opening}>`, 'class'))) continue;
  const href = attribute(`<a ${opening}>`, 'href');
  if (!/^\/danismanlar\/[\w\-ğüşöçıİĞÜŞÖÇ]+$/i.test(href)) continue;
  const name = textFrom(contentByClass(body, 'card-title'));
  const title = textFrom(contentByClass(body, 'card-footer'));
  const photoUrl = attribute(body.match(/<img\b[^>]*>/i)?.[0] ?? '', 'src');
  let photo = '';
  try {
    const parsedPhoto = new URL(photoUrl);
    if (parsedPhoto.hostname === 'media.cb.com.tr' && parsedPhoto.protocol === 'https:') {
      photo = photoUrl.replace(/_128X128(?=\.)/i, '_295X350');
    }
  } catch {}
  if (!name || !title) continue;
  const id = href.split('/').at(-1).toLocaleLowerCase('tr-TR');
  members.push({ id, name, title, group: groupFor(title), photo });
}

if (members.length < 20 || members.some(member => !member.id || !member.name || !member.title)) {
  throw new Error(`Refusing to publish incomplete team data (${members.length} members parsed).`);
}

const overrides = JSON.parse((await readFile('team-overrides.json', 'utf8')).replace(/^\uFEFF/, ''));
const hidden = new Set(overrides.hidden ?? []);
const effective = members
  .filter(member => !hidden.has(member.id))
  .map(member => {
    const override = overrides.overrides?.[member.id] ?? {};
    return {
      ...member,
      ...override,
      name: override.name ?? member.name,
      title: override.title ?? member.title,
      group: override.group ?? member.group,
      photo: override.photo ?? member.photo
    };
  });
for (const person of overrides.manualPeople ?? []) {
  if (!hidden.has(person.id) && !effective.some(member => member.id === person.id)) {
    effective.push({ ...person });
  }
}

const output = `${JSON.stringify({ source: sourceUrl, updatedAt: new Date().toISOString(), members: effective }, null, 2)}\n`;
await writeFile('team-data.json', output, 'utf8');
console.log(`Updated team-data.json with ${effective.length} members (${members.length} from CB TİM).`);

