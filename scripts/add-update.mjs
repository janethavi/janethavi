/**
 * Life Updates — adds X (Twitter) posts to the repo so the page can be
 * rendered statically at build time.
 *
 *   npm run add:update -- https://x.com/JanethAvishka/status/123…  [more links or ids]
 *
 * What it does:
 *   1. fetches each post from X's official oEmbed API (free, no account or key)
 *   2. adds it to src/data/x-posts.json, which src/pages/life-updates.astro imports
 *
 * Photos: oEmbed says a post has media but doesn't provide the files, so their links
 * come from FxTwitter (api.fxtwitter.com, a free third-party service, no key). If it
 * is ever down, paste the photo links after the post they belong to (on x.com:
 * right-click the photo → Copy image address). Either way they are saved full-size
 * in src/assets/updates/:
 *
 *   npm run add:update -- <post link> "https://pbs.twimg.com/media/…" ["…"]
 *
 * Or save them there yourself as <post id>-1.jpg, -2.jpg… and add the post again.
 *
 * Re-adding a post that is already there refreshes its text and keeps its photos.
 * X offers no free way to list a timeline, so posts are added by link: either
 * here, or from the "Add life update" workflow in the GitHub Actions tab.
 *
 * The JSON and the images are committed, so the build never touches the network.
 */
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const IMAGE_DIR = path.join(ROOT, 'src/assets/updates');
const DATA_FILE = path.join(ROOT, 'src/data/x-posts.json');

const HANDLE = 'JanethAvishka';
const TIME_ZONE = 'Asia/Colombo';

const escapeHtml = (s) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** Undo the entity-encoding in oEmbed's HTML (&amp; last, so nothing is decoded twice). */
const decodeEntities = (s) =>
  s
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, '&');

/** Strip the scheme and trailing slash so links read like links, not URLs. */
function displayUrl(url) {
  const bare = url.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '');
  return bare.length > 48 ? `${bare.slice(0, 45)}…` : bare;
}

const link = (href, label, extra = 'hover:underline') =>
  `<a href="${escapeHtml(href)}" target="_blank" rel="noopener nofollow" class="text-periwinkle ${extra}">${escapeHtml(label)}</a>`;

/** "123…", "https://x.com/u/status/123…?s=20", "twitter.com/…" → "123…" */
function idFrom(arg) {
  const id = arg.match(/status(?:es)?\/(\d+)/)?.[1] ?? (/^\d+$/.test(arg) ? arg : null);
  if (!id) throw new Error(`Not a post link or id: ${arg}`);
  return id;
}

/** Shown in the terminal, and as an annotation on the run page in GitHub Actions. */
function warn(message) {
  const prefix = process.env.GITHUB_ACTIONS ? '::warning::' : '  ! ';
  process.stdout.write(`${prefix}${message}\n`);
}

async function fetchTweet(id) {
  const post = encodeURIComponent(`https://twitter.com/${HANDLE}/status/${id}`);
  const res = await fetch(
    `https://publish.twitter.com/oembed?url=${post}&omit_script=1&dnt=true`,
  );
  if (res.status === 404)
    throw new Error('not found — is the post deleted or the account private?');
  if (!res.ok) throw new Error(`X returned ${res.status}`);
  return res.json();
}

/**
 * Links to all photos of a post, from FxTwitter. Only called for posts with media and
 * no photos yet. A failure is only a warning: the post is still added, without photos.
 */
async function fetchPhotoLinks(id) {
  try {
    const res = await fetch(`https://api.fxtwitter.com/status/${id}`, {
      headers: { 'User-Agent': 'life-updates-script/1.0' },
      signal: AbortSignal.timeout(30_000),
    });
    if (!res.ok) throw new Error(`FxTwitter returned ${res.status}`);
    const photos = (await res.json()).tweet?.media?.photos ?? [];
    return photos.map((p) => p.url);
  } catch (err) {
    warn(`${id}: couldn't look up photos (${err.message})`);
    return [];
  }
}

