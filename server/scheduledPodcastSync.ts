import { upsertPodcastEpisode, getPodcastEpisodes, deletePodcastEpisodeById, setPodcastSpotifyId } from "./db";
import { categorizeEpisode } from "./libraryCategories";

// Regulated Kids (Spotify for Creators). Public feed: no keys, no LLM tokens.
// Override with PODCAST_RSS_URL if the show ever moves hosts.
const DEFAULT_FEED_URL = "https://anchor.fm/s/113a07300/podcast/rss";
// The public show page lists the newest ~8 episodes with their Spotify ids,
// which the embedded video player needs (the RSS feed carries audio only).
const SPOTIFY_SHOW_URL = "https://open.spotify.com/show/033wDyWzm3zEVgDmUWFOpk";

export type ParsedEpisode = {
  guid: string;
  title: string;
  description: string;
  audioUrl: string;
  episodeUrl: string | null;
  imageUrl: string | null;
  durationSeconds: number | null;
  episodeNumber: number | null;
  publishedAt: Date | null;
};

function decodeEntities(s: string): string {
  return s
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");
}

/** Text inside <tag>…</tag>, CDATA unwrapped, XML entities decoded. */
function tagText(xml: string, tag: string): string | null {
  const m = xml.match(new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)</${tag}>`, "i"));
  if (!m) return null;
  const raw = m[1].trim();
  const cdata = raw.match(/^<!\[CDATA\[([\s\S]*?)\]\]>$/);
  return cdata ? cdata[1] : decodeEntities(raw);
}

function tagAttr(xml: string, tag: string, attr: string): string | null {
  const m = xml.match(new RegExp(`<${tag}\\s[^>]*?${attr}="([^"]*)"`, "i"));
  return m ? decodeEntities(m[1]) : null;
}

/** Show-notes HTML → plain text with paragraph breaks (rendered as text, never HTML). */
export function htmlToText(html: string): string {
  return decodeEntities(
    html
      .replace(/<br\s*\/?>/gi, "\n")
      .replace(/<\/(p|div|li|h\d)>/gi, "\n\n")
      .replace(/<li[^>]*>/gi, "• ")
      .replace(/<[^>]+>/g, "")
  )
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/** "00:51:38", "51:38" or "3098" → seconds. */
export function parseDuration(s: string | null): number | null {
  if (!s) return null;
  const parts = s.trim().split(":").map(Number);
  if (parts.some(n => Number.isNaN(n))) return null;
  return parts.reduce((acc, n) => acc * 60 + n, 0);
}

export function parseFeed(xml: string): ParsedEpisode[] {
  const items = xml.match(/<item>[\s\S]*?<\/item>/gi) ?? [];
  const episodes: ParsedEpisode[] = [];
  for (const item of items) {
    const audioUrl = tagAttr(item, "enclosure", "url");
    const title = tagText(item, "title");
    if (!audioUrl || !title) continue; // trailers without audio, malformed items
    const guid = tagText(item, "guid") ?? audioUrl;
    const pub = tagText(item, "pubDate");
    const published = pub ? new Date(pub) : null;
    const epNum = tagText(item, "itunes:episode");
    episodes.push({
      guid: guid.slice(0, 255),
      title: title.trim().slice(0, 500),
      description: htmlToText(tagText(item, "description") ?? tagText(item, "itunes:summary") ?? ""),
      audioUrl,
      episodeUrl: tagText(item, "link"),
      imageUrl: tagAttr(item, "itunes:image", "href"),
      durationSeconds: parseDuration(tagText(item, "itunes:duration")),
      episodeNumber: epNum && /^\d+$/.test(epNum.trim()) ? Number(epNum) : null,
      publishedAt: published && !Number.isNaN(published.getTime()) ? published : null,
    });
  }
  return episodes;
}

/** Spotify episode id from a share link, a spotify: URI, or a bare id. */
export function parseSpotifyEpisodeId(input: string): string | null {
  const m = input.trim().match(/^(?:.*\bepisode[/:])?([A-Za-z0-9]{22})(?:[/?#].*)?$/);
  return m ? m[1] : null;
}

/** Titles compare equal across RSS and Spotify despite quotes/punctuation. */
export function titleKey(title: string): string {
  return decodeEntities(title).toLowerCase().replace(/[^a-z0-9]+/g, "");
}

/** [{ id, title }] for each episode link on Spotify's public show page. */
export function parseSpotifyShowPage(html: string): Array<{ id: string; title: string }> {
  const out: Array<{ id: string; title: string }> = [];
  const seen = new Set<string>();
  const re = /href="\/episode\/([A-Za-z0-9]{22})"[^>]*>([\s\S]*?)<\/a>/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(html))) {
    const title = decodeEntities(m[2].replace(/<[^>]+>/g, "")).trim();
    if (!title || seen.has(m[1])) continue;
    seen.add(m[1]);
    out.push({ id: m[1], title });
  }
  return out;
}

/** Attach Spotify ids to episodes that lack one. Best effort: never fails the sync. */
async function linkSpotifyEpisodes(): Promise<number> {
  try {
    const res = await fetch(SPOTIFY_SHOW_URL, { headers: { "User-Agent": "Mozilla/5.0" } });
    if (!res.ok) {
      console.warn(`[PodcastSync] Spotify show page ${res.status}; video links unchanged`);
      return 0;
    }
    const byTitle = new Map(parseSpotifyShowPage(await res.text()).map(e => [titleKey(e.title), e.id]));
    let linked = 0;
    for (const row of await getPodcastEpisodes()) {
      if (row.spotifyEpisodeId) continue;
      const id = byTitle.get(titleKey(row.title));
      if (id) {
        await setPodcastSpotifyId(row.id, id);
        linked++;
      }
    }
    return linked;
  } catch (e) {
    console.warn("[PodcastSync] Spotify link step failed:", e);
    return 0;
  }
}

export async function syncPodcastEpisodes(): Promise<{ synced: number; errors: number; pruned: number; videoLinked: number }> {
  const url = process.env.PODCAST_RSS_URL?.trim() || DEFAULT_FEED_URL;
  let xml: string;
  try {
    const res = await fetch(url);
    if (!res.ok) {
      console.error(`[PodcastSync] Feed error ${res.status} for ${url}`);
      return { synced: 0, errors: 1, pruned: 0, videoLinked: 0 };
    }
    xml = await res.text();
  } catch (e) {
    console.error("[PodcastSync] Feed fetch failed:", e);
    return { synced: 0, errors: 1, pruned: 0, videoLinked: 0 };
  }

  const episodes = parseFeed(xml);
  let synced = 0;
  let errors = 0;
  for (const ep of episodes) {
    try {
      await upsertPodcastEpisode({ ...ep, category: categorizeEpisode(ep.title, ep.description) });
      synced++;
    } catch (e) {
      console.error("[PodcastSync] Failed to upsert:", ep.title, e);
      errors++;
    }
  }

  // Remove episodes taken down from the feed — only after a clean, non-empty
  // read, so a bad fetch never wipes the list.
  let pruned = 0;
  if (errors === 0 && episodes.length > 0) {
    const seen = new Set(episodes.map(e => e.guid));
    for (const row of await getPodcastEpisodes()) {
      if (!seen.has(row.guid)) {
        await deletePodcastEpisodeById(row.id);
        pruned++;
      }
    }
  }

  const videoLinked = await linkSpotifyEpisodes();

  console.log(`[PodcastSync] Done: ${synced} synced, ${pruned} pruned, ${videoLinked} video-linked, ${errors} errors`);
  return { synced, errors, pruned, videoLinked };
}
