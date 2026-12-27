// Turns _build/popbrush/<kind>/<language>.md into popbrush/<kind>/<language>.html,
// served at /popbrush/privacy/ko and so on. Run: node _build/build-popbrush.mjs
// The buttons the pages name must read as in winsiner/popbrush www/i18n.js.
import fs from 'node:fs';
import path from 'node:path';

const CONTACT = 'contact@siner.io';
const EFFECTIVE = '2026-12-28';   // change it with every change to the policy
const KINDS = ['privacy', 'support'];
const LANGS = { en: 'English', ko: '한국어', ja: '日本語', 'zh-Hans': '简体中文', 'zh-Hant': '繁體中文', es: 'Español', 'pt-BR': 'Português (Brasil)', fr: 'Français', de: 'Deutsch', it: 'Italiano', tr: 'Türkçe', id: 'Bahasa Indonesia' };

const sources = path.join(import.meta.dirname, 'popbrush');
const out = path.join(import.meta.dirname, '..', 'popbrush');
const escape = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const STYLE = `:root{color-scheme:light}body{margin:0;background:#fffaf0;color:#33233f;font:17px/1.65 system-ui,-apple-system,"Apple SD Gothic Neo","Noto Sans KR",sans-serif;word-break:keep-all;overflow-wrap:anywhere}main{max-width:42rem;margin:0 auto;padding:2.5rem 1.25rem 4rem}h1{font-size:1.75rem;line-height:1.3;margin:0 0 1rem}h2{font-size:1.2rem;line-height:1.4;margin:2.25rem 0 .5rem}p,ul{margin:.75rem 0}ul{padding-left:1.25rem}li{margin:.5rem 0}a{color:#1f4fb4}nav{margin-top:3rem;padding-top:1.25rem;border-top:1px solid #e3d6be;font-size:.95rem}nav a{display:inline-block;margin:.35rem 1rem .35rem 0}`;

// The little Markdown the pages use: headings, lists, bold and links.
function inline(text) {
  return escape(text)
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\[(.+?)\]\((.+?)\)/g, '<a href="$2">$1</a>')
    .replaceAll(CONTACT, `<a href="mailto:${CONTACT}">${CONTACT}</a>`);
}
function toHtml(source) {
  return source.trim().split(/\n{2,}/).map((block) => {
    const heading = /^(#{1,2}) (.+)$/.exec(block);
    if (heading) return `<h${heading[1].length}>${inline(heading[2])}</h${heading[1].length}>`;
    if (block.startsWith('- ')) return `<ul>${block.split('\n').map((l) => `<li>${inline(l.slice(2))}</li>`).join('')}</ul>`;
    return `<p>${inline(block)}</p>`;
  }).join('\n');
}
const page = (lang, title, body) => `<!doctype html>
<html lang="${lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escape(title)}</title>
<style>${STYLE}</style>
</head>
<body><main>
${body}
</main></body>
</html>
`;

// How many of each part a page has, to notice a translation that lost one.
const shape = (html) => (html.match(/<(h1|h2|li|p|strong)>/g) || []).join('');

for (const kind of KINDS) {
  fs.mkdirSync(path.join(out, kind), { recursive: true });
  const links = Object.entries(LANGS).map(([l, name]) => `<a href="/popbrush/${kind}/${l}" lang="${l}">${name}</a>`).join(' ');
  let want;
  for (const lang of Object.keys(LANGS)) {
    const date = new Intl.DateTimeFormat(lang, { dateStyle: 'long', timeZone: 'UTC' }).format(new Date(EFFECTIVE));
    const source = fs.readFileSync(path.join(sources, kind, `${lang}.md`), 'utf8')
      .replaceAll('{{contact}}', CONTACT).replaceAll('{{date}}', date).replaceAll('{{lang}}', lang);
    const html = toHtml(source);
    if (/\{\{|\*\*|\]\(/.test(html)) throw new Error(`${kind}/${lang}: something was left unfilled`);
    // Korean adds who receives data abroad and which offices to turn to, as Korean law asks.
    want ||= shape(html);
    if (shape(html) !== want && !(kind === 'privacy' && lang === 'ko')) throw new Error(`${kind}/${lang}: not the same parts as English`);
    fs.writeFileSync(path.join(out, kind, `${lang}.html`), page(lang, /^# (.+)$/m.exec(source)[1], `${html}\n<nav>${links}</nav>`));
  }
  // /privacy/ goes to the reader's language; without JavaScript the list is there.
  const pick = `<script>const have=${JSON.stringify(Object.keys(LANGS))};const find=(l)=>/^zh/i.test(l)?(/hant|tw|hk|mo/i.test(l)?'zh-Hant':'zh-Hans'):have.find((h)=>h.split('-')[0]===l.split('-')[0].toLowerCase());location.replace('/popbrush/${kind}/'+(navigator.languages.map(find).find(Boolean)||'en'));</script>`;
  fs.writeFileSync(path.join(out, kind, 'index.html'), page('en', 'Popbrush', `<h1>Popbrush</h1>\n<nav>${links}</nav>\n${pick}`));
}
