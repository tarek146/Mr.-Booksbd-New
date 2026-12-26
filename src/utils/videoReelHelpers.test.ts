import test from 'node:test';
import assert from 'node:assert/strict';
import {
  dedupeById,
  normalizeReelTimestamp,
  reconcileIncomingReels,
  isSafeExternalHttpUrl,
  isAllowedReelResolverHost,
  isFacebookShareLink,
  extractFacebookVideoId,
  canonicalizeFacebookUrl,
  detectReelPlatform,
  getReelPlatformLabel,
  formatReelSourceSubtitle,
  extractYouTubeVideoId,
  getYouTubeThumbnailUrl,
  isDirectVideoUrl,
  resolveReelVideoEmbed,
  appendVideoFrameFragment,
  sanitizeVideoDataUrl,
  videoDataUrlToBlob,
  estimateFirestoreJsonBytes,
  searchProductsForReel
} from './videoReelHelpers';
import { Product, Reel } from '../types';

test('dedupeById removes duplicates and preserves unique order', () => {
  const items = [
    { id: 'reel-1', title: 'First' },
    { id: 'reel-2', title: 'Second' },
    { id: 'reel-1', title: 'First Duplicate' },
    { id: 'reel-3', title: 'Third' },
    { id: 'reel-2', title: 'Second Duplicate' }
  ];

  const deduped = dedupeById(items);
  assert.equal(deduped.length, 3);
  assert.deepEqual(deduped.map(d => d.id), ['reel-1', 'reel-2', 'reel-3']);
  assert.equal(deduped[0].title, 'First');
});

test('extractYouTubeVideoId correctly extracts IDs from YouTube Shorts, Live, and standard links', () => {
  const shortsUrl = 'https://www.youtube.com/shorts/dQw4w9WgXcQ?si=abcdef';
  assert.equal(extractYouTubeVideoId(shortsUrl), 'dQw4w9WgXcQ');

  const liveUrl = 'https://www.youtube.com/live/dQw4w9WgXcQ?feature=share';
  assert.equal(extractYouTubeVideoId(liveUrl), 'dQw4w9WgXcQ');

  const youtuBeUrl = 'https://youtu.be/dQw4w9WgXcQ';
  assert.equal(extractYouTubeVideoId(youtuBeUrl), 'dQw4w9WgXcQ');

  const watchUrl = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=42s';
  assert.equal(extractYouTubeVideoId(watchUrl), 'dQw4w9WgXcQ');

  assert.equal(extractYouTubeVideoId('https://example.com/video.mp4'), null);
  assert.equal(extractYouTubeVideoId(''), null);
});

test('getYouTubeThumbnailUrl generates valid high-quality thumbnail image URL', () => {
  const videoId = 'dQw4w9WgXcQ';
  assert.equal(
    getYouTubeThumbnailUrl(videoId),
    'https://img.youtube.com/vi/dQw4w9WgXcQ/hqdefault.jpg'
  );
  assert.equal(getYouTubeThumbnailUrl(''), '');
});

test('isDirectVideoUrl detects MP4, WebM, Data URLs, and storage video URLs', () => {
  assert.equal(isDirectVideoUrl('https://example.com/demo.mp4'), true);
  assert.equal(isDirectVideoUrl('https://assets.mixkit.co/videos/preview/mixkit-test.mp4'), true);
  assert.equal(isDirectVideoUrl('https://firebasestorage.googleapis.com/v0/b/app/video?alt=media'), true);
  assert.equal(isDirectVideoUrl('data:video/mp4;base64,AAAA'), true);
  assert.equal(isDirectVideoUrl('https://example.com/photo.jpg'), false);
  assert.equal(isDirectVideoUrl('https://youtube.com/shorts/12345'), false);
});

