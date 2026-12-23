import React, { useEffect, useState } from 'react';
import {
  Check,
  Heart,
  LogIn,
  MessageSquare,
  Send,
  Share2,
  Trash2,
} from 'lucide-react';
import { isVerifiedAdmin, User } from '../lib/firebase';
import {
  deleteCommentForTarget,
  EngagementTargetType,
  fetchCommentsForTarget,
  fetchSingleContentStat,
  isItemLikedLocally,
  NormalizedComment,
  postCommentForTarget,
  recordContentShare,
  shareContentItem,
  toggleContentLike,
} from '../lib/engagement';

interface EngagementBarProps {
  targetType: EngagementTargetType;
  targetId: string;
  title: string;
  author?: string;
  summary?: string;
  kindLabel?: string;
  initialLikes?: number;
  firestoreCollection?: 'stories' | 'books' | 'pdfs' | 'quotes';
  user: User | null;
  onRequestSignIn?: () => void;
  onLikesChanged?: (newLikesCount: number) => void;
  /** 'compact' = single card footer bar; 'full' = modal/page bar with openable inline comments */
  variant?: 'compact' | 'full';
  /** Optionally start comments open in full view */
  defaultCommentsOpen?: boolean;
  /** Optional custom handler when clicking comments in compact card view (e.g. open reader modal) */
  onOpenCommentsExternal?: () => void;
}

