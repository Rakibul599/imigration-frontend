'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Eye,
  Facebook,
  Link2,
  MessageCircle,
  Play,
  Search,
  Share2,
  Video as VideoIcon,
  X,
  Youtube,
} from 'lucide-react';

const API_BASE = process.env.NEXT_PUBLIC_BACKEND_API_URL || 'http://127.0.0.1:8000/api';
const PER_PAGE = 9;

export interface GalleryVideo {
  id: number;
  title: string;
  description?: string | null;
  source_type: 'upload' | 'youtube' | 'facebook';
  video_url?: string | null;
  thumbnail_url?: string | null;
  external_url?: string | null;
  embed_url?: string | null;
  duration_seconds?: number | null;
  views?: number;
  created_at: string;
}

interface PaginatedVideos {
  data: GalleryVideo[];
  current_page: number;
  last_page: number;
  total: number;
}

function formatDuration(totalSeconds?: number | null): string {
  if (!totalSeconds || totalSeconds <= 0) return '';
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const mm = hours > 0 ? String(minutes).padStart(2, '0') : String(minutes);
  return `${hours > 0 ? `${hours}:` : ''}${mm}:${String(seconds).padStart(2, '0')}`;
}

function formatRelativeDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const diffDays = Math.floor((Date.now() - date.getTime()) / 86400000);
  if (diffDays <= 0) return 'Today';
  if (diffDays === 1) return 'Yesterday';
  if (diffDays < 30) return `${diffDays} days ago`;
  const months = Math.floor(diffDays / 30);
  if (months < 12) return `${months} month${months > 1 ? 's' : ''} ago`;
  const years = Math.floor(months / 12);
  return `${years} year${years > 1 ? 's' : ''} ago`;
}

function getShareUrl(video: GalleryVideo): string {
  if (typeof window === 'undefined') return '';
  return `${window.location.origin}/?video=${video.id}#acco-videos`;
}

/** Page numbers with gaps, e.g. 1 … 4 5 6 … 12 */
function getPageList(current: number, last: number): (number | 'gap')[] {
  const pages = new Set<number>([1, last, current, current - 1, current + 1]);
  const sorted = Array.from(pages).filter((p) => p >= 1 && p <= last).sort((a, b) => a - b);
  const result: (number | 'gap')[] = [];
  sorted.forEach((page, idx) => {
    if (idx > 0 && page - sorted[idx - 1] > 1) result.push('gap');
    result.push(page);
  });
  return result;
}

function SourceBadge({ type }: { type: GalleryVideo['source_type'] }) {
  if (type === 'youtube') {
    return (
      <span className="inline-flex items-center gap-1 rounded-md bg-red-600 px-1.5 py-0.5 text-[10px] font-bold text-white">
        <Youtube size={11} /> YouTube
      </span>
    );
  }
  if (type === 'facebook') {
    return (
      <span className="inline-flex items-center gap-1 rounded-md bg-[#1877f2] px-1.5 py-0.5 text-[10px] font-bold text-white">
        <Facebook size={11} /> Facebook
      </span>
    );
  }
  return null;
}