test('Facebook share link detection, ID extraction, and canonicalization handle all common shapes', () => {
  assert.equal(isFacebookShareLink('https://www.facebook.com/share/r/1AbCdEfGh/'), true);
  assert.equal(isFacebookShareLink('https://www.facebook.com/share/v/1AbCdEfGh/'), true);
  assert.equal(isFacebookShareLink('https://fb.watch/xYzAbCd/'), true);
  assert.equal(isFacebookShareLink('https://www.facebook.com/reel/123456789012/'), false);
  assert.equal(isFacebookShareLink('https://www.facebook.com/watch/?v=987654321'), false);

  assert.equal(extractFacebookVideoId('https://m.facebook.com/reel/123456789012/?mibextid=abc'), '123456789012');
  assert.equal(extractFacebookVideoId('https://www.facebook.com/watch/?v=987654321&ref=share'), '987654321');
  assert.equal(extractFacebookVideoId('https://www.facebook.com/mrbooksbd/videos/555666777888/'), '555666777888');
  assert.equal(
    extractFacebookVideoId('https://www.facebook.com/login/?next=https%3A%2F%2Fwww.facebook.com%2Freel%2F444555666%2F'),
    '444555666'
  );
  assert.equal(extractFacebookVideoId('https://www.facebook.com/share/r/1AbCdEfGh/'), null);

  assert.equal(
    canonicalizeFacebookUrl('https://m.facebook.com/reel/123456789012/?mibextid=abc&rdid=xyz'),
    'https://www.facebook.com/reel/123456789012/'
  );
  assert.equal(
    canonicalizeFacebookUrl('https://web.facebook.com/watch/?v=987654321&mibextid=abc'),
    'https://www.facebook.com/watch/?v=987654321'
  );
});

test('isSafeExternalHttpUrl and isAllowedReelResolverHost block unsafe schemes and internal hosts', () => {
  assert.equal(isSafeExternalHttpUrl('https://www.facebook.com/reel/123/'), true);
  assert.equal(isSafeExternalHttpUrl('javascript:alert(1)'), false);
  assert.equal(isSafeExternalHttpUrl('data:text/html,<script>alert(1)</script>'), false);

  assert.equal(isAllowedReelResolverHost('https://www.facebook.com/share/r/abc/'), true);
  assert.equal(isAllowedReelResolverHost('https://fb.watch/xyz/'), true);
  assert.equal(isAllowedReelResolverHost('https://www.instagram.com/reel/abc/'), true);
  assert.equal(isAllowedReelResolverHost('https://youtube.com/shorts/dQw4w9WgXcQ'), true);
  assert.equal(isAllowedReelResolverHost('http://127.0.0.1:3000/api'), false);
  assert.equal(isAllowedReelResolverHost('http://169.254.169.254/latest/meta-data/'), false);
  assert.equal(isAllowedReelResolverHost('https://evilfacebook.com/share/r/abc/'), false);
});

test('resolveReelVideoEmbed handles YouTube, Facebook (raw share & canonical override), Instagram, Vimeo, Google Drive, and Direct MP4 URLs', () => {
  const yt = resolveReelVideoEmbed('https://youtube.com/shorts/dQw4w9WgXcQ');
  assert.equal(yt?.kind, 'youtube');
  assert.match(yt?.embedUrl || '', /youtube\.com\/embed\/dQw4w9WgXcQ/);
  assert.equal(yt?.platformLabel, 'YouTube');

  const fbShare = resolveReelVideoEmbed('https://www.facebook.com/share/r/1AbCdEfGh/');
  assert.equal(fbShare?.kind, 'facebook');
  assert.equal(fbShare?.isUnresolvedShareLink, true);
  assert.equal(fbShare?.platformLabel, 'Facebook');

  const fbResolved = resolveReelVideoEmbed(
    'https://www.facebook.com/share/r/1AbCdEfGh/',
    'https://www.facebook.com/reel/123456789012/'
  );
  assert.equal(fbResolved?.kind, 'facebook');
  assert.equal(fbResolved?.isUnresolvedShareLink, false);
  assert.equal(fbResolved?.canonicalUrl, 'https://www.facebook.com/reel/123456789012/');
  assert.match(fbResolved?.embedUrl || '', /facebook\.com%2Freel%2F123456789012/);

  const ig = resolveReelVideoEmbed('https://www.instagram.com/reel/C8xYzAbCdEf/');
  assert.equal(ig?.kind, 'instagram');
  assert.equal(ig?.embedUrl, 'https://www.instagram.com/reel/C8xYzAbCdEf/embed/');

  const gd = resolveReelVideoEmbed('https://drive.google.com/file/d/1AbCdEfGhIjKl/view?usp=sharing');
  assert.equal(gd?.kind, 'google_drive');
  assert.equal(gd?.embedUrl, 'https://drive.google.com/file/d/1AbCdEfGhIjKl/preview');

  const vimeo = resolveReelVideoEmbed('https://vimeo.com/76979871');
  assert.equal(vimeo?.kind, 'vimeo');
  assert.equal(vimeo?.embedUrl, 'https://player.vimeo.com/video/76979871?autoplay=1');

  const direct = resolveReelVideoEmbed('data:video/webm;base64,GkXf');
  assert.equal(direct?.kind, 'direct');
  assert.equal(direct?.embedUrl, 'data:video/webm;base64,GkXf');
  assert.equal(direct?.platformLabel, 'Uploaded Video');
});

