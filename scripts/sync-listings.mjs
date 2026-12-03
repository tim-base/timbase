import { readFile, writeFile } from 'node:fs/promises';

const baseUrl = 'https://www.cb.com.tr';
const firstUrl = `${baseUrl}/ilanlar?officeid=84`;
const localDir = process.env.LISTINGS_SOURCE_HTML_DIR;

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
const cleanText = value => decodeHtml(value.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim());
function attribute(tag, name) {
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return tag.match(new RegExp(`\\b${escaped}\\s*=\\s*(["'])(.*?)\\1`, 'i'))?.[2] ?? '';
}
function pageCount(html) {
  const total = Number(cleanText(html.match(/Bulunan\s+([\d.]+)\s+kayd/i)?.[1] ?? '0').replace(/\./g, ''));
  const lastPage = Math.max(1, ...[...html.matchAll(/pager_p=(\d+)/g)].map(match => Number(match[1])));
  return { total, pages: Math.min(50, lastPage) };
}
function extractListings(html) {
  const starts = [...html.matchAll(/<div\b(?=[^>]*\bclass=["'][^"']*\bcard\s+locationDiv\b[^"']*["'])[^>]*>/gi)];
  return starts.map((match, index) => {
    const start = match.index;
    const end = starts[index + 1]?.index ?? html.length;
    const opening = match[0];
    const card = html.slice(start, end);
    const href = attribute(opening, 'data-target-href');
    if (!href.startsWith('/') || href.startsWith('//')) return null;
    const id = href.match(/\/(\d+)(?:[?#]|$)/)?.[1];
    const title = cleanText(attribute(opening, 'data-target-title'));
    const imageTag = card.match(/<img\b(?=[^>]*\bclass=["'][^"']*\bcard-img-top\b[^"']*["'])[^>]*>/i)?.[0] ?? '';
    const image = attribute(imageTag, 'src');
    const category = cleanText(card.match(/<span\b[^>]*class=["'][^"']*badge-item[^"']*["'][^>]*>([\s\S]*?)<\/span>/i)?.[1] ?? '');
    const location = name => cleanText(card.match(new RegExp(`<span\\b[^>]*itemprop=["']${name}["'][^>]*>([\\s\\S]*?)<\\/span>`, 'i'))?.[1] ?? '');
    const featureDivs = [...card.matchAll(/<div\b(?=[^>]*\bclass=["'][^"']*\bfeature-item\b[^"']*["'])[^>]*>([\s\S]*?)<\/div>/gi)].map(item => item[1]);
    const areaFeature = featureDivs.find(item => /flaticon-meter/i.test(item)) ?? '';
    const areaValue = cleanText(areaFeature).match(/[\d.,]+/)?.[0] ?? '';
    const area = areaValue ? `${areaValue} m²` : '';
    const roomFeature = cleanText(featureDivs.find(item => /flaticon-bed/i.test(item)) ?? '');
    const rooms = roomFeature.match(/\d+\s*\+\s*\d+/)?.[0] ?? '';
    const price = cleanText(card.match(/<span\b[^>]*class=["'][^"']*\bh5\s+text-primary\s+m-0\b[^"']*["'][^>]*>([\s\S]*?)<\/span>/i)?.[1] ?? '');
    const agent = cleanText(card.match(/<a\b(?=[^>]*\bclass=["'][^"']*\bowner-name\b[^"']*["'])[^>]*>([\s\S]*?)<\/a>/i)?.[1] ?? '');
    if (!id || !title || !/^https:\/\/media\.cb\.com\.tr\//i.test(image) || !price) return null;
    return {
      id,
      title,
      type: attribute(opening, 'data-process-type') === '1' ? 'Satılık' : 'Kiralık',
      category,
      city: location('addressLocality'),
      district: location('addressRegion'),
      neighborhood: location('streetAddress'),
      area,
      rooms,
      price,
      agent,
      image,
      url: new URL(href, baseUrl).href
    };
  }).filter(Boolean);
}

const firstHtml = localDir
  ? await readFile(`${localDir}/page-1.html`, 'utf8')
  : await fetch(firstUrl, { headers: { 'user-agent': 'T-Base-ListingsSync/1.0' } }).then(async response => {
      if (!response.ok) throw new Error(`CB TİM listings page returned ${response.status}`);
      return response.text();
    });
const { total, pages } = pageCount(firstHtml);
const pageHtml = new Map([[1, firstHtml]]);
for (let batch = 2; batch <= pages; batch += 3) {
  const numbers = Array.from({ length: Math.min(3, pages - batch + 1) }, (_, index) => batch + index);
  const fetched = await Promise.all(numbers.map(async page => {
    if (localDir) return [page, await readFile(`${localDir}/page-${page}.html`, 'utf8')];
    const url = `${firstUrl}&pager_p=${page}`;
    const response = await fetch(url, { headers: { 'user-agent': 'T-Base-ListingsSync/1.0' } });
    if (!response.ok) throw new Error(`CB TİM listings page ${page} returned ${response.status}`);
    return [page, await response.text()];
  }));
  fetched.forEach(([page, html]) => pageHtml.set(page, html));
}

const listings = [...pageHtml.entries()].sort(([a], [b]) => a - b).flatMap(([, html]) => extractListings(html));
const uniqueListings = [...new Map(listings.map(listing => [listing.id, listing])).values()];
if (uniqueListings.length < Math.min(total, 20) || (total && uniqueListings.length < total * 0.9)) {
  throw new Error(`Refusing to publish incomplete listings (${uniqueListings.length} parsed from ${total} reported).`);
}

await writeFile('office-listings.json', `${JSON.stringify({ source: firstUrl, updatedAt: new Date().toISOString(), total, listings: uniqueListings }, null, 2)}\n`, 'utf8');
console.log(`Updated office-listings.json with ${uniqueListings.length} listings (${total} reported).`);