function SharePanel({ video, onClose }: { video: GalleryVideo; onClose: () => void }) {
  const [copied, setCopied] = useState(false);
  const shareUrl = getShareUrl(video);
  const encoded = encodeURIComponent(shareUrl);
  const text = encodeURIComponent(video.title);

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
    } catch {
      const input = document.createElement('input');
      input.value = shareUrl;
      document.body.appendChild(input);
      input.select();
      document.execCommand('copy');
      document.body.removeChild(input);
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center bg-slate-900/60 p-0 sm:p-4" onClick={onClose}>
      <div
        className="w-full sm:max-w-md rounded-t-2xl sm:rounded-2xl bg-white p-5 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-label="Share video"
      >
        <div className="mb-4 flex items-center justify-between">
          <h3 className="m-0 text-base font-bold text-slate-900">Share video</h3>
          <button type="button" onClick={onClose} className="rounded-full p-1.5 text-slate-500 hover:bg-slate-100" aria-label="Close">
            <X size={18} />
          </button>
        </div>

        <div className="mb-4 grid grid-cols-3 gap-3 text-center">
          <a
            href={`https://wa.me/?text=${text}%20${encoded}`}
            target="_blank"
            rel="noopener noreferrer"
            className="flex flex-col items-center gap-1.5 rounded-xl p-2 text-xs font-semibold text-slate-700 no-underline hover:bg-slate-50"
          >
            <span className="flex h-11 w-11 items-center justify-center rounded-full bg-[#25d366] text-white"><MessageCircle size={20} /></span>
            WhatsApp
          </a>
          <a
            href={`https://www.facebook.com/sharer/sharer.php?u=${encoded}`}
            target="_blank"
            rel="noopener noreferrer"
            className="flex flex-col items-center gap-1.5 rounded-xl p-2 text-xs font-semibold text-slate-700 no-underline hover:bg-slate-50"
          >
            <span className="flex h-11 w-11 items-center justify-center rounded-full bg-[#1877f2] text-white"><Facebook size={20} /></span>
            Facebook
          </a>
          {video.external_url ? (
            <a
              href={video.external_url}
              target="_blank"
              rel="noopener noreferrer"
              className="flex flex-col items-center gap-1.5 rounded-xl p-2 text-xs font-semibold text-slate-700 no-underline hover:bg-slate-50"
            >
              <span className="flex h-11 w-11 items-center justify-center rounded-full bg-slate-800 text-white"><Link2 size={20} /></span>
              Original
            </a>
          ) : (
            <button
              type="button"
              onClick={copyLink}
              className="flex flex-col items-center gap-1.5 rounded-xl border-0 bg-transparent p-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              <span className="flex h-11 w-11 items-center justify-center rounded-full bg-slate-800 text-white"><Link2 size={20} /></span>
              Copy link
            </button>
          )}
        </div>

        <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 p-1.5 pl-3">
          <input readOnly value={shareUrl} className="min-w-0 flex-1 bg-transparent text-xs text-slate-600 outline-none" onFocus={(e) => e.target.select()} />
          <button
            type="button"
            onClick={copyLink}
            className="inline-flex shrink-0 items-center gap-1 rounded-lg border-0 bg-[#0b4da2] px-3 py-2 text-xs font-bold text-white hover:bg-[#083c80] cursor-pointer"
          >
            {copied ? <Check size={14} /> : <Copy size={14} />}
            {copied ? 'Copied' : 'Copy'}
          </button>
        </div>
      </div>
    </div>
  );
}

function VideoPlayerModal({
  video,
  onClose,
  onShare,
}: {
  video: GalleryVideo;
  onClose: () => void;
  onShare: () => void;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = previousOverflow;
    };
  }, [onClose]);

  const embedSrc =
    video.source_type === 'youtube' && video.embed_url
      ? `${video.embed_url}?autoplay=1&rel=0`
      : video.source_type === 'facebook' && video.embed_url
      ? `${video.embed_url}&autoplay=true`
      : null;

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/85 p-2 sm:p-6" onClick={onClose}>
      <div className="w-full max-w-5xl" onClick={(e) => e.stopPropagation()} role="dialog" aria-label={video.title}>
        <div className="mb-2 flex justify-end">
          <button type="button" onClick={onClose} className="rounded-full bg-white/10 p-2 text-white hover:bg-white/20 border-0 cursor-pointer" aria-label="Close video">
            <X size={20} />
          </button>
        </div>
        <div className="relative w-full overflow-hidden rounded-xl bg-black" style={{ aspectRatio: '16 / 9' }}>
          {video.source_type === 'upload' && video.video_url ? (
            <video
              src={video.video_url}
              poster={video.thumbnail_url || undefined}
              controls
              autoPlay
              playsInline
              preload="metadata"
              className="h-full w-full"
            />
          ) : embedSrc ? (
            <iframe
              src={embedSrc}
              title={video.title}
              className="h-full w-full border-0"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
              allowFullScreen
            />
          ) : (
            <div className="flex h-full items-center justify-center text-sm text-white/70">This video is not available.</div>
          )}
        </div>
        <div className="mt-3 flex flex-col gap-3 rounded-xl bg-white p-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <h3 className="m-0 text-base font-bold text-slate-900 sm:text-lg">{video.title}</h3>
            <p className="m-0 mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
              <span className="inline-flex items-center gap-1"><Eye size={13} /> {(video.views || 0).toLocaleString()} views</span>
              <span>{formatRelativeDate(video.created_at)}</span>
              <SourceBadge type={video.source_type} />
            </p>
            {video.description && <p className="m-0 mt-2 whitespace-pre-line text-sm text-slate-600">{video.description}</p>}
          </div>
          <button
            type="button"
            onClick={onShare}
            className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-full border-0 bg-slate-100 px-4 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-200 cursor-pointer"
          >
            <Share2 size={16} /> Share
          </button>
        </div>
      </div>
    </div>
  );
}

