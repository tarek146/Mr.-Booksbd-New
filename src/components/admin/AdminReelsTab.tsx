import React, { useEffect, useRef, useState } from 'react';
import {
  Film,
  Plus,
  Play,
  Edit2,
  Trash2,
  X,
  Upload,
  Eye,
  ShoppingCart,
  Search,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  ExternalLink,
  Loader2,
} from 'lucide-react';
import { ref as storageRef, uploadBytesResumable, getDownloadURL } from 'firebase/storage';
import { storage } from '../../firebase';
import { Product, Reel } from '../../types';
import { compressImageFile } from '../../utils/imageCompressor';
import { resolveLowestVariantPricing } from '../../utils/productPriceHelpers';
import {
  FIRESTORE_SAFE_REEL_MAX_BYTES,
  appendVideoFrameFragment,
  captureVideoFrame,
  compressVideoFileForFirestore,
  detectReelPlatform,
  estimateFirestoreJsonBytes,
  extractFacebookVideoId,
  extractYouTubeVideoId,
  formatReelSourceSubtitle,
  getReelPlatformLabel,
  getYouTubeThumbnailUrl,
  isAllowedReelResolverHost,
  isDirectVideoUrl,
  isFacebookShareLink,
  isSafeExternalHttpUrl,
  readFileAsDataUrl,
  searchProductsForReel,
} from '../../utils/videoReelHelpers';
import { ReelPlayerModal } from '../ReelPlayerModal';

interface AdminReelsTabProps {
  reels: Reel[];
  products: Product[];
  addReel: (reel: Omit<Reel, 'id' | 'createdAt'>) => Promise<void>;
  updateReel: (id: string, data: Partial<Reel>) => Promise<void>;
  deleteReel: (id: string) => Promise<void>;
  onToast: (toast: { show: boolean; type: 'success' | 'error'; message: string }) => void;
}

