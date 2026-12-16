import { useState, useMemo, useEffect } from "react";
import { trpc } from "@/lib/trpc";
import { etDate } from "@/lib/utils";
import AppLayout from "@/components/AppLayout";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Search, Play, RefreshCw, Loader2, BookOpen, X, Headphones, Archive, ExternalLink, Video as VideoIcon, Pencil, Trash2 } from "lucide-react";
import { useAuth } from "@/_core/hooks/useAuth";
import { toast } from "sonner";

type Video = {
  id: number;
  driveFileId: string;
  name: string;
  displayName: string | null;
  category: string;
  driveCreatedAt: string | null;
};

type Episode = {
  id: number;
  title: string;
  description: string | null;
  audioUrl: string;
  episodeUrl: string | null;
  spotifyEpisodeId: string | null;
  imageUrl: string | null;
  durationSeconds: number | null;
  episodeNumber: number | null;
  category: string;
  publishedAt: string | null;
};

const SPOTIFY_SHOW_URL = "https://open.spotify.com/show/033wDyWzm3zEVgDmUWFOpk";

function formatDuration(seconds: number | null) {
  if (!seconds) return null;
  const min = Math.round(seconds / 60);
  return min >= 60 ? `${Math.floor(min / 60)} hr ${min % 60} min` : `${min} min`;
}

// Admin-set title wins over the Drive file name.
const videoTitle = (v: Video) => v.displayName || v.name;

function getDriveEmbedUrl(fileId: string) {
  return `https://drive.google.com/file/d/${fileId}/preview`;
}

// Drive serves a poster image for any file shared "anyone with the link".
function getDriveThumbnailUrl(fileId: string) {
  return `https://drive.google.com/thumbnail?id=${fileId}&sz=w640`;
}

// Full-screen video modal
function VideoModal({ video, onClose }: { video: Video; onClose: () => void }) {
  // Close on Escape key
  useEffect(() => {
    const handler = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [onClose]);

  // Prevent body scroll while modal is open
  useEffect(() => {
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = ""; };
  }, []);

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col bg-black/95"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      {/* Header bar — padded for iPhone safe area (notch/status bar) */}
      <div className="flex items-center justify-between px-4 bg-black/80 border-b border-white/10 shrink-0" style={{ paddingTop: 'max(12px, env(safe-area-inset-top))', paddingBottom: '12px' }}>
        <div className="flex items-center gap-3 min-w-0">
          <Badge variant="secondary" className="shrink-0 text-xs">{video.category}</Badge>
          <h2 className="text-white font-semibold text-sm sm:text-base truncate">{videoTitle(video)}</h2>
        </div>
        <button
          onClick={onClose}
          className="ml-4 shrink-0 w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center transition-colors"
          aria-label="Close video"
        >
          <X className="h-4 w-4 text-white" />
        </button>
      </div>

      {/* Video player — fills remaining space */}
      <div className="flex-1 flex items-center justify-center p-2 sm:p-4">
        <div className="w-full h-full max-w-6xl">
          <iframe
            src={getDriveEmbedUrl(video.driveFileId)}
            className="w-full h-full rounded-lg"
            allow="autoplay; fullscreen"
            allowFullScreen
            title={videoTitle(video)}
            style={{ minHeight: "300px" }}
          />
        </div>
      </div>

      {/* Bottom close button — always visible on mobile, respects home indicator safe area */}
      <div className="shrink-0 flex justify-center px-4 bg-black/80 border-t border-white/10 sm:hidden" style={{ paddingTop: '12px', paddingBottom: 'max(12px, env(safe-area-inset-bottom))' }}>
        <button
          onClick={onClose}
          className="flex items-center gap-2 px-6 py-2.5 rounded-full bg-white/15 hover:bg-white/25 text-white font-semibold text-sm transition-colors"
        >
          <X className="h-4 w-4" /> Close Video
        </button>
      </div>
    </div>
  );
}

