import { describe, it, expect } from "vitest";
import { parseFeed, parseDuration, htmlToText } from "./scheduledPodcastSync";
import { categorizeEpisode } from "./libraryCategories";

// Trimmed from the live Regulated Kids feed (Spotify for Creators format).
const feed = `<?xml version="1.0" encoding="UTF-8"?>
<rss xmlns:itunes="http://www.itunes.com/dtds/podcast-1.0.dtd"><channel>
<title><![CDATA[Regulated Kids]]></title>
<item>
  <title><![CDATA[Dr. Rob and Dr. Kyle: "That's the Brain Behind the Behavior"]]></title>
  <description><![CDATA[<p>Every behavior has an explanation.</p><p>Tools &amp; demands.</p>]]></description>
  <link>https://podcasters.spotify.com/pod/show/robert-white5/episodes/ep17</link>
  <guid isPermaLink="false">82141a94-cdf7-429e-8b8a-3f0f4f7c4a16</guid>
  <pubDate>Mon, 14 Dec 2026 10:00:00 GMT</pubDate>
  <enclosure url="https://anchor.fm/s/113a07300/podcast/play/1/ep17.mp3" length="49573719" type="audio/mpeg"/>
  <itunes:duration>00:51:38</itunes:duration>
  <itunes:image href="https://example.com/ep17.jpg"/>
  <itunes:episode>17</itunes:episode>
</item>
<item>
  <title>No audio trailer</title>
  <guid>trailer</guid>
</item>
<item>
  <title>Rebecca &amp; Sam</title>
  <guid>abc</guid>
  <enclosure url="https://example.com/a.mp3?x=1&amp;y=2" type="audio/mpeg"/>
</item>
</channel></rss>`;

describe("podcast feed parsing", () => {
  const eps = parseFeed(feed);

  it("keeps episodes with audio and skips items without an enclosure", () => {
    expect(eps.map(e => e.guid)).toEqual(["82141a94-cdf7-429e-8b8a-3f0f4f7c4a16", "abc"]);
  });

  it("reads the fields the library shows", () => {
    const e = eps[0];
    expect(e.title).toBe(`Dr. Rob and Dr. Kyle: "That's the Brain Behind the Behavior"`);
    expect(e.description).toBe("Every behavior has an explanation.\n\nTools & demands.");
    expect(e.durationSeconds).toBe(3098);
    expect(e.episodeNumber).toBe(17);
    expect(e.imageUrl).toBe("https://example.com/ep17.jpg");
    expect(e.publishedAt?.toISOString()).toBe("2026-12-14T10:00:00.000Z");
  });

  it("decodes entities outside CDATA, including in URLs", () => {
    expect(eps[1].title).toBe("Rebecca & Sam");
    expect(eps[1].audioUrl).toBe("https://example.com/a.mp3?x=1&y=2");
    expect(eps[1].episodeNumber).toBeNull();
    expect(eps[1].publishedAt).toBeNull();
  });
});

describe("helpers", () => {
  it("parses durations in every iTunes format", () => {
    expect(parseDuration("00:51:38")).toBe(3098);
    expect(parseDuration("51:38")).toBe(3098);
    expect(parseDuration("3098")).toBe(3098);
    expect(parseDuration("abc")).toBeNull();
  });

  it("strips show-notes HTML to safe plain text", () => {
    expect(htmlToText(`<p>Hi<script>x</script></p><ul><li>One</li></ul>`)).toBe("Hix\n\n• One");
  });

  it("tags by title first, then show notes, ignoring 'regulation' in notes", () => {
    expect(categorizeEpisode("Carlon: Real Dads Cry", "Our son's autism diagnosis")).toBe("Autism");
    expect(categorizeEpisode("Sleep Talk", "autism")).toBe("Sleep");
    expect(categorizeEpisode("Jess", "kids who struggle to regulate")).toBe("General");
  });
});

describe("Spotify video links", () => {
  it("accepts share links, URIs and bare ids, and rejects show links", async () => {
    const { parseSpotifyEpisodeId } = await import("./scheduledPodcastSync");
    expect(parseSpotifyEpisodeId("https://open.spotify.com/episode/7eyXQnJbG5vPCNjkI1hCah?si=abc123")).toBe("7eyXQnJbG5vPCNjkI1hCah");
    expect(parseSpotifyEpisodeId("spotify:episode:7eyXQnJbG5vPCNjkI1hCah")).toBe("7eyXQnJbG5vPCNjkI1hCah");
    expect(parseSpotifyEpisodeId(" 7eyXQnJbG5vPCNjkI1hCah ")).toBe("7eyXQnJbG5vPCNjkI1hCah");
    expect(parseSpotifyEpisodeId("https://open.spotify.com/show/033wDyWzm3zEVgDmUWFOpk")).toBeNull();
    expect(parseSpotifyEpisodeId("not a link")).toBeNull();
  });

  it("reads episode ids and titles from the show page and matches RSS titles", async () => {
    const { parseSpotifyShowPage, titleKey } = await import("./scheduledPodcastSync");
    const html =
      '<a href="/episode/7orlBc84ZPC6fCYFqNYfWq" class="x"><span>Dr. Rob and Dr. Kyle: &quot;That&#x27;s the Brain Behind the Behavior&quot;</span></a>' +
      '<a href="/episode/7orlBc84ZPC6fCYFqNYfWq"><img/></a>' +
      '<a href="/episode/4A9NNISrUbviZnFiX5Mkkm">Dr. Calum: Our New Doctor from Down Under</a>';
    const eps = parseSpotifyShowPage(html);
    expect(eps.map(e => e.id)).toEqual(["7orlBc84ZPC6fCYFqNYfWq", "4A9NNISrUbviZnFiX5Mkkm"]);
    expect(titleKey(eps[0].title)).toBe(titleKey(`Dr. Rob and Dr. Kyle: "That's the Brain Behind the Behavior"`));
  });
});
