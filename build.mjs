// The site: reads the files in content/ and writes HTML to dist/. Bark edits the files; this turns them into pages.
// `node build.mjs --serve` builds again on every page load, at http://localhost:5174.
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join } from 'node:path';
import { marked } from 'marked';
import { parse } from 'yaml';

const CONTENT = 'content';
const OUT = 'dist';

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const date = (d) => new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

/** A folder of Markdown files: front matter and text, by file name. */
function entries(folder) {
	const dir = join(CONTENT, folder);
	if (!existsSync(dir)) return [];
	return readdirSync(dir)
		.filter((f) => f.endsWith('.md'))
		.map((file) => {
			const text = readFileSync(join(dir, file), 'utf8');
			const [, yaml = '', body = text] = text.match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/) ?? [];
			return { slug: file.slice(0, -3), ...parse(yaml), body };
		});
}

function page(site, title, body) {
	return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<link rel="stylesheet" href="/site.css">
</head>
<body>
<header class="bar"><a href="/">${esc(site)}</a><a href="/admin">Edit</a></header>
<main>
${body}
</main>
<script src="/admin/live-reload.js" defer></script>
</body>
</html>
`;
}

function card(post, authors) {
	const author = authors.get(post.author);
	return `<li>
	<a href="/posts/${post.slug}/">${esc(post.title)}</a>
	<p class="meta">${date(post.date)}${author ? ` · ${esc(author.title)}` : ''}</p>
	${post.summary ? `<p>${esc(post.summary)}</p>` : ''}
</li>`;
}

export function build() {
	const home = parse(readFileSync(join(CONTENT, 'pages/home.yml'), 'utf8')) ?? {};
	const authors = new Map(entries('authors').map((a) => [a.slug, a]));
	const posts = entries('posts')
		.filter((p) => !p.draft)
		.sort((a, b) => String(b.date).localeCompare(String(a.date)));

	rmSync(OUT, { recursive: true, force: true });
	mkdirSync(OUT, { recursive: true });
	if (existsSync(join(CONTENT, 'public'))) cpSync(join(CONTENT, 'public'), OUT, { recursive: true });
	cpSync('site/site.css', join(OUT, 'site.css'));

	const sections = (home.sections ?? [])
		.filter((s) => !s.hidden)
		.map((s) => {
			if (s.type === 'posts') {
				const list = posts.slice(0, s.count ?? 3).map((p) => card(p, authors)).join('\n');
				return `<section class="posts">${s.heading ? `<h2>${esc(s.heading)}</h2>` : ''}<ul>${list}</ul></section>`;
			}
			return `<section class="text">
	${s.heading ? `<h2>${esc(s.heading)}</h2>` : ''}
	${marked.parse(s.text ?? '')}
	${s.image ? `<img src="${esc(s.image)}" alt="">` : ''}
</section>`;
		})
		.join('\n');

	writeFileSync(
		join(OUT, 'index.html'),
		page(home.title, home.title, `<h1>${esc(home.title)}</h1>\n${home.intro ? `<p class="intro">${esc(home.intro)}</p>` : ''}\n${sections}`)
	);

	for (const post of posts) {
		const author = authors.get(post.author);
		const dir = join(OUT, 'posts', post.slug);
		mkdirSync(dir, { recursive: true });
		writeFileSync(
			join(dir, 'index.html'),
			page(
				home.title,
				`${post.title} · ${home.title}`,
				`<article>
	<h1>${esc(post.title)}</h1>
	<p class="meta">${date(post.date)}${author ? ` · ${esc(author.title)}` : ''}</p>
	${post.cover ? `<img src="${esc(post.cover)}" alt="">` : ''}
	${marked.parse(post.body)}
</article>`
			)
		);
	}
	console.log(`[site] ${posts.length} posts → ${OUT}/`);
}

build();

if (process.argv.includes('--serve')) {
	const types = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.webp': 'image/webp', '.js': 'text/javascript' };
	createServer((req, res) => {
		if (req.url === '/' || req.url.endsWith('/')) build();
		let file = join(OUT, decodeURIComponent(new URL(req.url, 'http://x').pathname));
		if (!extname(file)) file = join(file, 'index.html');
		if (!existsSync(file)) return res.writeHead(404).end('Not found');
		res.writeHead(200, { 'content-type': types[extname(file)] ?? 'application/octet-stream' }).end(readFileSync(file));
	}).listen(5174, () => console.log('[site] http://localhost:5174'));
}