export const EngagementBar: React.FC<EngagementBarProps> = ({
  targetType,
  targetId,
  title,
  author,
  summary,
  kindLabel,
  initialLikes = 0,
  firestoreCollection,
  user,
  onRequestSignIn,
  onLikesChanged,
  variant = 'full',
  defaultCommentsOpen = false,
  onOpenCommentsExternal,
}) => {
  const [liked, setLiked] = useState<boolean>(() =>
    isItemLikedLocally(targetType, targetId)
  );
  const [likesCount, setLikesCount] = useState<number>(initialLikes);
  const [sharesCount, setSharesCount] = useState<number>(0);
  const [commentsCount, setCommentsCount] = useState<number>(0);
  const [shareFeedback, setShareFeedback] = useState<'idle' | 'done'>('idle');

  const [commentsOpen, setCommentsOpen] = useState<boolean>(
    variant === 'full' ? defaultCommentsOpen : false
  );
  const [comments, setComments] = useState<NormalizedComment[]>([]);
  const [loadingComments, setLoadingComments] = useState(false);
  const [commentText, setCommentText] = useState('');
  const [guestName, setGuestName] = useState('');
  const [posting, setPosting] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');

  useEffect(() => {
    setLiked(isItemLikedLocally(targetType, targetId));
    setLikesCount(initialLikes);
  }, [targetType, targetId, initialLikes]);

  useEffect(() => {
    let active = true;
    if (variant === 'full') {
      fetchSingleContentStat(targetType, targetId, initialLikes).then((st) => {
        if (!active) return;
        setLikesCount(Math.max(initialLikes, st.likesCount));
        setSharesCount(st.sharesCount);
        setCommentsCount(st.commentsCount);
      });
    }
    return () => {
      active = false;
    };
  }, [targetType, targetId, initialLikes, variant]);

  useEffect(() => {
    let active = true;
    if (!commentsOpen) return;
    setLoadingComments(true);
    fetchCommentsForTarget(targetType, targetId)
      .then((list) => {
        if (!active) return;
        setComments(list);
        setCommentsCount((prev) => Math.max(prev, list.length));
      })
      .finally(() => {
        if (active) setLoadingComments(false);
      });
    return () => {
      active = false;
    };
  }, [commentsOpen, targetType, targetId]);

  const handleLike = async (e: React.MouseEvent) => {
    e.stopPropagation();
    const res = await toggleContentLike({
      targetType,
      targetId,
      user,
      currentLikes: likesCount,
      firestoreCollection,
    });
    setLiked(res.liked);
    setLikesCount(res.likesCount);
    onLikesChanged?.(res.likesCount);
  };

  const handleShare = async (e: React.MouseEvent) => {
    e.stopPropagation();
    const result = await shareContentItem({ title, author, summary, kindLabel });
    if (result !== 'failed') {
      setShareFeedback('done');
      window.setTimeout(() => setShareFeedback('idle'), 2200);
      const updatedShares = await recordContentShare({
        targetType,
        targetId,
        user,
        currentShares: sharesCount,
      });
      setSharesCount(updatedShares);
    }
  };

  const handleToggleComments = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (variant === 'compact' && onOpenCommentsExternal) {
      onOpenCommentsExternal();
      return;
    }
    setCommentsOpen((prev) => !prev);
  };

  const handleSubmitComment = async (e: React.FormEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const clean = commentText.trim();
    if (!clean) return;
    setPosting(true);
    setStatusMsg('');
    try {
      const { comment, syncedToCloud } = await postCommentForTarget({
        targetType,
        targetId,
        text: clean,
        user,
        fallbackAuthorName: guestName,
      });
      setComments((prev) => [comment, ...prev]);
      setCommentsCount((c) => Math.max(c + 1, comments.length + 1));
      setCommentText('');
      setStatusMsg(
        syncedToCloud
          ? 'আপনার মন্তব্য প্রকাশিত হয়েছে!'
          : 'মন্তব্য সংরক্ষিত হয়েছে — ক্লাউড সিঙ্কের জন্য Google লগইন করুন।'
      );
    } catch {
      setStatusMsg('মন্তব্য যোগ করা যায়নি, অনুগ্রহ করে আবার চেষ্টা করুন।');
    } finally {
      setPosting(false);
    }
  };

  const handleDelete = async (c: NormalizedComment) => {
    const ok = await deleteCommentForTarget({ comment: c, user });
    if (ok) {
      setComments((prev) => prev.filter((item) => item.id !== c.id));
      setCommentsCount((n) => Math.max(0, n - 1));
    }
  };

  if (variant === 'compact') {
    return (
      <div
        className="space-y-2"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-1.5 text-xs">
          <button
            type="button"
            onClick={handleLike}
            aria-label={`${title} পছন্দ করুন`}
            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border transition cursor-pointer tabular-nums ${
              liked
                ? 'border-rose-500/40 bg-rose-500/10 text-rose-600 dark:text-rose-400 font-bold'
                : 'border-[var(--dp-border)] hover:border-[var(--dp-accent)] text-[var(--dp-muted)] hover:text-[var(--dp-heading)]'
            }`}
          >
            <Heart className={`w-3.5 h-3.5 ${liked ? 'fill-current' : ''}`} />
            <span>{likesCount > 0 ? likesCount : 'লাইক'}</span>
          </button>

          <button
            type="button"
            onClick={handleToggleComments}
            aria-label={`${title} মন্তব্য`}
            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border transition cursor-pointer tabular-nums ${
              commentsOpen
                ? 'border-[var(--dp-accent)] bg-[var(--dp-surface-alt)] text-[var(--dp-heading)] font-bold'
                : 'border-[var(--dp-border)] hover:border-[var(--dp-accent)] text-[var(--dp-muted)] hover:text-[var(--dp-heading)]'
            }`}
          >
            <MessageSquare className="w-3.5 h-3.5" />
            <span>{commentsCount > 0 ? commentsCount : 'মন্তব্য'}</span>
          </button>

          <button
            type="button"
            onClick={handleShare}
            aria-label={`${title} শেয়ার করুন`}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[var(--dp-border)] hover:border-[var(--dp-accent)] text-[var(--dp-muted)] hover:text-[var(--dp-heading)] transition cursor-pointer"
          >
            {shareFeedback === 'done' ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-600" />
                <span className="text-emerald-700 dark:text-emerald-400 font-semibold">কপি</span>
              </>
            ) : (
              <>
                <Share2 className="w-3.5 h-3.5" />
                <span>শেয়ার</span>
              </>
            )}
          </button>
        </div>

        {commentsOpen && (
          <div className="p-3 rounded-xl border border-[var(--dp-border)] bg-[var(--dp-surface)] space-y-2.5">
            <form onSubmit={handleSubmitComment} className="space-y-2">
              {!user && (
                <input
                  type="text"
                  value={guestName}
                  onChange={(e) => setGuestName(e.target.value)}
                  placeholder="আপনার নাম (ঐচ্ছিক)"
                  className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--dp-border)] bg-[var(--dp-bg)] text-xs"
                />
              )}
              <div className="flex gap-1.5">
                <input
                  type="text"
                  value={commentText}
                  onChange={(e) => setCommentText(e.target.value)}
                  placeholder="মন্তব্য লিখুন..."
                  className="flex-1 px-2.5 py-1.5 rounded-lg border border-[var(--dp-border)] bg-[var(--dp-bg)] text-xs"
                />
                <button
                  type="submit"
                  disabled={posting || !commentText.trim()}
                  className="px-3 py-1.5 rounded-lg bg-[var(--dp-navy)] text-[#fbf7ee] text-xs font-bold disabled:opacity-50 cursor-pointer"
                >
                  পাঠান
                </button>
              </div>
            </form>
            {loadingComments ? (
              <div className="text-[11px] text-[var(--dp-muted)]">মন্তব্য লোড হচ্ছে...</div>
            ) : comments.length === 0 ? (
              <div className="text-[11px] text-[var(--dp-muted)]">প্রথম মন্তব্যটি আপনার হোক!</div>
            ) : (
              <div className="space-y-1.5 max-h-40 overflow-y-auto">
                {comments.slice(0, 5).map((c) => (
                  <div key={c.id} className="p-2 rounded-lg bg-[var(--dp-bg)] text-[11px]">
                    <span className="font-bold text-[var(--dp-heading)]">{c.authorName}: </span>
                    <span className="text-[var(--dp-ink)]">{c.text}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-4 pt-3 border-t border-current/15">
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleLike}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border text-xs font-bold transition cursor-pointer tabular-nums ${
              liked
                ? 'border-rose-500 bg-rose-500/15 text-rose-600 dark:text-rose-400'
                : 'border-current/20 hover:border-[var(--dp-accent)]'
            }`}
          >
            <Heart className={`w-4 h-4 ${liked ? 'fill-current' : 'text-rose-500'}`} />
            <span>{liked ? 'পছন্দ করেছেন' : 'পছন্দ'} ({likesCount})</span>
          </button>

          <button
            type="button"
            onClick={handleToggleComments}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border text-xs font-bold transition cursor-pointer tabular-nums ${
              commentsOpen
                ? 'border-[var(--dp-accent)] bg-[var(--dp-accent)]/15'
                : 'border-current/20 hover:border-[var(--dp-accent)]'
            }`}
          >
            <MessageSquare className="w-4 h-4 text-[var(--dp-accent)]" />
            <span>মন্তব্য ({Math.max(commentsCount, comments.length)})</span>
          </button>

          <button
            type="button"
            onClick={handleShare}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-current/20 hover:border-[var(--dp-accent)] text-xs font-bold transition cursor-pointer tabular-nums"
          >
            {shareFeedback === 'done' ? (
              <>
                <Check className="w-4 h-4 text-emerald-500" />
                <span>শেয়ার / কপি হয়েছে</span>
              </>
            ) : (
              <>
                <Share2 className="w-4 h-4 text-[var(--dp-accent)]" />
                <span>শেয়ার করুন{sharesCount > 0 ? ` (${sharesCount})` : ''}</span>
              </>
            )}
          </button>
        </div>
      </div>

      {commentsOpen && (
        <div className="space-y-3 pt-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-sm font-bold flex items-center gap-1.5">
              <MessageSquare className="w-4 h-4 text-[var(--dp-accent)]" />
              <span>পাঠকের মন্তব্য ({comments.length})</span>
            </div>
            {!user && onRequestSignIn && (
              <button
                type="button"
                onClick={onRequestSignIn}
                className="inline-flex items-center gap-1 text-xs font-bold text-[var(--dp-accent-dark)] dark:text-[var(--dp-accent)] hover:underline cursor-pointer"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>Google লগইন করে প্রোফাইলসহ লিখুন</span>
              </button>
            )}
          </div>

          <form onSubmit={handleSubmitComment} className="space-y-2">
            {!user && (
              <input
                type="text"
                value={guestName}
                onChange={(e) => setGuestName(e.target.value)}
                placeholder="আপনার নাম (ঐচ্ছিক)"
                className="w-full sm:w-64 px-3 py-2 rounded-xl border border-current/20 bg-transparent text-xs"
              />
            )}
            <div className="flex gap-2">
              <input
                type="text"
                value={commentText}
                onChange={(e) => setCommentText(e.target.value)}
                placeholder="আপনার অনুভূতি, মতামত বা রিভিউ লিখুন..."
                className="flex-1 px-3.5 py-2.5 rounded-xl border border-current/20 bg-transparent text-sm"
              />
              <button
                type="submit"
                disabled={posting || !commentText.trim()}
                className="px-4 py-2.5 rounded-xl bg-[var(--dp-accent)] text-white text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-50 cursor-pointer shrink-0"
              >
                <Send className="w-3.5 h-3.5" />
                <span>{posting ? 'পাঠানো হচ্ছে...' : 'মন্তব্য পাঠান'}</span>
              </button>
            </div>
          </form>

          {statusMsg && (
            <p className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
              {statusMsg}
            </p>
          )}

          {loadingComments ? (
            <p className="text-xs opacity-65">মন্তব্য লোড হচ্ছে...</p>
          ) : comments.length === 0 ? (
            <p className="text-xs opacity-70">এখনো কোনো মন্তব্য নেই — প্রথম মন্তব্যটি আপনি করুন!</p>
          ) : (
            <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
              {comments.map((c) => {
                const canDelete =
                  c.id.startsWith('local_') ||
                  (user && (isVerifiedAdmin(user) || user.uid === c.authorUid));
                return (
                  <div
                    key={c.id}
                    className="p-3 rounded-xl border border-current/15 text-xs flex items-start justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="font-bold flex items-center gap-2">
                        <span>{c.authorName}</span>
                        <span className="text-[10px] opacity-60 font-normal">
                          {new Date(c.createdAtMs).toLocaleDateString('bn-BD')}
                        </span>
                      </div>
                      <p className="mt-1 opacity-90 whitespace-pre-line leading-relaxed">
                        {c.text}
                      </p>
                    </div>
                    {canDelete && (
                      <button
                        type="button"
                        aria-label="মন্তব্য মুছুন"
                        onClick={() => handleDelete(c)}
                        className="p-1 opacity-60 hover:opacity-100 text-red-500 cursor-pointer shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
