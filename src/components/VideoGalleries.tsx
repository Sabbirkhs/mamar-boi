import React, { useMemo, useState } from 'react';
import { Play, Tv, ListVideo, X, Film } from 'lucide-react';
import { RealityVideo, VideoItem } from '../types/dhushor';
import { User } from '../lib/firebase';
import { EngagementBar } from './EngagementBar';

interface VideoGalleriesProps {
  mode: 'videos' | 'reality';
  videos: VideoItem[];
  realityVideos: RealityVideo[];
  user?: User | null;
  onRequestSignIn?: () => void;
}

export const VideoGalleries: React.FC<VideoGalleriesProps> = ({
  mode,
  videos,
  realityVideos,
  user = null,
  onRequestSignIn,
}) => {
  const [theaterVideo, setTheaterVideo] = useState<{
    title: string;
    youtubeId: string;
    playlistId?: string;
    playlistItems?: VideoItem['playlistItems'];
    subtitle?: string;
  } | null>(null);

  const realityCategories = useMemo(() => {
    const map = new Map<string, RealityVideo[]>();
    for (const rv of realityVideos) {
      const cat = rv.category || 'ডকুমেন্টারি';
      if (!map.has(cat)) map.set(cat, []);
      map.get(cat)!.push(rv);
    }
    return Array.from(map.entries());
  }, [realityVideos]);

  return (
    <div className="space-y-6">
      {mode === 'videos' ? (
        <>
          <div>
            <h2 className="text-2xl font-bold font-serif-bn">ইউটিউব ভিডিও ও প্লেলিস্ট</h2>
            <p className="text-sm text-[var(--dp-muted)] mt-1">
              একক ভিডিও এবং সম্পূর্ণ প্লেলিস্ট থিয়েটার মোডে দেখুন
            </p>
          </div>

          {videos.length === 0 ? (
            <div className="p-10 rounded-2xl border border-dashed border-[var(--dp-border)] text-center text-sm text-[var(--dp-muted)]">
              এখনো কোনো ভিডিও যোগ করা হয়নি।
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 perspective-stage">
              {videos.map((v) => (
                <div
                  key={v.id}
                  className="card-3d-elevate rounded-2xl border border-[var(--dp-border)] bg-[var(--dp-surface)] overflow-hidden group flex flex-col justify-between"
                >
                  <button
                    type="button"
                    onClick={() =>
                      setTheaterVideo({
                        title: v.title,
                        youtubeId: v.youtubeId || v.playlistItems?.[0]?.videoId || '',
                        playlistId: v.playlistId,
                        playlistItems: v.playlistItems,
                        subtitle: v.channelName,
                      })
                    }
                    className="text-left cursor-pointer w-full"
                  >
                    <div className="aspect-video bg-[#101a36] relative overflow-hidden">
                      {v.thumbnailUrl ? (
                        <img
                          src={v.thumbnailUrl}
                          alt={v.title}
                          className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-white/60">
                          <Tv className="w-10 h-10" />
                        </div>
                      )}
                      <div className="absolute inset-0 bg-black/25 flex items-center justify-center">
                        <span className="w-12 h-12 rounded-full bg-[#dfb15b] text-[#101a36] flex items-center justify-center shadow-lg">
                          <Play className="w-5 h-5 fill-current ml-0.5" />
                        </span>
                      </div>
                      {v.isPlaylist && (
                        <span className="absolute bottom-2 right-2 px-2 py-0.5 rounded bg-black/80 text-white text-[10px] font-bold inline-flex items-center gap-1">
                          <ListVideo className="w-3 h-3" />
                          প্লেলিস্ট ({v.playlistItems?.length || 'সব'})
                        </span>
                      )}
                    </div>
                    <div className="p-4 pb-2">
                      <div className="text-[11px] font-semibold text-[var(--dp-accent)]">
                        {v.category || 'ভিডিও'}
                      </div>
                      <h3 className="font-bold text-base mt-1 line-clamp-2">{v.title}</h3>
                      <p className="text-xs text-[var(--dp-muted)] mt-1">{v.channelName}</p>
                    </div>
                  </button>
                  <div className="px-4 pb-3.5 pt-2">
                    <EngagementBar
                      targetType="video"
                      targetId={v.youtubeId || v.playlistId || v.id}
                      title={v.title}
                      author={v.channelName}
                      kindLabel={v.category || 'ভিডিও'}
                      user={user}
                      onRequestSignIn={onRequestSignIn}
                      variant="compact"
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      ) : (
        /* Netflix-style Categorized Reality / Documentary Section */
        <div className="space-y-8">
          <div className="rounded-3xl bg-[var(--dp-surface-alt)] border border-[var(--dp-border)] p-6 sm:p-8 shadow-sm">
            <div className="inline-flex items-center gap-2 text-xs font-bold text-[var(--dp-accent-dark)] dark:text-[var(--dp-accent)]">
              <Film className="w-4 h-4" />
              <span>বাস্তবধর্মী ডকুমেন্টারি সংগ্রহ</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold font-serif-bn text-[var(--dp-heading)] mt-2">
              রিয়ালিটি ও ডকুমেন্টারি গ্যালারি
            </h2>
            <p className="text-sm text-[var(--dp-muted)] mt-1 max-w-2xl">
              ইতিহাস, সমাজ, অনুসন্ধান ও বাস্তব জীবনের নির্মিত প্রামাণ্যচিত্রের বিভাগভিত্তিক প্রদর্শনী
            </p>
          </div>

          {realityCategories.length === 0 ? (
            <div className="p-10 rounded-2xl border border-dashed border-[var(--dp-border)] text-center text-sm text-[var(--dp-muted)]">
              এখনো কোনো ডকুমেন্টারি যোগ করা হয়নি।
            </div>
          ) : (
            realityCategories.map(([catName, list]) => (
              <section key={catName} className="space-y-3">
                <h3 className="text-lg font-bold font-serif-bn flex items-center gap-2">
                  <span className="w-1.5 h-5 rounded-full bg-[var(--dp-accent)]" />
                  <span>{catName}</span>
                </h3>
                <div className="flex gap-5 overflow-x-auto pb-4 pt-2 scrollbar-thin perspective-stage">
                  {list.map((rv) => (
                    <div
                      key={rv.id}
                      className="card-3d-elevate w-72 shrink-0 rounded-2xl border border-[var(--dp-border)] bg-[var(--dp-surface)] overflow-hidden hover:border-[var(--dp-accent)] group flex flex-col justify-between"
                    >
                      <button
                        type="button"
                        onClick={() =>
                          setTheaterVideo({
                            title: rv.title,
                            youtubeId: rv.youtubeId,
                            subtitle: rv.description,
                          })
                        }
                        className="text-left cursor-pointer w-full"
                      >
                        <div className="aspect-video bg-[#101a36] relative overflow-hidden">
                          <img
                            src={
                              rv.thumbnailUrl ||
                              `https://i.ytimg.com/vi/${rv.youtubeId}/hqdefault.jpg`
                            }
                            alt={rv.title}
                            className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                          />
                          <div className="absolute inset-0 bg-black/25 flex items-center justify-center">
                            <span className="w-11 h-11 rounded-full bg-white/90 text-[#101a36] flex items-center justify-center">
                              <Play className="w-5 h-5 fill-current ml-0.5" />
                            </span>
                          </div>
                          {rv.duration && (
                            <span className="absolute bottom-2 right-2 px-2 py-0.5 rounded bg-black/80 text-white text-[10px] font-mono">
                              {rv.duration}
                            </span>
                          )}
                        </div>
                        <div className="p-3.5 pb-2">
                          <h4 className="font-bold text-sm line-clamp-1">{rv.title}</h4>
                          <p className="text-xs text-[var(--dp-muted)] mt-1 line-clamp-2">
                            {rv.description}
                          </p>
                        </div>
                      </button>
                      <div className="px-3.5 pb-3 pt-1">
                        <EngagementBar
                          targetType="video"
                          targetId={rv.youtubeId || rv.id}
                          title={rv.title}
                          summary={rv.description}
                          kindLabel={rv.category || 'ডকুমেন্টারি'}
                          user={user}
                          onRequestSignIn={onRequestSignIn}
                          variant="compact"
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            ))
          )}
        </div>
      )}

      {/* Theater Mode Player Modal */}
      {theaterVideo && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6">
          <div className="max-w-5xl w-full rounded-3xl bg-[#0e1422] border border-white/15 overflow-hidden shadow-2xl text-white">
            <div className="px-5 py-3.5 border-b border-white/10 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <h3 className="font-bold text-base truncate">{theaterVideo.title}</h3>
                {theaterVideo.subtitle && (
                  <p className="text-xs text-white/65 truncate">{theaterVideo.subtitle}</p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setTheaterVideo(null)}
                className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12">
              <div
                className={
                  theaterVideo.playlistItems && theaterVideo.playlistItems.length > 0
                    ? 'lg:col-span-8 aspect-video bg-black'
                    : 'lg:col-span-12 aspect-video bg-black'
                }
              >
                <iframe
                  src={
                    theaterVideo.youtubeId
                      ? `https://www.youtube.com/embed/${encodeURIComponent(theaterVideo.youtubeId)}?autoplay=1${
                          theaterVideo.playlistId
                            ? `&list=${encodeURIComponent(theaterVideo.playlistId)}`
                            : ''
                        }`
                      : `https://www.youtube.com/embed/videoseries?list=${encodeURIComponent(
                          theaterVideo.playlistId || ''
                        )}`
                  }
                  title={theaterVideo.title}
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                  className="w-full h-full border-0"
                />
              </div>

              {theaterVideo.playlistItems && theaterVideo.playlistItems.length > 0 && (
                <div className="lg:col-span-4 max-h-[420px] overflow-y-auto border-l border-white/10 p-3 space-y-2">
                  <div className="text-xs font-bold text-[#dfb15b] px-1">
                    প্লেলিস্ট পর্বসমূহ ({theaterVideo.playlistItems.length})
                  </div>
                  {theaterVideo.playlistItems.map((ep, idx) => (
                    <button
                      key={`${ep.videoId}-${idx}`}
                      type="button"
                      onClick={() =>
                        setTheaterVideo((prev) =>
                          prev ? { ...prev, youtubeId: ep.videoId, title: ep.title } : null
                        )
                      }
                      className={`w-full text-left p-2 rounded-xl flex items-center gap-2.5 text-xs transition cursor-pointer ${
                        theaterVideo.youtubeId === ep.videoId
                          ? 'bg-[#dfb15b]/20 border border-[#dfb15b]/50'
                          : 'hover:bg-white/10'
                      }`}
                    >
                      <img
                        src={ep.thumbnailUrl}
                        alt={ep.title}
                        className="w-16 h-10 object-cover rounded shrink-0"
                      />
                      <div className="min-w-0">
                        <div className="font-semibold line-clamp-2">{ep.title}</div>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="p-4 sm:px-5 border-t border-white/10 max-h-64 overflow-y-auto">
              <EngagementBar
                targetType="video"
                targetId={theaterVideo.youtubeId || theaterVideo.playlistId || theaterVideo.title}
                title={theaterVideo.title}
                summary={theaterVideo.subtitle}
                kindLabel={mode === 'reality' ? 'ডকুমেন্টারি' : 'ভিডিও'}
                user={user}
                onRequestSignIn={onRequestSignIn}
                variant="full"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