test('detectReelPlatform, getReelPlatformLabel, and formatReelSourceSubtitle produce clean UI labels', () => {
  assert.equal(detectReelPlatform('https://www.facebook.com/share/r/abc/'), 'facebook');
  assert.equal(getReelPlatformLabel('data:video/mp4;base64,AAA'), 'Uploaded Video');
  assert.equal(formatReelSourceSubtitle('data:video/mp4;base64,AAA'), 'Uploaded clip · Stored inline');
  assert.match(formatReelSourceSubtitle('https://www.facebook.com/share/r/abc/'), /Share link/);
  assert.equal(
    formatReelSourceSubtitle('https://www.facebook.com/share/r/abc/', 'https://www.facebook.com/reel/123456789/'),
    'Facebook Reel'
  );
  assert.equal(formatReelSourceSubtitle('https://youtube.com/shorts/dQw4w9WgXcQ'), 'YouTube Shorts');
});

test('appendVideoFrameFragment adds #t=0.1 to HTTP URLs while keeping data URLs untouched', () => {
  assert.equal(
    appendVideoFrameFragment('https://example.com/clip.mp4'),
    'https://example.com/clip.mp4#t=0.1'
  );
  assert.equal(
    appendVideoFrameFragment('https://example.com/clip.mp4#t=2'),
    'https://example.com/clip.mp4#t=2'
  );
  assert.equal(
    appendVideoFrameFragment('data:video/mp4;base64,AAAA'),
    'data:video/mp4;base64,AAAA'
  );
});

test('normalizeReelTimestamp and reconcileIncomingReels preserve legacy reels without createdAt and handle Firestore timestamps', () => {
  assert.equal(normalizeReelTimestamp(undefined), 0);
  assert.equal(normalizeReelTimestamp('1700000000000'), 1700000000000);
  assert.equal(normalizeReelTimestamp({ seconds: 1700, nanoseconds: 0 }), 1700000);
  assert.equal(normalizeReelTimestamp({ toMillis: () => 5000 }), 5000);

  const legacy = { id: 'legacy-1', title: 'Old Saved Reel', videoUrl: 'https://www.facebook.com/reel/111/', thumbnailUrl: '', isActive: true } as unknown as Reel;
  const tsObjectReel = { id: 'ts-1', title: 'Timestamp Reel', videoUrl: 'https://a.mp4', thumbnailUrl: '', isActive: true, createdAt: { seconds: 1700000000, nanoseconds: 0 } } as unknown as Reel;
  const older: Reel = { id: 'r1', title: 'Old', videoUrl: 'https://a.mp4', thumbnailUrl: '', isActive: true, createdAt: 100 };
  const deleted: Reel = { id: 'r2', title: 'Deleted', videoUrl: 'https://b.mp4', thumbnailUrl: '', isActive: true, createdAt: 200 };
  const pending: Reel = { id: 'r3', title: 'Pending Upload', videoUrl: 'https://c.mp4', thumbnailUrl: '', isActive: true, createdAt: 1800000000000 };

  const out = reconcileIncomingReels({
    incoming: [legacy, older, deleted, tsObjectReel],
    deletedIds: new Set(['r2']),
    pendingUpserts: new Map([['r3', pending]]),
  });

  assert.deepEqual(out.map(r => r.id), ['r3', 'ts-1', 'r1', 'legacy-1']);
  assert.equal(out.find(r => r.id === 'legacy-1')?.createdAt, 0);
  assert.ok(estimateFirestoreJsonBytes(pending) > 50);
});