export default function VideoGallerySection() {
  const [videos, setVideos] = useState<GalleryVideo[]>([]);
  const [page, setPage] = useState(1);
  const [lastPage, setLastPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  // Until the first answer arrives nothing is shown (no placeholder boxes on the home page).
  const [initialised, setInitialised] = useState(false);
  // Whether any video exists at all, so a search with no results does not hide the section.
  const [hasAnyVideos, setHasAnyVideos] = useState(false);
  const [searchInput, setSearchInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeVideo, setActiveVideo] = useState<GalleryVideo | null>(null);
  const [shareVideo, setShareVideo] = useState<GalleryVideo | null>(null);

  const loadPage = useCallback(async (targetPage: number, query: string) => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ page: String(targetPage), per_page: String(PER_PAGE) });
      if (query) params.set('search', query);
      const res = await fetch(`${API_BASE}/videos?${params.toString()}`, {
        headers: { Accept: 'application/json' },
        cache: 'no-store',
      });
      if (res.ok) {
        const data: PaginatedVideos = await res.json();
        setVideos(data.data || []);
        setLastPage(Math.max(1, data.last_page || 1));
        setTotal(data.total || 0);
        if (!query) setHasAnyVideos((data.total || 0) > 0);
        else if ((data.total || 0) > 0) setHasAnyVideos(true);
      }
    } catch {
      setVideos([]);
    } finally {
      setLoading(false);
      setInitialised(true);
    }
  }, []);

  useEffect(() => {
    loadPage(page, searchQuery);
  }, [page, searchQuery, loadPage]);

  // Search as the visitor types (short pause so every key press is not a request)
  useEffect(() => {
    const timer = setTimeout(() => {
      const next = searchInput.trim();
      if (next !== searchQuery) {
        setPage(1);
        setSearchQuery(next);
      }
    }, 350);
    return () => clearTimeout(timer);
  }, [searchInput, searchQuery]);

  const openVideo = useCallback((video: GalleryVideo) => {
    setActiveVideo(video);
    fetch(`${API_BASE}/videos/${video.id}/view`, { method: 'POST', headers: { Accept: 'application/json' } })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data && typeof data.views === 'number') {
          setVideos((list) => list.map((v) => (v.id === video.id ? { ...v, views: data.views } : v)));
          setActiveVideo((current) => (current && current.id === video.id ? { ...current, views: data.views } : current));
        }
      })
      .catch(() => {});
  }, []);

  // Open a shared video link (/?video=ID#acco-videos)
  useEffect(() => {
    const sharedId = new URLSearchParams(window.location.search).get('video');
    if (!sharedId || !/^\d+$/.test(sharedId)) return;
    fetch(`${API_BASE}/videos/${sharedId}`, { headers: { Accept: 'application/json' } })
      .then((res) => (res.ok ? res.json() : null))
      .then((video: GalleryVideo | null) => {
        if (video && video.id) {
          document.getElementById('acco-videos')?.scrollIntoView({ behavior: 'smooth' });
          openVideo(video);
        }
      })
      .catch(() => {});
  }, [openVideo]);

  const closeVideo = useCallback(() => {
    setActiveVideo(null);
    const url = new URL(window.location.href);
    if (url.searchParams.has('video')) {
      url.searchParams.delete('video');
      window.history.replaceState(null, '', url.pathname + url.search + url.hash);
    }
  }, []);

  const goToPage = (target: number) => {
    if (target < 1 || target > lastPage || target === page) return;
    setPage(target);
    document.getElementById('acco-videos')?.scrollIntoView({ behavior: 'smooth' });
  };

  // Nothing published yet (or still loading the first time): keep the home page as it was.
  if (!initialised || !hasAnyVideos) return null;

  return (
    <section id="acco-videos" className="bg-[#f0f3f7] py-14 sm:py-16">
      <div className="container">
        <div className="mb-8 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="section-kicker">VIDEO GALLERY</p>
            <h2 className="m-0 text-[27px] font-bold leading-tight tracking-tight text-[#1a283c] sm:text-[34px]">ACCO Videos</h2>
            <p className="m-0 mt-2 text-sm text-[#657389]">Watch our latest updates, guides and events.</p>
          </div>
          <div className="flex w-full flex-col gap-2 sm:w-auto sm:items-end">
            <form
              role="search"
              onSubmit={(e) => {
                e.preventDefault();
                setPage(1);
                setSearchQuery(searchInput.trim());
              }}
              className="relative w-full sm:w-72"
            >
              <Search size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search videos"
                aria-label="Search videos"
                className="w-full rounded-full border border-slate-300 bg-white py-2.5 pl-10 pr-10 text-sm text-slate-800 placeholder:text-slate-400 focus:border-[#0b4da2] focus:outline-none"
              />
              {searchInput && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchInput('');
                    setSearchQuery('');
                    setPage(1);
                  }}
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full border-0 bg-transparent p-1.5 text-slate-400 hover:text-slate-700 cursor-pointer"
                  aria-label="Clear search"
                >
                  <X size={15} />
                </button>
              )}
            </form>
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#657389]">
              <VideoIcon size={15} />
              {searchQuery ? `${total} result${total === 1 ? '' : 's'} for "${searchQuery}"` : `${total} video${total === 1 ? '' : 's'}`}
            </span>
          </div>
        </div>

        {!loading && videos.length === 0 && searchQuery && (
          <div className="rounded-xl border border-dashed border-slate-300 bg-white py-12 text-center">
            <Search size={28} className="mx-auto text-slate-300" />
            <p className="m-0 mt-2 text-sm font-semibold text-slate-700">No videos found for &quot;{searchQuery}&quot;</p>
            <p className="m-0 mt-1 text-xs text-slate-500">Try a different word.</p>
          </div>
        )}

        <div className="grid grid-cols-1 gap-x-5 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
          {videos.map((video) => (
                <article key={video.id} className="group">
                  <button
                    type="button"
                    onClick={() => openVideo(video)}
                    className="relative block w-full cursor-pointer overflow-hidden rounded-xl border-0 bg-slate-800 p-0"
                    style={{ aspectRatio: '16 / 9' }}
                    aria-label={`Play ${video.title}`}
                  >
                    {video.thumbnail_url ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={video.thumbnail_url}
                        alt=""
                        loading="lazy"
                        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#082f75] to-[#1a70c5] text-white/80">
                        {video.source_type === 'facebook' ? <Facebook size={42} /> : <VideoIcon size={42} />}
                      </div>
                    )}
                    <span className="absolute inset-0 flex items-center justify-center bg-black/0 transition-colors group-hover:bg-black/25">
                      <span className="flex h-14 w-14 items-center justify-center rounded-full bg-black/60 text-white opacity-90 transition-transform group-hover:scale-110">
                        <Play size={26} className="ml-1" fill="currentColor" />
                      </span>
                    </span>
                    {formatDuration(video.duration_seconds) && (
                      <span className="absolute bottom-2 right-2 rounded bg-black/80 px-1.5 py-0.5 text-[11px] font-semibold text-white">
                        {formatDuration(video.duration_seconds)}
                      </span>
                    )}
                    <span className="absolute left-2 top-2">
                      <SourceBadge type={video.source_type} />
                    </span>
                  </button>

                  <div className="mt-3 flex items-start gap-2">
                    <div className="min-w-0 flex-1">
                      <h3
                        className="m-0 cursor-pointer text-[15px] font-bold leading-snug text-[#1a283c] line-clamp-2 hover:text-[#0b4da2]"
                        onClick={() => openVideo(video)}
                        title={video.title}
                      >
                        {video.title}
                      </h3>
                      <p className="m-0 mt-1 text-xs text-[#748198]">
                        {(video.views || 0).toLocaleString()} views • {formatRelativeDate(video.created_at)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShareVideo(video)}
                      className="shrink-0 rounded-full border-0 bg-transparent p-2 text-slate-500 hover:bg-white hover:text-[#0b4da2] cursor-pointer"
                      aria-label={`Share ${video.title}`}
                      title="Share"
                    >
                      <Share2 size={17} />
                    </button>
                  </div>
                </article>
          ))}
        </div>

        {lastPage > 1 && (
          <nav className="mt-10 flex flex-wrap items-center justify-center gap-1.5" aria-label="Video pages">
            <button
              type="button"
              onClick={() => goToPage(page - 1)}
              disabled={page <= 1}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
            >
              <ChevronLeft size={15} /> Prev
            </button>
            {getPageList(page, lastPage).map((item, idx) =>
              item === 'gap' ? (
                <span key={`gap-${idx}`} className="px-1 text-slate-400">…</span>
              ) : (
                <button
                  key={item}
                  type="button"
                  onClick={() => goToPage(item)}
                  aria-current={item === page ? 'page' : undefined}
                  className={`min-w-[36px] rounded-lg border px-3 py-2 text-xs font-bold cursor-pointer ${
                    item === page
                      ? 'border-[#0b4da2] bg-[#0b4da2] text-white'
                      : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {item}
                </button>
              )
            )}
            <button
              type="button"
              onClick={() => goToPage(page + 1)}
              disabled={page >= lastPage}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
            >
              Next <ChevronRight size={15} />
            </button>
          </nav>
        )}
      </div>

      {activeVideo && (
        <VideoPlayerModal video={activeVideo} onClose={closeVideo} onShare={() => setShareVideo(activeVideo)} />
      )}
      {shareVideo && <SharePanel video={shareVideo} onClose={() => setShareVideo(null)} />}
    </section>
  );
}