export function AdminReelsTab({
  reels,
  products,
  addReel,
  updateReel,
  deleteReel,
  onToast,
}: AdminReelsTabProps) {
  const [showAddReelModal, setShowAddReelModal] = useState(false);
  const [editingReelId, setEditingReelId] = useState<string | null>(null);
  const [previewReel, setPreviewReel] = useState<Reel | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [failedThumbs, setFailedThumbs] = useState<Record<string, boolean>>({});
  const [modalThumbFailed, setModalThumbFailed] = useState(false);

  // Form states
  const [reelTitle, setReelTitle] = useState('');
  const [reelVideoUrl, setReelVideoUrl] = useState('');
  const [reelCanonicalUrl, setReelCanonicalUrl] = useState('');
  const [reelSourcePlatform, setReelSourcePlatform] = useState('');
  const [reelThumbnailUrl, setReelThumbnailUrl] = useState('');
  const [reelProductId, setReelProductId] = useState('');
  const [reelProductSearchQuery, setReelProductSearchQuery] = useState('');
  const [isExtractingThumbnail, setIsExtractingThumbnail] = useState(false);
  const [isResolvingLink, setIsResolvingLink] = useState(false);
  const [linkStatus, setLinkStatus] = useState<{
    kind: 'idle' | 'resolved' | 'warning';
    message: string;
  }>({ kind: 'idle', message: '' });
  const [thumbnailSourceNote, setThumbnailSourceNote] = useState('');
  const [isSubmittingReel, setIsSubmittingReel] = useState(false);
  const [isUploadingReelVideo, setIsUploadingReelVideo] = useState(false);
  const [reelUploadProgressText, setReelUploadProgressText] = useState('');
  const [reelUploadError, setReelUploadError] = useState('');

  const resolveSeqRef = useRef(0);
  const activeCount = reels.filter(r => r.isActive !== false).length;

  useEffect(() => {
    if (!showAddReelModal) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isSubmittingReel) {
        setShowAddReelModal(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [showAddReelModal, isSubmittingReel]);

  const resetForm = () => {
    resolveSeqRef.current += 1;
    setEditingReelId(null);
    setReelTitle('');
    setReelVideoUrl('');
    setReelCanonicalUrl('');
    setReelSourcePlatform('');
    setReelThumbnailUrl('');
    setReelProductId('');
    setReelProductSearchQuery('');
    setThumbnailSourceNote('');
    setReelUploadProgressText('');
    setReelUploadError('');
    setIsResolvingLink(false);
    setIsExtractingThumbnail(false);
    setLinkStatus({ kind: 'idle', message: '' });
    setModalThumbFailed(false);
  };

  const openAddModal = () => {
    resetForm();
    setShowAddReelModal(true);
  };

  const openEditModal = (reel: Reel) => {
    resetForm();
    setEditingReelId(reel.id);
    setReelTitle(reel.title || '');
    setReelVideoUrl(reel.videoUrl || '');
    setReelCanonicalUrl(reel.canonicalVideoUrl || '');
    setReelSourcePlatform(reel.sourcePlatform || detectReelPlatform(reel.videoUrl || ''));
    setReelThumbnailUrl(reel.thumbnailUrl || '');
    setReelProductId(reel.productId || '');
    if (
      reel.videoUrl &&
      !reel.canonicalVideoUrl &&
      isFacebookShareLink(reel.videoUrl) &&
      !extractFacebookVideoId(reel.videoUrl)
    ) {
      setLinkStatus({
        kind: 'warning',
        message: 'এই Facebook শেয়ার লিংকটি এখনো যাচাই করা হয়নি। "Fetch Info" বাটনে ক্লিক করে সরাসরি লিংক ও কভার সংগ্রহ করুন।',
      });
    }
    setShowAddReelModal(true);
  };

  const resolveVideoLinkMetadata = async (rawUrl: string, allowOverwriteTitle = true) => {
    const clean = rawUrl.trim();
    if (!clean || clean.startsWith('data:video/')) return;

    const seq = ++resolveSeqRef.current;

    const ytId = extractYouTubeVideoId(clean);
    if (ytId) {
      const ytThumb = getYouTubeThumbnailUrl(ytId);
      setReelCanonicalUrl(`https://www.youtube.com/shorts/${ytId}`);
      setReelSourcePlatform('youtube');
      setReelThumbnailUrl(prev => prev.trim() || ytThumb);
      setModalThumbFailed(false);
      setThumbnailSourceNote('YouTube ভিডিও থেকে স্বয়ংক্রিয়ভাবে থাম্বনেইল নেওয়া হয়েছে');
      setLinkStatus({
        kind: 'resolved',
        message: 'YouTube ভিডিও লিংক সফলভাবে যুক্ত হয়েছে।',
      });
      return;
    }

    if (isDirectVideoUrl(clean)) {
      setReelCanonicalUrl(clean);
      setReelSourcePlatform('direct');
      setLinkStatus({
        kind: 'resolved',
        message: 'সরাসরি ভিডিও লিংক প্রস্তুত আছে।',
      });
      try {
        setIsExtractingThumbnail(true);
        const frame = await captureVideoFrame(clean, 0.5);
        if (resolveSeqRef.current === seq) {
          setReelThumbnailUrl(frame);
          setModalThumbFailed(false);
          setThumbnailSourceNote('ভিডিও থেকে স্বয়ংক্রিয়ভাবে থাম্বনেইল ফ্রেম তৈরি হয়েছে');
        }
      } catch {
        if (resolveSeqRef.current === seq) {
          setThumbnailSourceNote('ভিডিও থেকে সরাসরি ফ্রেম প্লে হবে');
        }
      } finally {
        if (resolveSeqRef.current === seq) {
          setIsExtractingThumbnail(false);
        }
      }
      return;
    }

    if (!isAllowedReelResolverHost(clean)) {
      const detected = detectReelPlatform(clean);
      setReelSourcePlatform(detected);
      setLinkStatus({ kind: 'idle', message: '' });
      return;
    }

    setIsResolvingLink(true);
    setLinkStatus({ kind: 'idle', message: '' });

    try {
      const resp = await fetch(`/api/resolve-reel?url=${encodeURIComponent(clean)}`);
      if (!resp.ok) {
        if (resolveSeqRef.current !== seq) return;
        if (isFacebookShareLink(clean)) {
          setLinkStatus({
            kind: 'warning',
            message:
              'Facebook শেয়ার লিংকটি স্বয়ংক্রিয়ভাবে রিজলভ করা যায়নি। ভিডিওটি Public কিনা দেখুন অথবা সরাসরি facebook.com/reel/... লিংক ব্যবহার করুন।',
          });
        }
        return;
      }

      const data = await resp.json();
      if (resolveSeqRef.current !== seq) return;

      const platform = String(data?.platform || detectReelPlatform(clean));
      setReelSourcePlatform(platform);

      if (data?.canonicalUrl) {
        setReelCanonicalUrl(String(data.canonicalUrl));
      }

      if (data?.thumbnailUrl && isSafeExternalHttpUrl(String(data.thumbnailUrl))) {
        setReelThumbnailUrl(String(data.thumbnailUrl));
        setModalThumbFailed(false);
        setThumbnailSourceNote(`${getReelPlatformLabel(platform)} থেকে কভার ছবি স্বয়ংক্রিয়ভাবে সংগ্রহ করা হয়েছে`);
      }

      if (allowOverwriteTitle && data?.title && !reelTitle.trim()) {
        setReelTitle(String(data.title));
      }

      if (data?.resolved) {
        setLinkStatus({
          kind: 'resolved',
          message:
            platform === 'facebook'
              ? 'Facebook ভিডিও লিংক সফলভাবে যাচাই ও প্রস্তুত করা হয়েছে।'
              : `${getReelPlatformLabel(platform)} লিংক সফলভাবে প্রস্তুত হয়েছে।`,
        });
      } else {
        setLinkStatus({
          kind: 'warning',
          message:
            String(data?.warning || '') ||
            'এই শেয়ার লিংকটি সরাসরি এমবেড করা নাও যেতে পারে। ভিডিওটি Public রাখুন অথবা সরাসরি Reel/Video লিংক দিন।',
        });
      }
    } catch {
      if (resolveSeqRef.current === seq) {
        setLinkStatus({
          kind: 'warning',
          message: 'লিংক যাচাই করা যায়নি। ইন্টারনেট সংযোগ দেখুন অথবা সরাসরি Reel/Video লিংক দিন।',
        });
      }
    } finally {
      if (resolveSeqRef.current === seq) {
        setIsResolvingLink(false);
      }
    }
  };

  // Auto-resolve pasted social links (debounced)
  useEffect(() => {
    if (!showAddReelModal) return;
    const clean = reelVideoUrl.trim();
    if (!clean || clean.startsWith('data:video/') || editingReelId) return;
    if (!isAllowedReelResolverHost(clean)) return;
    if (reelCanonicalUrl && reelCanonicalUrl.trim() && !isFacebookShareLink(reelCanonicalUrl)) return;

    const timer = window.setTimeout(() => {
      void resolveVideoLinkMetadata(clean, true);
    }, 600);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reelVideoUrl, showAddReelModal, editingReelId]);

  const previewLinkedProduct = previewReel?.productId
    ? products.find(p => p.id === previewReel.productId) || null
    : null;

  return (
    <div className="bg-white border border-neutral-200 rounded-2xl p-5 sm:p-7 shadow-xs space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-neutral-100">
        <div className="space-y-1 min-w-0">
          <div className="flex items-center gap-2.5 flex-wrap">
            <h2 className="text-lg sm:text-xl font-bold text-[#171717] flex items-center gap-2 tracking-tight">
              <Film size={20} className="text-[#D71920] shrink-0" />
              <span>Book Video Reels Manager</span>
            </h2>
            <span className="text-xs font-medium text-neutral-500 tabular-nums">
              {reels.length} total · {activeCount} active
            </span>
          </div>
          <p className="text-xs text-neutral-500 leading-relaxed max-w-2xl">
            Manage short video reviews, Facebook / Instagram Reels, YouTube Shorts, or uploaded MP4 clips shown on your storefront.
          </p>
        </div>

        <button
          type="button"
          data-testid="add-new-reel-btn"
          onClick={openAddModal}
          className="px-4 py-2.5 bg-[#D71920] hover:bg-[#B9151B] text-white font-semibold rounded-xl text-xs flex items-center justify-center gap-1.5 shadow-xs cursor-pointer shrink-0 transition-colors whitespace-nowrap"
        >
          <Plus size={14} /> Add New Video Reel
        </button>
      </div>

      {/* Reels Grid */}
      <div
        data-testid="admin-reels-manager"
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4"
      >
        {reels.length === 0 ? (
          <div className="col-span-full py-12 px-6 text-center bg-neutral-50/80 border border-dashed border-neutral-300 rounded-2xl space-y-3">
            <div className="w-12 h-12 bg-red-50 text-[#D71920] rounded-xl flex items-center justify-center mx-auto">
              <Film size={22} />
            </div>
            <h3 className="font-semibold text-sm text-neutral-900">
              এখনো কোনো ভিডিও রিল যুক্ত করা হয়নি
            </h3>
            <p className="text-xs text-neutral-500 max-w-md mx-auto leading-relaxed">
              ফোন বা কম্পিউটার থেকে সরাসরি ভিডিও আপলোড করুন অথবা Facebook, Instagram, YouTube Shorts বা MP4 লিংক যোগ করতে &ldquo;Add New Video Reel&rdquo; বাটনে ক্লিক করুন।
            </p>
          </div>
        ) : (
          reels.map(reel => {
            const linkedProduct = reel.productId
              ? products.find(p => p.id === reel.productId)
              : null;
            const linkedPrice = linkedProduct
              ? resolveLowestVariantPricing(linkedProduct).price
              : null;
            const ytId = extractYouTubeVideoId(reel.videoUrl);
            const rawThumb = reel.thumbnailUrl || (ytId ? getYouTubeThumbnailUrl(ytId) : '');
            const hasValidThumb = Boolean(rawThumb && !failedThumbs[reel.id]);
            const isDirect = isDirectVideoUrl(reel.videoUrl);
            const effectiveUrl = reel.canonicalVideoUrl || reel.videoUrl;
            const platformLabel = getReelPlatformLabel(reel.sourcePlatform || effectiveUrl);
            const sourceSubtitle = formatReelSourceSubtitle(reel.videoUrl, reel.canonicalVideoUrl);
            const hasUnresolvedFbShare =
              isFacebookShareLink(effectiveUrl) && !extractFacebookVideoId(effectiveUrl);

            return (
              <div
                key={reel.id}
                data-testid="admin-reel-card"
                className="group rounded-2xl border border-neutral-200 bg-white overflow-hidden flex flex-col justify-between hover:border-neutral-300 hover:shadow-md transition-all duration-200"
              >
                {/* Vertical Preview Stage (4:5) */}
                <button
                  type="button"
                  onClick={() => setPreviewReel(reel)}
                  aria-label={`Preview reel: ${reel.title}`}
                  className="relative w-full aspect-[4/5] bg-[#141418] overflow-hidden cursor-pointer text-left block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#D71920]"
                >
                  {hasValidThumb ? (
                    <img
                      src={rawThumb}
                      alt={reel.title}
                      referrerPolicy="no-referrer"
                      onError={() =>
                        setFailedThumbs(prev => ({ ...prev, [reel.id]: true }))
                      }
                      className="w-full h-full object-cover opacity-92 group-hover:scale-[1.03] group-hover:opacity-100 transition-transform duration-300"
                    />
                  ) : isDirect ? (
                    <video
                      src={appendVideoFrameFragment(reel.videoUrl)}
                      muted
                      preload="metadata"
                      className="w-full h-full object-cover opacity-90"
                    />
                  ) : (
                    <div className="w-full h-full bg-gradient-to-br from-[#26262E] via-[#19191F] to-[#101014]" />
                  )}

                  {/* Measured Contrast Scrim */}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/15 to-black/45 pointer-events-none" />

                  {/* Top Row: Clean Platform & Status Text (no clunky overlapping capsules) */}
                  <div className="absolute top-3 left-3 right-3 flex items-center justify-between gap-2 text-[11px] font-medium text-white pointer-events-none">
                    <span className="truncate tracking-wide text-white/90">
                      {platformLabel}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-md text-[10px] font-semibold backdrop-blur-xs ${
                        reel.isActive !== false
                          ? 'bg-emerald-600/90 text-white'
                          : 'bg-neutral-800/90 text-neutral-200'
                      }`}
                    >
                      {reel.isActive !== false ? 'Active' : 'Hidden'}
                    </span>
                  </div>

                  {/* Centered Play Button — cleanly unobstructed on fallback cards */}
                  <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                    <div className="w-11 h-11 rounded-full bg-white/92 text-[#171717] flex items-center justify-center shadow-lg group-hover:scale-110 group-hover:bg-[#D71920] group-hover:text-white transition-all duration-200">
                      <Play size={17} fill="currentColor" className="ml-0.5" />
                    </div>
                  </div>

                  {/* Bottom Hint on Fallback Cards */}
                  {!hasValidThumb && !isDirect && (
                    <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between gap-2 text-[11px] text-white/75 pointer-events-none">
                      <span className="truncate">No cover image</span>
                      <span className="shrink-0 font-medium text-white/90">Click to test</span>
                    </div>
                  )}
                </button>

                {/* Card Details */}
                <div className="p-3.5 space-y-2.5 flex-1 flex flex-col justify-between">
                  <div className="space-y-1.5">
                    <h3 className="font-semibold text-sm text-[#171717] line-clamp-2 leading-snug">
                      {reel.title}
                    </h3>

                    <div className="flex items-center justify-between gap-2">
                      <p
                        className="text-[11px] text-neutral-500 truncate"
                        title={reel.canonicalVideoUrl || reel.videoUrl}
                      >
                        {sourceSubtitle}
                      </p>
                      {isSafeExternalHttpUrl(effectiveUrl) && (
                        <a
                          href={effectiveUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={e => e.stopPropagation()}
                          title="Open original link"
                          aria-label={`Open ${reel.title} source link`}
                          className="text-neutral-400 hover:text-[#D71920] shrink-0 transition-colors"
                        >
                          <ExternalLink size={12} />
                        </a>
                      )}
                    </div>

                    {hasUnresolvedFbShare && (
                      <div className="flex items-start gap-1.5 text-[11px] text-amber-800 bg-amber-50 border border-amber-200/80 rounded-lg px-2 py-1.5 leading-snug">
                        <AlertTriangle size={12} className="shrink-0 mt-0.5 text-amber-600" />
                        <span>Share লিংক — Edit থেকে Fetch Info দিন বা সরাসরি Reel লিংক ব্যবহার করুন</span>
                      </div>
                    )}

                    {linkedProduct && linkedPrice !== null && (
                      <div className="p-2 rounded-lg bg-neutral-50 border border-neutral-100 flex items-center gap-2 text-[11px]">
                        {linkedProduct.images?.[0] ? (
                          <img
                            src={linkedProduct.images[0]}
                            alt=""
                            referrerPolicy="no-referrer"
                            className="w-7 h-7 rounded object-cover shrink-0 border border-neutral-200"
                          />
                        ) : (
                          <div className="w-7 h-7 rounded bg-neutral-200 flex items-center justify-center text-neutral-500 shrink-0">
                            <ShoppingCart size={12} />
                          </div>
                        )}
                        <div className="min-w-0">
                          <div className="truncate font-medium text-neutral-800">
                            {linkedProduct.title}
                          </div>
                          <div className="text-[10px] font-semibold text-[#D71920] tabular-nums">
                            ৳{linkedPrice}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Actions Row */}
                  <div className="pt-2.5 border-t border-neutral-100 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await updateReel(reel.id, { isActive: reel.isActive === false });
                          } catch (err: any) {
                            onToast({
                              show: true,
                              type: 'error',
                              message: err?.message || 'স্ট্যাটাস আপডেট করা যায়নি',
                            });
                          }
                        }}
                        className="text-xs font-semibold text-[#D71920] hover:text-[#A31318] cursor-pointer whitespace-nowrap"
                      >
                        {reel.isActive !== false ? 'Hide' : 'Activate'}
                      </button>

                      <button
                        type="button"
                        onClick={() => openEditModal(reel)}
                        className="text-xs font-medium text-neutral-600 hover:text-neutral-950 flex items-center gap-1 cursor-pointer whitespace-nowrap"
                      >
                        <Edit2 size={12} /> Edit
                      </button>
                    </div>

                    {confirmDeleteId === reel.id ? (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          data-testid="admin-confirm-remove-reel-btn"
                          onClick={async () => {
                            try {
                              setConfirmDeleteId(null);
                              await deleteReel(reel.id);
                              onToast({
                                show: true,
                                type: 'success',
                                message: 'ভিডিও রিলটি স্থায়ীভাবে ডিলিট করা হয়েছে!',
                              });
                            } catch (err: any) {
                              onToast({
                                show: true,
                                type: 'error',
                                message: err?.message || 'রিল ডিলিট করতে সমস্যা হয়েছে',
                              });
                            }
                          }}
                          className="px-2 py-0.5 rounded bg-red-600 hover:bg-red-700 text-white text-[11px] font-semibold cursor-pointer whitespace-nowrap"
                        >
                          Confirm
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="text-[11px] text-neutral-500 hover:text-neutral-800 cursor-pointer"
                        >
                          No
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        data-testid="admin-remove-reel-btn"
                        onClick={() => setConfirmDeleteId(reel.id)}
                        className="text-xs text-neutral-500 hover:text-red-600 font-medium flex items-center gap-1 cursor-pointer whitespace-nowrap"
                      >
                        <Trash2 size={12} /> Remove
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Add / Edit Reel Modal */}
      {showAddReelModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={editingReelId ? 'Edit Video Reel' : 'Add New Video Reel'}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs animate-in fade-in duration-150"
          onClick={() => {
            if (!isSubmittingReel) setShowAddReelModal(false);
          }}
        >
          <div
            className="bg-white rounded-2xl max-w-lg w-full p-5 sm:p-6 shadow-2xl border border-neutral-200 space-y-4 max-h-[90vh] overflow-y-auto"
            onClick={e => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-neutral-200">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-red-50 text-[#D71920] flex items-center justify-center">
                  <Film size={16} />
                </div>
                <h3 className="font-bold text-neutral-900 text-base">
                  {editingReelId ? 'Edit Video Reel' : 'Add New Video Reel'}
                </h3>
              </div>
              <button
                type="button"
                aria-label="Close modal"
                onClick={() => setShowAddReelModal(false)}
                className="p-1.5 rounded-lg hover:bg-neutral-100 text-neutral-400 hover:text-neutral-700 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <form
              onSubmit={async e => {
                e.preventDefault();
                if (isSubmittingReel || isUploadingReelVideo) return;
                setReelUploadError('');

                if (!reelTitle.trim() || !reelVideoUrl.trim()) {
                  setReelUploadError(
                    'দয়া করে রিলের টাইটেল দিন এবং ভিডিও আপলোড করুন অথবা ভিডিও লিংক দিন।'
                  );
                  return;
                }

                setIsSubmittingReel(true);
                try {
                  let finalThumb = reelThumbnailUrl.trim();
                  let finalCanonical = reelCanonicalUrl.trim();
                  const detectedPlatform =
                    reelSourcePlatform || detectReelPlatform(reelVideoUrl);

                  // Resolve Facebook share links once on submit if not yet resolved
                  if (
                    !finalCanonical &&
                    isFacebookShareLink(reelVideoUrl) &&
                    isAllowedReelResolverHost(reelVideoUrl)
                  ) {
                    try {
                      const resp = await fetch(
                        `/api/resolve-reel?url=${encodeURIComponent(reelVideoUrl.trim())}`
                      );
                      if (resp.ok) {
                        const data = await resp.json();
                        if (data?.canonicalUrl && data?.resolved) {
                          finalCanonical = String(data.canonicalUrl);
                        }
                        if (!finalThumb && data?.thumbnailUrl && isSafeExternalHttpUrl(String(data.thumbnailUrl))) {
                          finalThumb = String(data.thumbnailUrl);
                        }
                      }
                    } catch {
                      // Save original URL even if live lookup fails
                    }
                  }

                  if (!finalThumb) {
                    const ytId = extractYouTubeVideoId(reelVideoUrl);
                    if (ytId) {
                      finalThumb = getYouTubeThumbnailUrl(ytId);
                    } else if (isDirectVideoUrl(reelVideoUrl)) {
                      try {
                        finalThumb = await captureVideoFrame(reelVideoUrl, 0.5);
                      } catch {
                        finalThumb = '';
                      }
                    }
                  }

                  const payload = {
                    title: reelTitle.trim(),
                    videoUrl: reelVideoUrl.trim(),
                    canonicalVideoUrl: finalCanonical || undefined,
                    sourcePlatform: detectedPlatform || undefined,
                    resolvedAt: finalCanonical ? Date.now() : undefined,
                    thumbnailUrl: finalThumb,
                    productId: reelProductId || undefined,
                  };

                  if (editingReelId) {
                    await updateReel(editingReelId, payload);
                  } else {
                    await addReel({
                      ...payload,
                      viewsCount: Math.floor(1200 + Math.random() * 2500),
                      likesCount: Math.floor(300 + Math.random() * 800),
                      isActive: true,
                    });
                  }

                  resetForm();
                  setShowAddReelModal(false);
                  onToast({
                    show: true,
                    type: 'success',
                    message: editingReelId
                      ? 'ভিডিও রিল সফলভাবে আপডেট করা হয়েছে!'
                      : 'ভিডিও রিল সফলভাবে পাবলিশ করা হয়েছে!',
                  });
                } catch (err: any) {
                  const msg = err?.message || 'ভিডিও রিল সেভ করা যায়নি';
                  setReelUploadError(msg);
                  onToast({ show: true, type: 'error', message: msg });
                } finally {
                  setIsSubmittingReel(false);
                }
              }}
              className="space-y-4 text-xs"
            >
              {/* Reel Title */}
              <div>
                <label className="block font-semibold text-neutral-700 mb-1">
                  রিলসের শিরোনাম / ক্যাপশন <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  data-testid="reel-title-input"
                  placeholder="যেমন: প্যারাডক্সিক্যাল সাজিদ ২ বুক রিভিউ"
                  value={reelTitle}
                  onChange={e => setReelTitle(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-300 bg-white font-medium text-neutral-900 focus:outline-none focus:border-[#D71920] focus:ring-1 focus:ring-[#D71920]"
                />
              </div>

              {/* Direct Video File Upload Zone */}
              <div className="p-3.5 bg-neutral-50 border border-dashed border-neutral-300 rounded-xl space-y-2">
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="font-semibold text-neutral-900 text-xs flex items-center gap-1.5">
                      <Upload size={13} className="text-[#D71920]" />
                      <span>সরাসরি ভিডিও ফাইল আপলোড</span>
                    </div>
                    <p className="text-[11px] text-neutral-500 mt-0.5">
                      MP4, WebM বা MOV ফাইল আপলোড করুন অথবা নিচে লিংক পেস্ট করুন।
                    </p>
                  </div>
                  <label
                    className={`px-3 py-2 rounded-lg font-semibold text-[11px] shrink-0 transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
                      isUploadingReelVideo
                        ? 'bg-neutral-200 text-neutral-500 cursor-wait'
                        : 'bg-[#D71920] hover:bg-[#B9151B] text-white'
                    }`}
                  >
                    <Upload size={12} />
                    <span>{isUploadingReelVideo ? 'Uploading...' : 'ভিডিও বাছুন'}</span>
                    <input
                      type="file"
                      data-testid="reel-video-file-input"
                      accept="video/mp4,video/webm,video/quicktime,video/*"
                      disabled={isUploadingReelVideo}
                      className="hidden"
                      onChange={async e => {
                        const file = e.target.files?.[0];
                        e.target.value = '';
                        if (!file) return;

                        setReelUploadError('');
                        setLinkStatus({ kind: 'idle', message: '' });
                        setIsUploadingReelVideo(true);
                        setReelUploadProgressText('ভিডিও প্রসেস ও আপলোড হচ্ছে...');

                        try {
                          if (!reelThumbnailUrl.trim()) {
                            try {
                              const frame = await captureVideoFrame(file, 0.4);
                              setReelThumbnailUrl(frame);
                              setModalThumbFailed(false);
                              setThumbnailSourceNote('আপলোড করা ভিডিও থেকে থাম্বনেইল নেওয়া হয়েছে');
                            } catch {
                              // Non-fatal
                            }
                          }

                          let uploadedUrl: string | null = null;
                          try {
                            const safeName = (file.name || 'reel.mp4').replace(/[^a-zA-Z0-9._-]/g, '_');
                            const sRef = storageRef(storage, `reels/${Date.now()}-${safeName}`);
                            uploadedUrl = await new Promise<string>((resolve, reject) => {
                              const task = uploadBytesResumable(sRef, file, {
                                contentType: file.type || 'video/mp4',
                              });
                              const stallTimer = setTimeout(() => {
                                try { task.cancel(); } catch {}
                                reject(new Error('Storage upload timed out'));
                              }, 12000);
                              task.on(
                                'state_changed',
                                snap => {
                                  if (snap.totalBytes > 0) {
                                    const pct = Math.round((snap.bytesTransferred / snap.totalBytes) * 100);
                                    setReelUploadProgressText(`স্টোরেজে আপলোড হচ্ছে (${pct}%)...`);
                                  }
                                },
                                err => {
                                  clearTimeout(stallTimer);
                                  reject(err);
                                },
                                async () => {
                                  clearTimeout(stallTimer);
                                  try {
                                    const url = await getDownloadURL(task.snapshot.ref);
                                    resolve(url);
                                  } catch (urlErr) {
                                    reject(urlErr);
                                  }
                                }
                              );
                            });
                          } catch (storageErr) {
                            console.warn('Storage reel upload fallback activated:', storageErr);
                            uploadedUrl = null;
                          }

                          if (!uploadedUrl) {
                            if (file.size <= 620 * 1024) {
                              setReelUploadProgressText('ভিডিও ডাটাবেজের জন্য প্রস্তুত হচ্ছে...');
                              uploadedUrl = await readFileAsDataUrl(file);
                            } else {
                              setReelUploadProgressText('ভিডিও অপ্টিমাইজ করা হচ্ছে (অল্প সময় লাগবে)...');
                              uploadedUrl = await compressVideoFileForFirestore(file, pct => {
                                setReelUploadProgressText(`ভিডিও কম্প্রেস হচ্ছে (${pct}%)...`);
                              });
                            }

                            if (
                              estimateFirestoreJsonBytes({
                                videoUrl: uploadedUrl,
                                thumbnailUrl: reelThumbnailUrl,
                              }) >
                              FIRESTORE_SAFE_REEL_MAX_BYTES - 50_000
                            ) {
                              throw new Error(
                                'এই ভিডিও ফাইলটি অনেক বড় হওয়ায় সরাসরি ডাটাবেজে সেভ করা যায়নি। দয়া করে ছোট ভিডিও (১৫-২০ সেকেন্ডের কম বা <600KB) আপলোড করুন অথবা YouTube / Facebook / Google Drive লিংক দিন।'
                              );
                            }
                          }

                          setReelVideoUrl(uploadedUrl);
                          setReelCanonicalUrl('');
                          setReelSourcePlatform('direct');
                          setReelUploadProgressText(
                            'ভিডিও সফলভাবে যুক্ত হয়েছে! এখন নিচের Publish Reel বাটনে ক্লিক করুন।'
                          );
                        } catch (err: any) {
                          setReelUploadProgressText('');
                          setReelUploadError(err?.message || 'ভিডিও আপলোড করা যায়নি');
                        } finally {
                          setIsUploadingReelVideo(false);
                        }
                      }}
                    />
                  </label>
                </div>

                {reelUploadProgressText && !reelUploadError && (
                  <div className="text-[11px] font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1.5 rounded-lg">
                    {reelUploadProgressText}
                  </div>
                )}
                {reelUploadError && (
                  <div
                    data-testid="reel-upload-error"
                    className="text-[11px] font-medium text-red-700 bg-red-50 border border-red-200 px-2.5 py-1.5 rounded-lg"
                  >
                    {reelUploadError}
                  </div>
                )}
              </div>

              {/* Video Link / URL with Auto-Resolve */}
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <label className="font-semibold text-neutral-700">
                    ভিডিও লিংক (YouTube / Facebook / Instagram / Drive / MP4){' '}
                    <span className="text-red-500">*</span>
                  </label>
                  {isAllowedReelResolverHost(reelVideoUrl) &&
                    !reelVideoUrl.startsWith('data:video/') && (
                      <button
                        type="button"
                        data-testid="reel-fetch-info-btn"
                        disabled={isResolvingLink}
                        onClick={() => void resolveVideoLinkMetadata(reelVideoUrl, true)}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#D71920] hover:text-[#A31318] disabled:opacity-50 cursor-pointer shrink-0"
                      >
                        {isResolvingLink ? (
                          <Loader2 size={11} className="animate-spin" />
                        ) : (
                          <RefreshCw size={11} />
                        )}
                        <span>{isResolvingLink ? 'Checking...' : 'Fetch Info'}</span>
                      </button>
                    )}
                </div>

                <input
                  type="text"
                  required
                  data-testid="reel-video-url-input"
                  placeholder="https://www.facebook.com/reel/... বা YouTube Shorts / MP4 লিংক"
                  value={
                    reelVideoUrl.startsWith('data:video/')
                      ? 'Uploaded Video Clip (Ready)'
                      : reelVideoUrl
                  }
                  onChange={e => {
                    const val = e.target.value;
                    setReelVideoUrl(val);
                    setReelCanonicalUrl('');
                    setReelUploadError('');
                    setLinkStatus({ kind: 'idle', message: '' });
                  }}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-300 bg-white font-mono text-[11px] text-neutral-900 focus:outline-none focus:border-[#D71920] focus:ring-1 focus:ring-[#D71920]"
                />

                {reelVideoUrl.startsWith('data:video/') && (
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-medium text-emerald-700">
                      ভিডিও ফাইল আপলোডের জন্য প্রস্তুত।
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setReelVideoUrl('');
                        setReelUploadProgressText('');
                      }}
                      className="text-[11px] text-red-600 hover:underline font-medium cursor-pointer"
                    >
                      ভিডিও সরান
                    </button>
                  </div>
                )}

                {isResolvingLink && (
                  <div className="flex items-center gap-2 text-[11px] text-neutral-600 bg-neutral-50 border border-neutral-200 px-3 py-2 rounded-lg">
                    <Loader2 size={13} className="animate-spin text-[#D71920] shrink-0" />
                    <span>লিংক যাচাই ও কভার থাম্বনেইল সংগ্রহ হচ্ছে...</span>
                  </div>
                )}

                {!isResolvingLink && linkStatus.kind === 'resolved' && (
                  <div className="flex items-start gap-2 text-[11px] text-emerald-800 bg-emerald-50 border border-emerald-200 px-3 py-2 rounded-lg">
                    <CheckCircle2 size={13} className="text-emerald-600 shrink-0 mt-0.5" />
                    <span>{linkStatus.message}</span>
                  </div>
                )}

                {!isResolvingLink && linkStatus.kind === 'warning' && (
                  <div
                    data-testid="reel-link-warning"
                    className="flex items-start gap-2 text-[11px] text-amber-800 bg-amber-50 border border-amber-200 px-3 py-2 rounded-lg leading-relaxed"
                  >
                    <AlertTriangle size={13} className="text-amber-600 shrink-0 mt-0.5" />
                    <span>{linkStatus.message}</span>
                  </div>
                )}

                {isExtractingThumbnail && (
                  <p className="text-[11px] text-neutral-500">থাম্বনেইল ফ্রেম তৈরি হচ্ছে...</p>
                )}
              </div>

              {/* Thumbnail Section & Custom Upload */}
              <div className="p-3.5 bg-neutral-50 border border-neutral-200 rounded-xl space-y-2.5">
                <div className="flex items-center justify-between">
                  <label className="font-semibold text-neutral-800 text-xs flex items-center gap-1.5">
                    <Eye size={13} className="text-[#D71920]" />
                    <span>কভার থাম্বনেইল</span>
                  </label>
                  {reelThumbnailUrl && (
                    <button
                      type="button"
                      onClick={() => {
                        setReelThumbnailUrl('');
                        setThumbnailSourceNote('');
                        setModalThumbFailed(false);
                      }}
                      className="text-[11px] text-red-600 hover:underline cursor-pointer"
                    >
                      মুছুন
                    </button>
                  )}
                </div>

                {reelThumbnailUrl && !modalThumbFailed ? (
                  <div className="flex items-center gap-3 bg-white p-2.5 rounded-lg border border-neutral-200">
                    <img
                      src={reelThumbnailUrl}
                      alt="Cover Thumbnail"
                      referrerPolicy="no-referrer"
                      onError={() => setModalThumbFailed(true)}
                      className="w-12 h-16 rounded-md object-cover border border-neutral-200 shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-semibold text-emerald-700">কভার ছবি প্রস্তুত</p>
                      <p className="text-[11px] text-neutral-500 mt-0.5 line-clamp-2">
                        {thumbnailSourceNote || 'ভিডিওর কভার হিসেবে প্রদর্শিত হবে'}
                      </p>
                    </div>
                  </div>
                ) : (
                  <p className="text-[11px] text-neutral-500 leading-relaxed">
                    YouTube, MP4 বা পাবলিক Facebook লিংক থেকে কভার স্বয়ংক্রিয়ভাবে আসে। চাইলে নিচে কাস্টম কভার ছবি আপলোড করতে পারেন।
                  </p>
                )}

                <div className="pt-2 border-t border-neutral-200/80 flex items-center justify-between gap-2">
                  <span className="text-[11px] text-neutral-600">কাস্টম কভার আপলোড করুন:</span>
                  <label className="px-3 py-1.5 bg-white border border-neutral-300 hover:border-[#D71920] rounded-lg text-[11px] font-semibold text-neutral-700 hover:text-[#D71920] cursor-pointer transition-colors shrink-0">
                    <span>ছবি বাছুন</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={async e => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        try {
                          const compressed = await compressImageFile(file, 480, 720, 0.78);
                          setReelThumbnailUrl(compressed);
                          setModalThumbFailed(false);
                          setThumbnailSourceNote('কাস্টম কভার ছবি আপলোড করা হয়েছে');
                        } catch (err: any) {
                          setReelUploadError('Image error: ' + err.message);
                        }
                      }}
                    />
                  </label>
                </div>
              </div>

              {/* Searchable Product Picker */}
              <div className="space-y-1.5">
                <label className="block font-semibold text-neutral-700 text-xs flex items-center justify-between">
                  <span className="flex items-center gap-1.5">
                    <ShoppingCart size={13} className="text-[#D71920]" />
                    <span>রিলসের সাথে যুক্ত বই (ঐচ্ছিক)</span>
                  </span>
                  {reelProductId && (
                    <button
                      type="button"
                      onClick={() => {
                        setReelProductId('');
                        setReelProductSearchQuery('');
                      }}
                      className="text-[11px] text-red-600 hover:underline cursor-pointer"
                    >
                      রিমুভ করুন
                    </button>
                  )}
                </label>

                {(() => {
                  const linked = reelProductId
                    ? products.find(p => p.id === reelProductId)
                    : null;
                  const filtered = searchProductsForReel(products, reelProductSearchQuery);

                  if (linked) {
                    const linkedDisplayPrice = resolveLowestVariantPricing(linked).price;
                    return (
                      <div className="p-2.5 bg-red-50/60 border border-red-200 rounded-xl flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2.5 min-w-0">
                          {linked.images?.[0] && (
                            <img
                              src={linked.images[0]}
                              alt=""
                              referrerPolicy="no-referrer"
                              className="w-10 h-10 rounded-lg object-cover border border-red-200 bg-white shrink-0"
                            />
                          )}
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-neutral-900 truncate">
                              {linked.title}
                            </div>
                            <div className="text-[11px] text-neutral-600 truncate">
                              {linked.author || linked.category} ·{' '}
                              <span className="font-semibold text-[#D71920] tabular-nums">
                                ৳{linkedDisplayPrice}
                              </span>
                            </div>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setReelProductId('');
                            setReelProductSearchQuery('');
                          }}
                          className="p-1.5 rounded-lg bg-white border border-red-200 text-red-600 hover:bg-red-600 hover:text-white transition-colors cursor-pointer shrink-0"
                          title="বই পরিবর্তন বা রিমুভ করুন"
                        >
                          <X size={14} />
                        </button>
                      </div>
                    );
                  }

                  return (
                    <div className="space-y-2">
                      <div className="relative">
                        <Search
                          size={14}
                          className="absolute left-3.5 top-1/2 -translate-y-1/2 text-neutral-400"
                        />
                        <input
                          type="text"
                          data-testid="reel-product-search-input"
                          value={reelProductSearchQuery}
                          onChange={e => setReelProductSearchQuery(e.target.value)}
                          placeholder="বইয়ের নাম বা লেখক লিখে সার্চ করুন..."
                          className="w-full pl-9 pr-3.5 py-2 rounded-xl border border-neutral-300 bg-white text-xs text-neutral-900 focus:outline-none focus:border-[#D71920] focus:ring-1 focus:ring-[#D71920]"
                        />
                      </div>

                      <div className="max-h-36 overflow-y-auto border border-neutral-200 rounded-xl bg-white divide-y divide-neutral-100">
                        <button
                          type="button"
                          onClick={() => {
                            setReelProductId('');
                            setReelProductSearchQuery('');
                          }}
                          className="w-full p-2.5 text-left text-xs font-medium text-neutral-600 hover:bg-neutral-50 flex items-center justify-between cursor-pointer"
                        >
                          <span>কোনো নির্দিষ্ট বই নেই (সাধারণ রিভিউ)</span>
                          <span className="text-[10px] text-neutral-400">General</span>
                        </button>

                        {filtered.length === 0 ? (
                          <div className="p-3 text-center text-xs text-neutral-400">
                            &ldquo;{reelProductSearchQuery}&rdquo; দিয়ে কোনো বই পাওয়া যায়নি।
                          </div>
                        ) : (
                          filtered.map(p => (
                            <button
                              key={p.id}
                              type="button"
                              data-testid={`select-reel-prod-${p.id}`}
                              onClick={() => {
                                setReelProductId(p.id);
                                setReelProductSearchQuery('');
                              }}
                              className="w-full p-2 text-left flex items-center justify-between gap-2.5 hover:bg-red-50/50 transition-colors cursor-pointer group"
                            >
                              <div className="flex items-center gap-2 min-w-0">
                                {p.images?.[0] && (
                                  <img
                                    src={p.images[0]}
                                    alt=""
                                    referrerPolicy="no-referrer"
                                    className="w-8 h-8 rounded-lg object-cover border border-neutral-200 bg-neutral-50 shrink-0"
                                  />
                                )}
                                <div className="min-w-0">
                                  <div className="text-xs font-semibold text-neutral-900 group-hover:text-[#D71920] truncate">
                                    {p.title}
                                  </div>
                                  <div className="text-[10px] text-neutral-500 truncate">
                                    {p.author || p.category}
                                  </div>
                                </div>
                              </div>
                              <span className="text-xs font-bold text-[#D71920] shrink-0 tabular-nums">
                                ৳{resolveLowestVariantPricing(p).price}
                              </span>
                            </button>
                          ))
                        )}
                      </div>
                    </div>
                  );
                })()}
              </div>

              {/* Action buttons */}
              <div className="flex justify-end gap-2 pt-3 border-t border-neutral-200">
                <button
                  type="button"
                  onClick={() => setShowAddReelModal(false)}
                  className="px-4 py-2 bg-neutral-100 hover:bg-neutral-200 font-semibold rounded-xl text-neutral-700 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingReel || isUploadingReelVideo}
                  data-testid="submit-reel-btn"
                  className="px-5 py-2 bg-[#D71920] hover:bg-[#B9151B] disabled:opacity-50 text-white font-semibold rounded-xl shadow-xs cursor-pointer flex items-center gap-1.5 transition-colors"
                >
                  {isSubmittingReel ? (
                    <>
                      <Loader2 size={13} className="animate-spin" />
                      <span>{editingReelId ? 'Updating...' : 'Publishing...'}</span>
                    </>
                  ) : (
                    <span>{editingReelId ? 'Update Reel' : 'Publish Reel'}</span>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Shared In-Admin Preview Player */}
      <ReelPlayerModal
        reel={previewReel}
        linkedProduct={previewLinkedProduct}
        onClose={() => setPreviewReel(null)}
      />
    </div>
  );
}