function VideoCard({ video, isAdmin, onPlay }: { video: Video; isAdmin: boolean; onPlay: () => void }) {
  const [thumbFailed, setThumbFailed] = useState(false);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");
  const utils = trpc.useUtils();
  const rename = trpc.library.renameVideo.useMutation({
    onSuccess: () => {
      setEditing(false);
      utils.library.list.invalidate();
      toast.success("Title updated");
    },
    onError: (e) => toast.error(e.message),
  });
  const hide = trpc.library.hideVideo.useMutation({
    onSuccess: () => {
      utils.library.list.invalidate();
      utils.library.categories.invalidate();
      toast.success("Removed from the library");
    },
    onError: (e) => toast.error(e.message),
  });
  return (
    <Card
      className="overflow-hidden border border-border/60 hover:border-primary/40 transition-all hover:shadow-md cursor-pointer group"
      onClick={onPlay}
    >
      <div className="relative bg-muted aspect-video flex items-center justify-center">
        {/* Real Drive thumbnail when available; gradient fallback otherwise */}
        {!thumbFailed ? (
          <img
            src={getDriveThumbnailUrl(video.driveFileId)}
            alt={videoTitle(video)}
            loading="lazy"
            className="absolute inset-0 w-full h-full object-cover"
            onError={() => setThumbFailed(true)}
          />
        ) : (
          <div className="absolute inset-0 bg-gradient-to-br from-primary/10 to-primary/5" />
        )}
        {/* Play overlay — darkens slightly on hover for contrast over the poster */}
        <div className="absolute inset-0 bg-black/0 group-hover:bg-black/10 transition-colors" />
        <div className="relative z-10 flex flex-col items-center gap-2">
          <div className="w-14 h-14 rounded-full bg-primary/90 flex items-center justify-center shadow-lg group-hover:scale-110 transition-transform duration-200">
            <Play className="h-6 w-6 text-white fill-white ml-1" />
          </div>
        </div>
      </div>
      <CardContent className="p-3">
        {editing ? (
          // Clicks inside the editor must not open the player
          <form
            className="space-y-2"
            onClick={(e) => e.stopPropagation()}
            onSubmit={(e) => { e.preventDefault(); rename.mutate({ id: video.id, title: draft }); }}
          >
            <Input autoFocus value={draft} onChange={(e) => setDraft(e.target.value)} placeholder={video.name} />
            <p className="text-xs text-muted-foreground">Leave blank to use the Drive file name.</p>
            <div className="flex gap-2">
              <Button type="submit" size="sm" disabled={rename.isPending}>
                {rename.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : "Save"}
              </Button>
              <Button type="button" size="sm" variant="ghost" onClick={() => setEditing(false)}>Cancel</Button>
            </div>
          </form>
        ) : (
          <div className="flex items-start gap-2">
            <p className="flex-1 text-sm font-medium text-foreground line-clamp-2 leading-snug">{videoTitle(video)}</p>
            {isAdmin && (
              <div className="shrink-0 flex items-center gap-1.5">
                <button
                  onClick={(e) => { e.stopPropagation(); setDraft(videoTitle(video)); setEditing(true); }}
                  className="p-1 -m-1 rounded text-muted-foreground hover:text-foreground hover:bg-muted"
                  aria-label="Rename video"
                  title="Rename"
                >
                  <Pencil className="h-3.5 w-3.5" />
                </button>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    if (confirm(`Remove "${videoTitle(video)}" from the library? The Drive file is not deleted.`)) {
                      hide.mutate({ id: video.id, hidden: true });
                    }
                  }}
                  disabled={hide.isPending}
                  className="p-1 -m-1 rounded text-muted-foreground hover:text-destructive hover:bg-muted"
                  aria-label="Remove video"
                  title="Remove from library"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
          </div>
        )}
        <div className="flex items-center justify-between mt-2">
          <Badge variant="secondary" className="text-xs">{video.category}</Badge>
          {video.driveCreatedAt && (
            <span className="text-xs text-muted-foreground">
              {etDate(video.driveCreatedAt)}
            </span>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

// Episode player: audio + show notes. Notes are stored as plain text, never HTML.
function EpisodeModal({ episode, isAdmin, onClose }: { episode: Episode; isAdmin: boolean; onClose: () => void }) {
  const utils = trpc.useUtils();
  const [editingLink, setEditingLink] = useState(false);
  const [linkInput, setLinkInput] = useState("");
  const setLink = trpc.library.setEpisodeSpotifyLink.useMutation({
    onSuccess: () => {
      setEditingLink(false);
      setLinkInput("");
      utils.library.episodes.invalidate();
    },
    onError: (e) => toast.error(e.message),
  });

  useEffect(() => {
    const handler = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [onClose]);

  useEffect(() => {
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = ""; };
  }, []);

  const duration = formatDuration(episode.durationSeconds);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 p-0 sm:p-4"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div
        className="bg-background w-full sm:max-w-2xl max-h-[92vh] flex flex-col rounded-t-2xl sm:rounded-2xl overflow-hidden shadow-xl"
        style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
      >
        <div className="flex items-start gap-4 p-4 border-b border-border">
          {episode.imageUrl && (
            <img src={episode.imageUrl} alt="" className="w-20 h-20 rounded-lg object-cover shrink-0" />
          )}
          <div className="min-w-0 flex-1">
            <p className="text-xs text-muted-foreground">
              Regulated Kids{episode.episodeNumber ? ` · Episode ${episode.episodeNumber}` : ""}
              {episode.publishedAt ? ` · ${etDate(episode.publishedAt)}` : ""}
              {duration ? ` · ${duration}` : ""}
            </p>
            <h2 className="font-semibold text-foreground leading-snug mt-1">{episode.title}</h2>
            <Badge variant="secondary" className="text-xs mt-2">{episode.category}</Badge>
          </div>
          <button
            onClick={onClose}
            className="shrink-0 w-8 h-8 rounded-full bg-muted hover:bg-muted/70 flex items-center justify-center transition-colors"
            aria-label="Close episode"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* One scroll area so long show notes never squeeze the player */}
        <div className="flex-1 min-h-0 overflow-y-auto">
        <div className="p-4 space-y-3 border-b border-border">
          {episode.spotifyEpisodeId ? (
            <>
              {/* Spotify's own video player; the audio file below is the fallback */}
              <div className="aspect-video w-full rounded-lg overflow-hidden bg-black">
                <iframe
                  key={episode.spotifyEpisodeId}
                  src={`https://open.spotify.com/embed/episode/${episode.spotifyEpisodeId}/video`}
                  className="w-full h-full"
                  allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
                  allowFullScreen
                  loading="lazy"
                  title={episode.title}
                />
              </div>
              <details className="text-sm">
                <summary className="cursor-pointer text-muted-foreground hover:text-foreground">
                  Video not playing? Listen to the audio
                </summary>
                <audio src={episode.audioUrl} controls preload="none" className="w-full mt-2" />
              </details>
            </>
          ) : (
            <audio src={episode.audioUrl} controls autoPlay preload="none" className="w-full" />
          )}

          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <a
              href={episode.spotifyEpisodeId ? `https://open.spotify.com/episode/${episode.spotifyEpisodeId}` : SPOTIFY_SHOW_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-sm text-primary hover:underline"
            >
              <ExternalLink className="h-3.5 w-3.5" /> Open in Spotify
            </a>
            {isAdmin && !editingLink && (
              <button
                onClick={() => { setEditingLink(true); setLinkInput(""); }}
                className="text-xs text-muted-foreground hover:text-foreground underline"
              >
                {episode.spotifyEpisodeId ? "Change video link" : "Add the video (Spotify link)"}
              </button>
            )}
          </div>

          {isAdmin && editingLink && (
            <form
              className="space-y-2"
              onSubmit={(e) => { e.preventDefault(); setLink.mutate({ id: episode.id, link: linkInput }); }}
            >
              <p className="text-xs text-muted-foreground">
                In Spotify, open this episode, tap Share, then Copy link, and paste it here.
                {episode.spotifyEpisodeId ? " Leave blank and save to remove the video." : ""}
              </p>
              <div className="flex gap-2">
                <Input
                  autoFocus
                  value={linkInput}
                  onChange={(e) => setLinkInput(e.target.value)}
                  placeholder="https://open.spotify.com/episode/..."
                />
                <Button type="submit" size="sm" disabled={setLink.isPending}>
                  {setLink.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : "Save"}
                </Button>
                <Button type="button" size="sm" variant="ghost" onClick={() => setEditingLink(false)}>
                  Cancel
                </Button>
              </div>
            </form>
          )}
        </div>

        {episode.description && (
          <div className="p-4 text-sm text-muted-foreground whitespace-pre-line leading-relaxed">
            {episode.description}
          </div>
        )}
        </div>
      </div>
    </div>
  );
}

function EpisodeCard({ episode, onPlay }: { episode: Episode; onPlay: () => void }) {
  const duration = formatDuration(episode.durationSeconds);
  return (
    <Card
      className="overflow-hidden border border-border/60 hover:border-primary/40 transition-all hover:shadow-md cursor-pointer group"
      onClick={onPlay}
    >
      <CardContent className="p-3 flex gap-3">
        <div className="relative w-20 h-20 shrink-0 rounded-md overflow-hidden bg-gradient-to-br from-primary/15 to-primary/5 flex items-center justify-center">
          {episode.imageUrl ? (
            <img src={episode.imageUrl} alt="" loading="lazy" className="absolute inset-0 w-full h-full object-cover" />
          ) : (
            <Headphones className="h-7 w-7 text-primary/60" />
          )}
          <div className="absolute inset-0 flex items-center justify-center bg-black/0 group-hover:bg-black/25 transition-colors">
            <Play className="h-6 w-6 text-white fill-white opacity-0 group-hover:opacity-100 transition-opacity" />
          </div>
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-xs text-muted-foreground">
            {episode.episodeNumber ? `Ep ${episode.episodeNumber} · ` : ""}
            {episode.publishedAt ? etDate(episode.publishedAt) : ""}
            {duration ? ` · ${duration}` : ""}
          </p>
          <p className="text-sm font-medium text-foreground line-clamp-2 leading-snug mt-0.5">{episode.title}</p>
          <div className="flex items-center gap-2 mt-1.5">
            <Badge variant="secondary" className="text-xs">{episode.category}</Badge>
            {episode.spotifyEpisodeId && (
              <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                <VideoIcon className="h-3.5 w-3.5" /> Video
              </span>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function SectionHeader({ icon, title, subtitle, count }: { icon: React.ReactNode; title: string; subtitle: string; count: number }) {
  return (
    <div className="flex items-end justify-between gap-3 border-b border-border pb-2">
      <div>
        <h2 className="text-lg font-semibold text-foreground flex items-center gap-2">{icon}{title}</h2>
        <p className="text-xs text-muted-foreground mt-0.5">{subtitle}</p>
      </div>
      <span className="text-xs text-muted-foreground shrink-0">{count}</span>
    </div>
  );
}

export default function LearningLibrary() {
  const { user } = useAuth();
  const [search, setSearch] = useState("");
  const [activeCategory, setActiveCategory] = useState("All");
  const [activeVideo, setActiveVideo] = useState<Video | null>(null);
  const [activeEpisodeId, setActiveEpisodeId] = useState<number | null>(null);
  const [showAllEpisodes, setShowAllEpisodes] = useState(false);

  const filters = { search: search || undefined, category: activeCategory !== "All" ? activeCategory : undefined };
  const utils = trpc.useUtils();
  const categoriesQuery = trpc.library.categories.useQuery();
  const videosQuery = trpc.library.list.useQuery(filters);
  const episodesQuery = trpc.library.episodes.useQuery(filters);

  const syncMutation = trpc.library.sync.useMutation({
    onSuccess: (result) => {
      const prunedMsg = result.pruned ? `, ${result.pruned} removed` : "";
      const podcastMsg = result.podcast.errors
        ? "Podcast feed could not be read."
        : `Podcast: ${result.podcast.synced} episodes${result.podcast.videoLinked ? `, ${result.podcast.videoLinked} videos linked` : ""}.`;
      toast.success(`${podcastMsg} Vault: ${result.synced} videos${prunedMsg}.`, { duration: 8000 });
      utils.library.invalidate();
    },
    onError: () => toast.error("Sync failed. Please try again."),
  });

  const categories = useMemo(() => ["All", ...(categoriesQuery.data ?? [])], [categoriesQuery.data]);
  const videos = (videosQuery.data ?? []) as Video[];
  const episodes = (episodesQuery.data ?? []) as Episode[];
  const isLoading = videosQuery.isLoading || episodesQuery.isLoading;
  // Looked up from the list (not stored) so an admin's link edit shows at once.
  const activeEpisode = episodes.find((e) => e.id === activeEpisodeId) ?? null;
  const isFiltered = Boolean(search) || activeCategory !== "All";
  // New episodes land weekly; keep the Vault visible by showing the latest few
  // unless the user expands the list or is filtering.
  const EPISODE_PREVIEW = 6;
  const visibleEpisodes = showAllEpisodes || isFiltered ? episodes : episodes.slice(0, EPISODE_PREVIEW);

  return (
    <AppLayout>
      {activeVideo && (
        <VideoModal video={activeVideo} onClose={() => setActiveVideo(null)} />
      )}
      {activeEpisode && (
        <EpisodeModal episode={activeEpisode} isAdmin={user?.role === "admin"} onClose={() => setActiveEpisodeId(null)} />
      )}

      <div className="max-w-6xl mx-auto px-4 py-6 space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-foreground flex items-center gap-2">
              <BookOpen className="h-6 w-6 text-primary" />
              Learning Library
            </h1>
            <p className="text-sm text-muted-foreground mt-1">
              New Regulated Kids episodes every week, plus the best of our older videos.
            </p>
          </div>
          {user?.role === "admin" && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => syncMutation.mutate()}
              disabled={syncMutation.isPending}
              className="gap-2 self-start sm:self-auto"
            >
              {syncMutation.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <RefreshCw className="h-4 w-4" />
              )}
              Sync library
            </Button>
          )}
        </div>

        {/* Search */}
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search episodes and videos..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>

        {/* Topic filters — apply to both sections */}
        <div className="flex flex-wrap gap-2">
          {categories.map((cat) => (
            <button
              key={cat}
              onClick={() => setActiveCategory(cat)}
              className={`px-3 py-1.5 rounded-full text-sm font-medium transition-colors border ${
                activeCategory === cat
                  ? "bg-primary text-primary-foreground border-primary"
                  : "bg-transparent text-muted-foreground border-border hover:border-primary/40 hover:text-foreground"
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {isLoading ? (
          <div className="flex items-center justify-center py-16">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
          </div>
        ) : videos.length === 0 && episodes.length === 0 ? (
          <div className="text-center py-16 text-muted-foreground">
            {isFiltered ? "Nothing matches your search." : "Nothing here yet. An admin can sync the library."}
          </div>
        ) : (
          <div className="space-y-10">
            {episodes.length > 0 && (
              <section className="space-y-4">
                <SectionHeader
                  icon={<Headphones className="h-5 w-5 text-primary" />}
                  title="Regulated Kids Podcast"
                  subtitle="Our weekly show with Dr. Rob and Dr. Kyle. Newest first."
                  count={episodes.length}
                />
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {visibleEpisodes.map((ep) => (
                    <EpisodeCard key={ep.id} episode={ep} onPlay={() => setActiveEpisodeId(ep.id)} />
                  ))}
                </div>
                {visibleEpisodes.length < episodes.length && (
                  <div className="flex justify-center">
                    <Button variant="outline" size="sm" onClick={() => setShowAllEpisodes(true)}>
                      Show all {episodes.length} episodes
                    </Button>
                  </div>
                )}
              </section>
            )}

            {videos.length > 0 && (
              <section className="space-y-4">
                <SectionHeader
                  icon={<Archive className="h-5 w-5 text-primary" />}
                  title="From the Vault"
                  subtitle="Older videos and episodes that still hold up."
                  count={videos.length}
                />
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {videos.map((video) => (
                    <VideoCard key={video.id} video={video} isAdmin={user?.role === "admin"} onPlay={() => setActiveVideo(video)} />
                  ))}
                </div>
              </section>
            )}
          </div>
        )}
      </div>
    </AppLayout>
  );
}