/** Post ids contain their creation time (ms since X's epoch) in the bits above 22. */
const dateFrom = (id) => new Date(Number((BigInt(id) >> 22n) + 1288834974657n)).toISOString();

/** t.co → the real destination. Falls back to the short link, which still works. */
async function expand(url) {
  try {
    const res = await fetch(url, { redirect: 'manual' });
    const target = res.headers.get('location');
    if (target && /^https?:\/\//.test(target)) return target;
  } catch {
    // fall through
  }
  warn(`couldn't expand ${url}, keeping the short link`);
  return url;
}

/**
 * Rebuild the post body from oEmbed's <p>: links get their real destination,
 * @mentions and #hashtags link back to X. Only text and links we build ourselves
 * end up in the output. Returns the HTML plus plain text (used for image alt text).
 */
async function parseBody(embedHtml) {
  const body = embedHtml.match(/<p[^>]*>([\s\S]*?)<\/p>/)?.[1];
  if (body === undefined) throw new Error('unexpected response from X (no post text)');

  let html = '';
  let text = '';
  let hasMedia = false;
  const addText = (s) => {
    const plain = decodeEntities(s.replace(/<br\s*\/?>/g, '\n').replace(/<[^>]+>/g, ''));
    text += plain;
    html += escapeHtml(plain);
  };

  let i = 0;
  const anchors = [...body.matchAll(/<a href="([^"]*)"[^>]*>([\s\S]*?)<\/a>/g)];
  for (const m of anchors) {
    addText(body.slice(i, m.index));
    i = m.index + m[0].length;
    const label = decodeEntities(m[2]);
    if (label.startsWith('pic.twitter.com/')) {
      hasMedia = true;
      continue;
    }

    let href = decodeEntities(m[1]);
    const isTag = /^[@#$]/.test(label);
    if (isTag) href = href.split('?')[0];
    else if (/^https?:\/\/t\.co\//.test(href)) href = await expand(href);

    // A trailing link to another post is a quote-post, which X doesn't show as text.
    const isLast = !body.slice(i).replace(/<a[^>]*>pic\.twitter\.com[^<]*<\/a>/g, '').trim();
    if (!isTag && isLast && /^https?:\/\/(x|twitter)\.com\/\w+\/status\/\d+/.test(href)) continue;

    // oEmbed drops blank lines before a link or tag, gluing it to the previous sentence.
    if (/[^\s([{"'“‘/]$/.test(text)) {
      text += '\n\n';
      html += '\n\n';
    }
    text += isTag ? label : href;
    html += isTag
      ? link(href, label)
      : link(href, displayUrl(href), 'underline hover:no-underline');
  }
  addText(body.slice(i));

  return {
    text: text.trim(),
    html: html
      .trim()
      .replace(/\n{3,}/g, '\n\n')
      .replace(/\n/g, '<br />'),
    hasMedia,
  };
}

const displayDate = (iso) =>
  new Intl.DateTimeFormat('en-US', {
    timeZone: TIME_ZONE,
    month: 'short',
    day: '2-digit',
    year: 'numeric',
  }).format(new Date(iso));

/** Group the arguments: each photo link belongs to the post link before it. */
function groupArgs(args) {
  const photosById = new Map();
  let id;
  for (const arg of args) {
    if (/^https:\/\/pbs\.twimg\.com\/media\//.test(arg)) {
      if (!id) throw new Error('Put the post link before its photo links');
      photosById.get(id).push(arg);
    } else {
      id = idFrom(arg);
      if (!photosById.has(id)) photosById.set(id, []);
    }
  }
  return photosById;
}

/** Save the n-th photo of a post, at full size whatever size the link was for. */
async function downloadPhoto(link, id, n) {
  const url = new URL(link);
  const [, name, ext] = url.pathname.match(/^\/media\/([\w-]+)(?:\.(\w+))?/) ?? [];
  const format = url.searchParams.get('format') ?? ext ?? 'jpg';
  if (!name || !/^(jpe?g|png|webp)$/.test(format)) throw new Error(`Not a photo link: ${link}`);
  const res = await fetch(`https://pbs.twimg.com/media/${name}?format=${format}&name=large`);
  if (!res.ok) throw new Error(`photo ${n}: X returned ${res.status}`);
  const file = `${id}-${n}.${format}`;
  await writeFile(path.join(IMAGE_DIR, file), Buffer.from(await res.arrayBuffer()));
}

async function toPost(id, tweet, existing, photoLinks) {
  const { text, html, hasMedia } = await parseBody(tweet.html);
  const date = dateFrom(id);
  const hasPhotos = (await readdir(IMAGE_DIR)).some((f) => f.startsWith(`${id}-`));
  if (hasMedia && !photoLinks.length && !hasPhotos) photoLinks = await fetchPhotoLinks(id);
  for (const [i, photo] of photoLinks.entries()) await downloadPhoto(photo, id, i + 1);
  // Photos already in the repo for this post, in order (-1, -2, …).
  const images = (await readdir(IMAGE_DIR))
    .filter((f) => f.startsWith(`${id}-`))
    .sort((a, b) => a.localeCompare(b, 'en', { numeric: true }));

  if (hasMedia && !images.length) {
    warn(
      `${id} has a photo or video that couldn't be fetched automatically. To show a photo, run this again with the photo link after the post link (on x.com: right-click the photo → Copy image address).`,
    );
  }
  if (/(…|\.\.\.)$/.test(text)) warn(`${id} may be cut short by X, check the text`);

  return {
    id,
    url: `https://x.com/${HANDLE}/status/${id}`,
    date,
    displayDate: displayDate(date),
    text,
    html,
    images: images.length ? images : (existing?.images ?? []),
    hasVideo: existing?.hasVideo ?? false,
  };
}

async function main() {
  const args = process.argv
    .slice(2)
    .flatMap((a) => a.split(/[\s,]+/))
    .filter(Boolean);
  if (!args.length) {
    process.stderr.write('Usage: npm run add:update -- <post link or id> [photo links] [more posts…]\n');
    process.exit(1);
  }
  const photosById = groupArgs(args);
  const ids = [...photosById.keys()];

  await mkdir(IMAGE_DIR, { recursive: true });
  const feed = existsSync(DATA_FILE)
    ? JSON.parse(await readFile(DATA_FILE, 'utf8'))
    : { source: `https://x.com/${HANDLE}`, posts: [] };
  const byId = new Map(feed.posts.map((p) => [p.id, p]));

  let failed = 0;
  for (const id of ids) {
    try {
      const tweet = await fetchTweet(id);
      const handle = tweet.author_url?.split('/').pop();
      if (handle && handle.toLowerCase() !== HANDLE.toLowerCase()) {
        throw new Error(`posted by @${handle}, not @${HANDLE}`);
      }
      const post = await toPost(id, tweet, byId.get(id), photosById.get(id));
      process.stdout.write(
        `${byId.has(id) ? 'Updated' : 'Added'} ${post.displayDate}: ${post.text.slice(0, 70)}…\n`,
      );
      byId.set(id, post);
    } catch (err) {
      failed++;
      process.stderr.write(`  ! ${id}: ${err.message}\n`);
    }
  }

  if (failed === ids.length) process.exit(1);

  const posts = [...byId.values()].sort((a, b) => new Date(b.date) - new Date(a.date));
  await writeFile(
    DATA_FILE,
    `${JSON.stringify({ ...feed, syncedAt: new Date().toISOString().slice(0, 10), posts }, null, 2)}\n`,
  );

  const kept = new Set(posts.flatMap((p) => p.images));
  const orphans = (await readdir(IMAGE_DIR)).filter((f) => f !== '.gitkeep' && !kept.has(f));
  process.stdout.write(`\nWrote ${path.relative(ROOT, DATA_FILE)} — ${posts.length} posts\n`);
  if (orphans.length) {
    process.stdout.write(
      `${orphans.length} image(s) no longer referenced, safe to delete:\n  ${orphans.join('\n  ')}\n`,
    );
  }
  if (failed) process.exit(1);
}

main().catch((err) => {
  process.stderr.write(`\nadd-update failed: ${err.message}\n`);
  process.exit(1);
});