test('searchProductsForReel filters products by title, author, category and SKU', () => {
  const sampleProducts: Product[] = [
    {
      id: 'p1',
      title: 'প্যারাডক্সিক্যাল সাজিদ ২',
      slug: 'paradoxical-sajid-2',
      description: 'জনপ্রিয় ইসলামিক বই',
      rating: 4.9,
      reviewCount: 120,
      createdAt: 1735689600000,
      author: 'আরিফ আজাদ',
      category: 'Islamic Books',
      price: 350,
      stock: 50,
      sku: 'MRB-BK-1001',
      type: 'book',
      images: ['https://example.com/img1.jpg'],
      variants: []
    },
    {
      id: 'p2',
      title: 'হিমু সমগ্র ১',
      slug: 'himu-somogro-1',
      description: 'হিমু সিরিজের বই',
      rating: 4.8,
      reviewCount: 95,
      createdAt: 1735689600000,
      author: 'হুমায়ূন আহমেদ',
      category: 'Bangla Novels',
      price: 650,
      stock: 30,
      sku: 'MRB-BK-1002',
      type: 'book',
      images: ['https://example.com/img2.jpg'],
      variants: []
    },
    {
      id: 'p3',
      title: 'Fountain Pen & Calligraphy Gift Set',
      slug: 'fountain-pen-set',
      description: 'প্রিমিয়াম ক্যালিগ্রাফি কলম সেট',
      rating: 4.7,
      reviewCount: 42,
      createdAt: 1735689600000,
      author: 'Stationery Brand',
      category: 'Pens & Calligraphy',
      price: 850,
      stock: 20,
      sku: 'ST-PEN-SET',
      type: 'stationery',
      images: ['https://example.com/img3.jpg'],
      variants: []
    }
  ];

  // Search by Bengali title
  const res1 = searchProductsForReel(sampleProducts, 'সাজিদ');
  assert.equal(res1.length, 1);
  assert.equal(res1[0].id, 'p1');

  // Search by author
  const res2 = searchProductsForReel(sampleProducts, 'হুমায়ূন');
  assert.equal(res2.length, 1);
  assert.equal(res2[0].id, 'p2');

  // Search by English category or SKU
  const res3 = searchProductsForReel(sampleProducts, 'PEN');
  assert.equal(res3.length, 1);
  assert.equal(res3[0].id, 'p3');

  // Empty query returns all products
  assert.equal(searchProductsForReel(sampleProducts, '').length, 3);
});

test('sanitizeVideoDataUrl and videoDataUrlToBlob repair codecs=vp9,opus comma-broken inline reels', () => {
  const broken = 'data:video/webm;codecs=vp9,opus;base64,GkXf o59ChoEBQveBAULygQRC84E=';
  const repaired = sanitizeVideoDataUrl(broken);
  assert.equal(repaired, 'data:video/webm;base64,GkXfo59ChoEBQveBAULygQRC84E=');

  assert.equal(resolveReelVideoEmbed(broken)?.embedUrl, repaired);
  assert.equal(appendVideoFrameFragment(broken), repaired);
  assert.equal(sanitizeVideoDataUrl('https://example.com/video.mp4'), 'https://example.com/video.mp4');

  const blob = videoDataUrlToBlob(broken);
  assert.ok(blob);
  assert.equal(blob.type, 'video/webm');
  assert.ok(blob.size > 0);

  assert.equal(videoDataUrlToBlob('https://example.com/video.mp4'), null);
});

