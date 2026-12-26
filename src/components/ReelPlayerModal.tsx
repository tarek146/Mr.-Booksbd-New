import React, { useEffect, useMemo, useState } from 'react';
import { X, ExternalLink, ShoppingCart, Film, Loader2, AlertCircle } from 'lucide-react';
import { Product, Reel } from '../types';
import {
  isAllowedReelResolverHost,
  isFacebookShareLink,
  isSafeExternalHttpUrl,
  resolveReelVideoEmbed,
  sanitizeVideoDataUrl,
  videoDataUrlToBlob,
} from '../utils/videoReelHelpers';
import { resolveLowestVariantPricing } from '../utils/productPriceHelpers';

interface ReelPlayerModalProps {
  reel: Reel | null;
  linkedProduct?: Product | null;
  onClose: () => void;
  onOrderProduct?: (product: Product, variantId: string) => void;
}

export function ReelPlayerModal({
  reel,
  linkedProduct,
  onClose,
  onOrderProduct,
}: ReelPlayerModalProps) {
  const [resolvedCanonicalUrl, setResolvedCanonicalUrl] = useState<string>('');
  const [isResolving, setIsResolving] = useState(false);
  const [resolveFailedShare, setResolveFailedShare] = useState(false);
  const [isFrameLoading, setIsFrameLoading] = useState(true);
  const [productImgFailed, setProductImgFailed] = useState(false);
  const [videoBlobUrl, setVideoBlobUrl] = useState<string | null>(null);
  const [videoPlaybackError, setVideoPlaybackError] = useState(false);

  // Close on Escape key
  useEffect(() => {
    if (!reel) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [reel, onClose]);

  // Reset state & auto-resolve unresolved Facebook share links on open
  useEffect(() => {
    if (!reel) return;
    setProductImgFailed(false);
    setResolveFailedShare(false);
    setVideoPlaybackError(false);

    const existingCanonical = (reel.canonicalVideoUrl || '').trim();
    setResolvedCanonicalUrl(existingCanonical);
    setIsFrameLoading(true);

    const rawUrl = (reel.videoUrl || '').trim();
    const needsShareResolve =
      !existingCanonical &&
      isFacebookShareLink(rawUrl) &&
      isAllowedReelResolverHost(rawUrl);

    if (!needsShareResolve) {
      setIsResolving(false);
      return;
    }

    let cancelled = false;
    setIsResolving(true);

    fetch(`/api/resolve-reel?url=${encodeURIComponent(rawUrl)}`)
      .then(res => (res.ok ? res.json() : null))
      .then(data => {
        if (cancelled) return;
        if (data && data.canonicalUrl && data.resolved) {
          setResolvedCanonicalUrl(String(data.canonicalUrl));
          setResolveFailedShare(false);
        } else {
          setResolveFailedShare(true);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setResolveFailedShare(true);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setIsResolving(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [reel]);

  // Never keep loading spinner forever if a third-party iframe blocks onLoad events
  useEffect(() => {
    if (!reel || isResolving) return;
    const timer = window.setTimeout(() => setIsFrameLoading(false), 3200);
    return () => window.clearTimeout(timer);
  }, [reel, isResolving, resolvedCanonicalUrl]);

  const embedInfo = useMemo(() => {
    if (!reel) return null;
    return resolveReelVideoEmbed(reel.videoUrl, resolvedCanonicalUrl || reel.canonicalVideoUrl);
  }, [reel, resolvedCanonicalUrl]);

  const isInlineDataVideo = Boolean(
    embedInfo?.kind === 'direct' &&
      embedInfo.embedUrl.toLowerCase().startsWith('data:video/')
  );

  // Convert inline base64 data:video URLs into a Blob URL so seeking, duration, and playback work reliably
  useEffect(() => {
    if (!embedInfo || embedInfo.kind !== 'direct' || !isInlineDataVideo) {
      setVideoBlobUrl(null);
      return;
    }
    const blob = videoDataUrlToBlob(embedInfo.embedUrl);
    if (!blob || typeof URL === 'undefined' || typeof URL.createObjectURL !== 'function') {
      setVideoBlobUrl(null);
      return;
    }
    const objectUrl = URL.createObjectURL(blob);
    setVideoBlobUrl(objectUrl);
    return () => {
      try {
        URL.revokeObjectURL(objectUrl);
      } catch {
        // Ignore revoke errors
      }
    };
  }, [embedInfo, isInlineDataVideo]);

  if (!reel || !embedInfo) return null;

  const playableDirectSrc = isInlineDataVideo
    ? videoBlobUrl || sanitizeVideoDataUrl(embedInfo.embedUrl)
    : embedInfo.embedUrl;

  const isExternalIframe =
    embedInfo.kind === 'youtube' ||
    embedInfo.kind === 'facebook' ||
    embedInfo.kind === 'instagram' ||
    embedInfo.kind === 'vimeo' ||
    embedInfo.kind === 'google_drive';

  const safeOpenUrl = isSafeExternalHttpUrl(embedInfo.openUrl)
    ? embedInfo.openUrl
    : isSafeExternalHttpUrl(reel.videoUrl)
    ? reel.videoUrl
    : '';

  const showUnresolvedFallback =
    !isResolving &&
    embedInfo.kind === 'facebook' &&
    embedInfo.isUnresolvedShareLink &&
    resolveFailedShare;

  const linkedPricing = linkedProduct ? resolveLowestVariantPricing(linkedProduct) : null;

  return (
    <div
      data-testid="home-reel-modal"
      role="dialog"
      aria-modal="true"
      aria-label={reel.title || 'Video Reel Player'}
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/82 backdrop-blur-sm animate-in fade-in duration-150"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-[400px] sm:max-w-[420px] bg-[#0F0F12] rounded-2xl overflow-hidden shadow-2xl border border-white/10 flex flex-col max-h-[90vh]"
        onClick={e => e.stopPropagation()}
      >
        {/* Clean Header (no pulsing dot) */}
        <div className="px-4 py-3 bg-[#141418] border-b border-white/10 flex items-center justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <h4 className="text-sm font-semibold text-white truncate leading-snug">
              {reel.title || 'Video Reel'}
            </h4>
            <p className="text-[11px] text-neutral-400 truncate">
              {embedInfo.platformLabel}
              {embedInfo.kind !== 'direct' ? ' · Video Preview' : ''}
            </p>
          </div>
          <button
            type="button"
            aria-label="Close Video Reel"
            onClick={onClose}
            className="w-8 h-8 rounded-lg bg-white/8 hover:bg-white/16 text-neutral-300 hover:text-white flex items-center justify-center transition-colors cursor-pointer shrink-0"
          >
            <X size={16} />
          </button>
        </div>

        {/* Video Stage */}
        <div className="relative w-full aspect-[9/16] max-h-[calc(90vh-148px)] min-h-[300px] bg-[#09090B] flex items-center justify-center overflow-hidden">
          {isResolving ? (
            <div className="flex flex-col items-center justify-center gap-3 p-6 text-center">
              <Loader2 size={24} className="text-white/80 animate-spin" />
              <div className="space-y-1">
                <p className="text-xs font-medium text-white">ভিডিও লোড হচ্ছে...</p>
                <p className="text-[11px] text-neutral-400">
                  {embedInfo.platformLabel} লিংক যাচাই করা হচ্ছে
                </p>
              </div>
            </div>
          ) : showUnresolvedFallback ? (
            <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center bg-gradient-to-b from-[#17171C] to-[#0D0D10]">
              <div className="w-12 h-12 rounded-xl bg-amber-500/15 text-amber-400 flex items-center justify-center mb-3">
                <AlertCircle size={22} />
              </div>
              <h5 className="text-sm font-semibold text-white mb-1.5">
                এই লিংকটি সরাসরি প্লে করা যাচ্ছে না
              </h5>
              <p className="text-xs text-neutral-400 leading-relaxed max-w-[270px] mb-4">
                Facebook শেয়ার লিংক বা প্রাইভেট ভিডিও অনেক সময় ওয়েবসাইটের ভেতরে প্লে হয় না। নিচের বাটনে ক্লিক করে সরাসরি {embedInfo.platformLabel}-এ দেখুন।
              </p>
              {safeOpenUrl && (
                <a
                  href={safeOpenUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#D71920] hover:bg-[#B9151B] text-white text-xs font-semibold transition-colors"
                >
                  <span>Open on {embedInfo.platformLabel}</span>
                  <ExternalLink size={13} />
                </a>
              )}
            </div>
          ) : isExternalIframe ? (
            <>
              {isFrameLoading && (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-[#09090B] z-10 pointer-events-none">
                  <Loader2 size={22} className="text-white/70 animate-spin" />
                  <span className="text-[11px] text-neutral-400">Loading player...</span>
                </div>
              )}
              <iframe
                key={embedInfo.embedUrl}
                src={embedInfo.embedUrl}
                title={reel.title || 'Video Reel'}
                onLoad={() => setIsFrameLoading(false)}
                className="w-full h-full border-0 bg-black"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                referrerPolicy="origin-when-cross-origin"
                allowFullScreen
              />
            </>
          ) : videoPlaybackError ? (
            <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center bg-gradient-to-b from-[#17171C] to-[#0D0D10]">
              <div className="w-12 h-12 rounded-xl bg-red-500/15 text-[#FF6B70] flex items-center justify-center mb-3">
                <AlertCircle size={22} />
              </div>
              <h5 className="text-sm font-semibold text-white mb-1.5">
                ভিডিওটি প্লে করা যাচ্ছে না
              </h5>
              <p className="text-xs text-neutral-400 leading-relaxed max-w-[270px]">
                আপলোড করা ভিডিও ফাইলটি এই ব্রাউজারে সাপোর্ট করছে না অথবা অসম্পূর্ণ। অনুগ্রহ করে MP4 ফরম্যাটে পুনরায় আপলোড করুন।
              </p>
            </div>
          ) : (
            <video
              key={playableDirectSrc}
              src={playableDirectSrc}
              poster={reel.thumbnailUrl || undefined}
              controls
              autoPlay
              playsInline
              preload="auto"
              onLoadedMetadata={() => setIsFrameLoading(false)}
              onLoadedData={() => setIsFrameLoading(false)}
              onCanPlay={() => setIsFrameLoading(false)}
              onError={() => {
                setIsFrameLoading(false);
                setVideoPlaybackError(true);
              }}
              className="w-full h-full object-contain bg-black"
            />
          )}
        </div>

        {/* External Source Quick Open Bar (ensures no user is ever stuck on Facebook privacy errors) */}
        {isExternalIframe && safeOpenUrl && !showUnresolvedFallback && (
          <div className="px-4 py-2.5 bg-[#141418] border-t border-white/10 flex items-center justify-between gap-3 shrink-0">
            <span className="text-[11px] text-neutral-400 truncate">
              ভিডিও চালু না হলে সরাসরি ওপেন করুন
            </span>
            <a
              href={safeOpenUrl}
              target="_blank"
              rel="noopener noreferrer"
              data-testid="reel-modal-open-external"
              className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-white hover:text-[#FF6B70] transition-colors whitespace-nowrap shrink-0"
            >
              <span>Open on {embedInfo.platformLabel}</span>
              <ExternalLink size={12} />
            </a>
          </div>
        )}

        {/* Linked Product Action Bar */}
        {linkedProduct && linkedPricing && onOrderProduct && (
          <div className="px-4 py-3 bg-[#18181D] border-t border-white/10 flex items-center justify-between gap-3 shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              {linkedProduct.images?.[0] && !productImgFailed ? (
                <img
                  src={linkedProduct.images[0]}
                  alt={linkedProduct.title}
                  referrerPolicy="no-referrer"
                  onError={() => setProductImgFailed(true)}
                  className="w-10 h-10 rounded-lg object-cover border border-white/10 shrink-0"
                />
              ) : (
                <div className="w-10 h-10 rounded-lg bg-white/10 flex items-center justify-center text-neutral-400 shrink-0">
                  <Film size={15} />
                </div>
              )}
              <div className="min-w-0">
                <div className="text-xs font-semibold text-white truncate">
                  {linkedProduct.title}
                </div>
                <div className="text-xs font-bold text-[#FF5A5F] tabular-nums">
                  ৳{linkedPricing.price}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                onClose();
                onOrderProduct(
                  linkedProduct,
                  linkedPricing.lowestVariant?.id || linkedProduct.variants[0]?.id || 'v1'
                );
              }}
              className="px-3.5 py-2 bg-[#D71920] hover:bg-[#B9151B] text-white rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer shrink-0 whitespace-nowrap"
            >
              <ShoppingCart size={13} />
              <span>Order Now</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
