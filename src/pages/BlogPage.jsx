import { getAsset } from '../assets/assetUrl';
import React, { useEffect, useState, useMemo } from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import { BLOG_POSTS } from '../data/blogArticles';
import HomePage from './HomePage';

const ARROW_ICON = getAsset('icon-arrow-diagonal.svg');
const DARK_CALENDAR_ICON = getAsset('icon-calendar-dark.svg');
const DARK_CLOCK_ICON = getAsset('icon-clock-dark.svg');
const LIGHT_TAG_ICON = getAsset('icon-tag-light.svg');
const LIGHT_META_ICON = getAsset('icon-meta-light.svg');

const FALLBACK_CATEGORIES = [
  'All',
  'Metal Cards',
  'Business Cards',
  'Access Cards',
  'Payment Cards',
  'VIP Cards',
  'Card Wikipedia'
];

function decodeHtml(html) {
  if (!html) return '';
  if (typeof document !== 'undefined') {
    const parser = new DOMParser();
    const doc = parser.parseFromString(html, 'text/html');
    return doc.body.textContent || '';
  }
  return html.replace(/<[^>]+>/g, '');
}

function getCachedMediaUrl(mediaId) {
  if (!mediaId || typeof window === 'undefined') return null;
  try {
    return localStorage.getItem(`xc_wp_media_${mediaId}`);
  } catch {
    return null;
  }
}

function setCachedMediaUrl(mediaId, url) {
  if (!mediaId || !url || typeof window === 'undefined') return;
  try {
    localStorage.setItem(`xc_wp_media_${mediaId}`, url);
  } catch {}
}

function parseWpPost(post) {
  const cleanTitle = decodeHtml(post.title?.rendered || 'Untitled Article');
  const rawExcerpt = post.excerpt?.rendered || '';
  const cleanExcerpt = decodeHtml(rawExcerpt).replace(/\[\.\.\.\]|\[&hellip;\]/g, '...').trim();
  const rawContent = post.content?.rendered || '';

  // Calculate read time
  const words = cleanExcerpt.concat(' ', rawContent.replace(/<[^>]+>/g, ' ')).split(/\s+/).filter(Boolean).length;
  const readMinutes = Math.max(2, Math.ceil(words / 180));
  const readTime = `${readMinutes} min read`;

  // Format date
  let formattedDate = 'Recently';
  if (post.date) {
    try {
      const d = new Date(post.date);
      formattedDate = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
    } catch {
      formattedDate = 'Recently';
    }
  }

  // Look up curated post in BLOG_POSTS by id or slug
  const matchedCurated = BLOG_POSTS.find(
    (b) => String(b.id) === String(post.id) || b.slug === post.slug
  );

  const featuredMediaId = post.featured_media || matchedCurated?.featuredMediaId || null;

  // 1. Extract featured image from WP embedded media
  let wpImg =
    post._embedded?.['wp:featuredmedia']?.[0]?.source_url ||
    post._embedded?.['wp:featuredmedia']?.[0]?.media_details?.sizes?.large?.source_url ||
    post._embedded?.['wp:featuredmedia']?.[0]?.media_details?.sizes?.full?.source_url;

  // 2. Check localStorage cache for this featured_media ID
  if (!wpImg && featuredMediaId) {
    wpImg = getCachedMediaUrl(featuredMediaId);
  }

  // 3. Check if an image is embedded inside post.content
  if (!wpImg && rawContent) {
    const match = rawContent.match(/<img[^>]+src=["']([^"']+)["']/i);
    if (match && match[1]) {
      wpImg = match[1];
    }
  }

  // 4. Check yoast og_image or jetpack
  if (!wpImg) {
    wpImg = post.yoast_head_json?.og_image?.[0]?.url || post.jetpack_featured_media_url || null;
  }

  // The real WordPress picture ALWAYS takes precedence!
  const featuredMedia = wpImg || matchedCurated?.image || null;

  // Extract category
  const categoryName = post._embedded?.['wp:term']?.[0]?.[0]?.name || matchedCurated?.tag || 'Article';

  const rawDateTimestamp = post.date ? new Date(post.date).getTime() : matchedCurated?.rawDate || 0;

  return {
    id: String(post.id),
    slug: post.slug,
    title: cleanTitle,
    excerpt: cleanExcerpt || matchedCurated?.excerpt || 'Click to read this article from Xtreme Cardz.',
    content: rawContent || matchedCurated?.content || '',
    date: formattedDate,
    rawDate: rawDateTimestamp,
    readTime,
    tag: categoryName,
    image: featuredMedia,
    featuredMediaId
  };
}

export default function BlogPage({ onOpenQuote, isRootSlug = false }) {
  const { slug } = useParams();
  const navigate = useNavigate();
  const [articles, setArticles] = useState(() =>
    [...BLOG_POSTS]
      .map((item) => {
        const cached = getCachedMediaUrl(item.featuredMediaId || item.id);
        return cached ? { ...item, image: cached } : item;
      })
      .sort((a, b) => (b.rawDate || 0) - (a.rawDate || 0))
  );
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [visibleCount, setVisibleCount] = useState(6);
  const [scrollProgress, setScrollProgress] = useState(0);
  const [loading, setLoading] = useState(false);

  const isDetailView = Boolean(slug);

  // If user visits /blog/:slug or /article-1/:slug, redirect smoothly to /:slug
  useEffect(() => {
    if (slug && typeof window !== 'undefined') {
      const pathname = window.location.pathname;
      if (pathname.startsWith('/blog/') || pathname.startsWith('/article-1/')) {
        navigate(`/${slug}`, { replace: true });
      }
    }
  }, [slug, navigate]);

  // Fetch WordPress blog posts from the live site
  useEffect(() => {
    let isMounted = true;
    const fetchPosts = async () => {
      setLoading(true);
      // Support localhost (via Vite proxy or direct HTTPS) and live production
      const isLocalhost =
        typeof window !== 'undefined' &&
        (window.location.hostname === 'localhost' ||
          window.location.hostname === '127.0.0.1' ||
          window.location.hostname.startsWith('192.168.'));

      const remoteOrigin = 'https://xtremecardz.com';

      const endpoints = [
        // 1. Same-origin / local proxy endpoints
        '/wp/index.php?rest_route=/wp/v2/posts&_embed=true&per_page=50',
        '/blog/index.php?rest_route=/wp/v2/posts&_embed=true&per_page=50',
        '/wp/wp-json/wp/v2/posts?_embed=true&per_page=50',
        '/blog/wp-json/wp/v2/posts?_embed=true&per_page=50',
        // 2. Direct remote fallbacks if testing on localhost
        ...(isLocalhost
          ? [
              `${remoteOrigin}/wp/index.php?rest_route=/wp/v2/posts&_embed=true&per_page=50`,
              `${remoteOrigin}/blog/index.php?rest_route=/wp/v2/posts&_embed=true&per_page=50`,
              `${remoteOrigin}/wp/wp-json/wp/v2/posts?_embed=true&per_page=50`,
              `${remoteOrigin}/blog/wp-json/wp/v2/posts?_embed=true&per_page=50`
            ]
          : [])
      ];

      for (const url of endpoints) {
        try {
          const res = await fetch(url, { headers: { Accept: 'application/json' } });
          if (res.ok) {
            const data = await res.json();
            if (Array.isArray(data) && data.length > 0) {
              const parsed = data
                .map(parseWpPost)
                .sort((a, b) => (b.rawDate || 0) - (a.rawDate || 0));
              if (isMounted) {
                console.log(`[Xtreme Cardz] Loaded ${parsed.length} posts from WordPress (newest first):`, url);
                setArticles(parsed);
                setLoading(false);

                // Asynchronously fetch and cache real images for any posts where featured media was not embedded
                data.forEach((p) => {
                  const mid = p.featured_media;
                  if (mid && !getCachedMediaUrl(mid)) {
                    const mediaEndpoints = [
                      `/wp/index.php?rest_route=/wp/v2/media/${mid}`,
                      `/wp/wp-json/wp/v2/media/${mid}`,
                      ...(isLocalhost ? [`${remoteOrigin}/wp/index.php?rest_route=/wp/v2/media/${mid}`] : [])
                    ];
                    (async () => {
                      for (const mUrl of mediaEndpoints) {
                        try {
                          const mRes = await fetch(mUrl, { headers: { Accept: 'application/json' } });
                          if (mRes.ok) {
                            const mData = await mRes.json();
                            const realImg =
                              mData.source_url ||
                              mData.media_details?.sizes?.large?.source_url ||
                              mData.media_details?.sizes?.full?.source_url;
                            if (realImg) {
                              setCachedMediaUrl(mid, realImg);
                              if (isMounted) {
                                setArticles((prev) =>
                                  prev.map((item) =>
                                    String(item.id) === String(p.id) || String(item.featuredMediaId) === String(mid)
                                      ? { ...item, image: realImg }
                                      : item
                                  )
                                );
                              }
                              return;
                            }
                          }
                        } catch {}
                      }
                    })();
                  }
                });
                return;
              }
            } else if (Array.isArray(data) && data.length === 0) {
              console.log(`[Xtreme Cardz] WordPress returned 0 published posts from:`, url);
            }
          }
        } catch (err) {
          console.warn(`[Xtreme Cardz] Could not reach: ${url}`, err);
        }
      }
      if (isMounted) setLoading(false);
    };

    fetchPosts();
    return () => {
      isMounted = false;
    };
  }, []);

  // On mount, resolve authentic media for any static articles that have a featuredMediaId
  useEffect(() => {
    let isMounted = true;
    const isLocalhost =
      typeof window !== 'undefined' &&
      (window.location.hostname === 'localhost' ||
        window.location.hostname === '127.0.0.1' ||
        window.location.hostname.startsWith('192.168.'));
    const remoteOrigin = 'https://xtremecardz.com';

    BLOG_POSTS.forEach((post) => {
      const mid = post.featuredMediaId;
      if (mid && !getCachedMediaUrl(mid)) {
        const mediaEndpoints = [
          `/wp/index.php?rest_route=/wp/v2/media/${mid}`,
          `/wp/wp-json/wp/v2/media/${mid}`,
          ...(isLocalhost ? [`${remoteOrigin}/wp/index.php?rest_route=/wp/v2/media/${mid}`] : [])
        ];
        (async () => {
          for (const mUrl of mediaEndpoints) {
            try {
              const res = await fetch(mUrl, { headers: { Accept: 'application/json' } });
              if (res.ok) {
                const data = await res.json();
                const realImg =
                  data.source_url ||
                  data.media_details?.sizes?.large?.source_url ||
                  data.media_details?.sizes?.full?.source_url;
                if (realImg) {
                  setCachedMediaUrl(mid, realImg);
                  if (isMounted) {
                    setArticles((prev) =>
                      prev.map((item) =>
                        String(item.id) === String(post.id) || String(item.featuredMediaId) === String(mid)
                          ? { ...item, image: realImg }
                          : item
                      )
                    );
                  }
                  return;
                }
              }
            } catch {}
          }
        })();
      }
    });

    return () => {
      isMounted = false;
    };
  }, []);

  // Compute categories from loaded articles
  const categories = useMemo(() => {
    const set = new Set();
    articles.forEach((a) => {
      if (a.tag) set.add(a.tag);
    });
    return ['All', ...Array.from(set)];
  }, [articles]);

  // Filtered articles for index view (category + instant keyword search)
  const filteredArticles = useMemo(() => {
    let list = articles;
    if (selectedCategory !== 'All') {
      list = list.filter((a) => a.tag?.toLowerCase() === selectedCategory.toLowerCase());
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      list = list.filter(
        (a) =>
          a.title?.toLowerCase().includes(q) ||
          a.excerpt?.toLowerCase().includes(q) ||
          a.tag?.toLowerCase().includes(q)
      );
    }
    return list;
  }, [articles, selectedCategory, searchQuery]);

  // Active article for detail view
  const activeArticle = useMemo(() => {
    if (!slug) return null;
    return articles.find((a) => a.slug === slug || String(a.id) === slug) || null;
  }, [slug, articles]);

  // Synchronize document title
  useEffect(() => {
    if (activeArticle) {
      document.title = `${activeArticle.title} | Xtreme Cardz`;
    } else if (isDetailView) {
      document.title = 'Article | Xtreme Cardz';
    } else {
      document.title = 'Blog & Insights | Xtreme Cardz';
    }
  }, [activeArticle, isDetailView]);

  // Fallback for root slug routes if the slug does not match any article
  if (isRootSlug && loading && !activeArticle && slug) {
    return (
      <div style={{ minHeight: '60vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <p style={{ color: '#888', fontSize: '16px' }}>Loading article...</p>
      </div>
    );
  }

  if (isRootSlug && !loading && !activeArticle && slug) {
    return <HomePage onOpenQuote={onOpenQuote} />;
  }

  // Reading progress tracker
  useEffect(() => {
    if (!isDetailView) return undefined;

    const handleScroll = () => {
      const scrollTop = window.scrollY || document.documentElement.scrollTop;
      const docHeight = document.documentElement.scrollHeight - window.innerHeight;
      if (docHeight <= 0) {
        setScrollProgress(0);
      } else {
        setScrollProgress(Math.min(1, Math.max(0, scrollTop / docHeight)));
      }
    };

    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    window.addEventListener('resize', handleScroll);
    return () => {
      window.removeEventListener('scroll', handleScroll);
      window.removeEventListener('resize', handleScroll);
    };
  }, [isDetailView]);

  return (
    <div className="xc-blog-page">
      <style>{`
        .xc-blog-page {
          background-color: #f7f7f7;
          color: #121212;
          min-height: 100vh;
          width: 100%;
          font-family: var(--font-body);
        }

        /* =========================================
           VIEW 1: ALL ARTICLES (/blog)
           ========================================= */
        .xc-blog-index-section {
          width: 100%;
          padding: 160px 35px 50px;
          display: flex;
          justify-content: center;
          align-items: center;
        }
        .xc-blog-index-container {
          width: 100%;
          max-width: 1200px;
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 50px;
        }
        .xc-blog-index-hero {
          width: 100%;
          display: flex;
          flex-direction: column;
          justify-content: center;
          align-items: center;
          gap: 12px;
        }
        .xc-blog-index-hero h2 {
          font-family: var(--font-heading);
          font-weight: 500;
          font-size: clamp(38px, 6.5vw, 76px);
          line-height: 1.05em;
          letter-spacing: -0.03em;
          color: #131515;
          text-align: center;
          margin: 0;
        }
        .xc-blog-index-hero p {
          font-size: 18px;
          color: #666;
          margin: 0;
          text-align: center;
        }
        .xc-blog-search-wrap {
          position: relative;
          width: 100%;
          max-width: 520px;
          margin-top: 14px;
        }
        .xc-blog-search-input {
          width: 100%;
          padding: 14px 44px 14px 22px;
          border-radius: 999px;
          border: 1px solid #dcdcd8;
          background: #ffffff;
          font-size: 15px;
          color: #121212;
          outline: none;
          box-shadow: 0 2px 8px rgba(0, 0, 0, 0.04);
          transition: border-color 0.2s, box-shadow 0.2s;
          box-sizing: border-box;
        }
        .xc-blog-search-input:focus {
          border-color: #121212;
          box-shadow: 0 4px 14px rgba(0, 0, 0, 0.08);
        }
        .xc-blog-search-clear {
          position: absolute;
          right: 14px;
          top: 50%;
          transform: translateY(-50%);
          background: none;
          border: none;
          font-size: 14px;
          color: #888;
          cursor: pointer;
          padding: 6px;
        }
        .xc-blog-index-content {
          width: 100%;
          display: flex;
          flex-direction: row;
          justify-content: space-between;
          align-items: flex-start;
          gap: 50px;
        }
        .xc-blog-cards-col {
          flex: 1 1 0%;
          min-width: 0;
          width: 100%;
          display: flex;
          flex-direction: column;
          align-items: stretch;
          gap: 30px;
        }
        .xc-blog-card-row {
          width: 100%;
          display: flex;
          flex-direction: row;
          align-items: flex-start;
          justify-content: flex-start;
          gap: 30px;
          text-decoration: none;
          color: inherit;
          cursor: pointer;
          background: #ffffff;
          padding: 24px;
          border-radius: 14px;
          box-shadow: 0 4px 20px rgba(0, 0, 0, 0.04);
          transition: transform 0.3s ease, box-shadow 0.3s ease;
        }
        .xc-blog-card-row:hover {
          transform: translateY(-4px);
          box-shadow: 0 10px 30px rgba(0, 0, 0, 0.08);
        }
        .xc-blog-card-img-wrap {
          flex: 0 0 320px;
          width: 320px;
          aspect-ratio: 16 / 11;
          border-radius: 10px;
          position: relative;
          overflow: hidden;
          background-color: #e5e5e5;
        }
        .xc-blog-card-img {
          width: 100%;
          height: 100%;
          object-fit: cover;
          object-position: center;
          border-radius: 10px;
          display: block;
          transition: transform 0.5s cubic-bezier(0.22, 1, 0.36, 1);
        }
        .xc-blog-card-row:hover .xc-blog-card-img {
          transform: scale(1.06);
        }
        .xc-blog-card-top-bar {
          position: absolute;
          top: 15px;
          left: 0;
          width: 100%;
          padding: 0 15px;
          display: flex;
          flex-direction: row;
          justify-content: space-between;
          align-items: center;
          z-index: 2;
          pointer-events: none;
        }
        .xc-blog-tag-pill {
          background-color: #121212;
          border-radius: 6px;
          padding: 5px 10px;
          display: inline-flex;
          align-items: center;
          justify-content: center;
        }
        .xc-blog-tag-pill span {
          font-family: var(--font-body);
          font-weight: 500;
          font-size: 13px;
          line-height: 1.4em;
          color: #f7f7f7;
        }
        .xc-blog-arrow-box {
          width: 36px;
          height: 36px;
          background-color: #121212;
          border-radius: 7px;
          position: relative;
          display: flex;
          align-items: center;
          justify-content: center;
        }
        .xc-blog-arrow-icon-primary,
        .xc-blog-arrow-icon-secondary {
          width: 14px;
          height: 14px;
          position: absolute;
          transition: transform 0.3s ease, opacity 0.3s ease;
        }
        .xc-blog-arrow-icon-secondary {
          opacity: 0;
          transform: translate(-6px, 6px);
        }
        .xc-blog-card-row:hover .xc-blog-arrow-icon-primary {
          opacity: 0;
          transform: translate(6px, -6px);
        }
        .xc-blog-card-row:hover .xc-blog-arrow-icon-secondary {
          opacity: 1;
          transform: translate(0, 0);
        }
        .xc-blog-card-body {
          flex: 1;
          display: flex;
          flex-direction: column;
          gap: 16px;
          padding-top: 4px;
        }
        .xc-blog-meta-row {
          display: flex;
          align-items: center;
          gap: 12px;
        }
        .xc-blog-meta-item {
          display: flex;
          align-items: center;
          gap: 6px;
          font-size: 13px;
          color: #777;
        }
        .xc-blog-meta-item img {
          width: 14px;
          height: 14px;
          opacity: 0.7;
        }
        .xc-blog-meta-divider {
          width: 1px;
          height: 12px;
          background-color: #ddd;
        }
        .xc-blog-card-text-group h3 {
          font-family: var(--font-heading);
          font-size: 26px;
          line-height: 1.25em;
          margin: 0 0 10px;
          color: #121212;
          transition: color 0.2s ease;
        }
        .xc-blog-card-row:hover .xc-blog-card-text-group h3 {
          color: #722F37;
        }
        .xc-blog-card-text-group p {
          font-size: 15px;
          line-height: 1.6em;
          color: #555;
          margin: 0;
          display: -webkit-box;
          -webkit-line-clamp: 3;
          -webkit-box-orient: vertical;
          overflow: hidden;
        }
        .xc-blog-load-more-btn {
          align-self: center;
          width: auto;
          max-width: fit-content;
          padding: 13px 32px;
          border-radius: 999px;
          background-color: #121212;
          color: #ffffff;
          font-size: 15px;
          font-weight: 500;
          cursor: pointer;
          border: none;
          transition: background-color 0.2s ease, transform 0.2s ease;
          margin-top: 20px;
        }
        .xc-blog-load-more-btn:hover {
          background-color: #722F37;
          transform: scale(1.02);
        }

        /* Sidebar Categories */
        .xc-blog-sidebar {
          width: 280px;
          position: sticky;
          top: 110px;
        }
        .xc-blog-sidebar-inner {
          display: flex;
          flex-direction: column;
          gap: 20px;
          background: #ffffff;
          padding: 28px;
          border-radius: 14px;
          box-shadow: 0 4px 20px rgba(0, 0, 0, 0.04);
        }
        .xc-blog-sidebar-heading-bold {
          font-family: var(--font-heading);
          font-size: 24px;
          margin: 0;
          color: #121212;
        }
        .xc-blog-categories-grid {
          display: flex;
          flex-direction: column;
          gap: 8px;
        }
        .xc-blog-category-btn {
          padding: 10px 14px;
          border-radius: 8px;
          text-decoration: none;
          color: #444;
          font-size: 15px;
          font-weight: 500;
          transition: background-color 0.2s ease, color 0.2s ease;
          display: flex;
          justify-content: space-between;
          align-items: center;
          cursor: pointer;
          background: transparent;
          border: none;
          text-align: left;
        }
        .xc-blog-category-btn:hover,
        .xc-blog-category-btn.active {
          background-color: #f2f2f0;
          color: #722F37;
          font-weight: 600;
        }

        /* =========================================
           VIEW 2: ARTICLE DETAIL (/blog/:slug)
           ========================================= */
        .xc-detail-hero-section {
          width: 100%;
          padding: 160px 35px 40px;
          display: flex;
          justify-content: center;
          align-items: center;
        }
        .xc-detail-hero-container {
          width: 100%;
          max-width: 980px;
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 36px;
        }
        .xc-detail-hero-top {
          width: 100%;
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 20px;
          text-align: center;
        }
        .xc-detail-cat-pill {
          background-color: #121212;
          color: #fff;
          font-size: 13px;
          font-weight: 500;
          padding: 6px 14px;
          border-radius: 999px;
          text-decoration: none;
          display: inline-block;
          transition: background-color 0.2s ease;
        }
        .xc-detail-cat-pill:hover {
          background-color: #722F37;
        }
        .xc-detail-title-group h1 {
          font-family: var(--font-heading);
          font-size: clamp(28px, 5.5vw, 52px);
          line-height: 1.15em;
          letter-spacing: -0.02em;
          color: #121212;
          margin: 10px 0 0;
          text-align: center;
          word-break: break-word;
        }
        .xc-detail-subtitle {
          font-size: 19px;
          line-height: 1.5em;
          color: #555;
          max-width: 760px;
          margin: 0;
          text-align: center;
        }
        .xc-detail-meta-line {
          display: flex;
          align-items: center;
          gap: 16px;
          font-size: 14px;
          color: #777;
        }
        .xc-detail-hero-img-wrap {
          width: 100%;
          max-height: 520px;
          border-radius: 14px;
          overflow: hidden;
          box-shadow: 0 10px 30px rgba(0, 0, 0, 0.08);
        }
        .xc-detail-hero-img-wrap img {
          width: 100%;
          height: 100%;
          max-height: 520px;
          object-fit: cover;
          display: block;
        }

        /* Reading Progress Bar */
        .xc-detail-sticky-bar {
          position: sticky;
          top: 0;
          z-index: 50;
          width: 100%;
          background: rgba(247, 247, 247, 0.95);
          backdrop-filter: blur(16px);
          -webkit-backdrop-filter: blur(16px);
          border-bottom: 1px solid rgba(0, 0, 0, 0.06);
        }
        .xc-detail-sticky-bar-inner {
          max-width: 980px;
          margin: 0 auto;
          padding: 12px 24px;
          font-size: 14px;
          color: #555;
          display: flex;
          justify-content: space-between;
          align-items: center;
        }
        .xc-detail-sticky-bar-inner p {
          margin: 0;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }
        .xc-detail-sticky-progress {
          height: 3px;
          background: #722F37;
          width: 100%;
          transform-origin: 0 50%;
          transition: transform 0.1s linear;
        }

        /* Detail Body & WordPress HTML Content Styling */
        .xc-detail-body-section {
          width: 100%;
          padding: 50px 35px 80px;
          display: flex;
          justify-content: center;
        }
        .xc-detail-body-container {
          width: 100%;
          max-width: 760px;
        }
        .xc-wp-content {
          font-size: 18px;
          line-height: 1.8em;
          color: #222;
        }
        .xc-wp-content p {
          margin: 0 0 24px;
        }
        .xc-wp-content h2 {
          font-family: var(--font-heading);
          font-size: 32px;
          line-height: 1.25em;
          margin: 44px 0 18px;
          color: #121212;
        }
        .xc-wp-content h3 {
          font-family: var(--font-heading);
          font-size: 26px;
          line-height: 1.3em;
          margin: 36px 0 14px;
          color: #121212;
        }
        .xc-wp-content ul,
        .xc-wp-content ol {
          margin: 0 0 24px;
          padding-left: 28px;
        }
        .xc-wp-content li {
          margin-bottom: 10px;
        }
        .xc-wp-content img {
          max-width: 100%;
          height: auto;
          border-radius: 10px;
          margin: 28px 0;
          box-shadow: 0 4px 20px rgba(0, 0, 0, 0.06);
        }
        .xc-wp-content a {
          color: #722F37;
          text-decoration: underline;
          text-underline-offset: 3px;
        }
        .xc-wp-content blockquote {
          border-left: 4px solid #722F37;
          background: #f0f0ed;
          padding: 18px 24px;
          margin: 30px 0;
          border-radius: 0 8px 8px 0;
          font-style: italic;
        }
        .xc-wp-content strong {
          font-weight: 600;
          color: #121212;
        }

        /* Related Articles */
        .xc-detail-related-section {
          width: 100%;
          padding: 60px 35px 100px;
          display: flex;
          justify-content: center;
          border-top: 1px solid #e0e0de;
        }
        .xc-detail-related-container {
          width: 100%;
          max-width: 1200px;
          display: flex;
          flex-direction: column;
          gap: 40px;
        }
        .xc-detail-related-header {
          display: flex;
          justify-content: space-between;
          align-items: flex-end;
        }
        .xc-detail-related-title-bold {
          font-family: var(--font-heading);
          font-size: 38px;
          margin: 0;
        }
        .xc-blog-related-grid {
          display: grid;
          grid-template-columns: repeat(3, 1fr);
          gap: 30px;
        }
        .xc-blog-related-card {
          background: #ffffff;
          border-radius: 12px;
          overflow: hidden;
          text-decoration: none;
          color: inherit;
          box-shadow: 0 4px 16px rgba(0, 0, 0, 0.04);
          transition: transform 0.3s ease, box-shadow 0.3s ease;
          display: flex;
          flex-direction: column;
        }
        .xc-blog-related-card:hover {
          transform: translateY(-4px);
          box-shadow: 0 10px 25px rgba(0, 0, 0, 0.08);
        }
        .xc-blog-related-img-wrap {
          width: 100%;
          aspect-ratio: 16 / 10;
          overflow: hidden;
          background: #e5e5e5;
        }
        .xc-blog-related-img-wrap img {
          width: 100%;
          height: 100%;
          object-fit: cover;
          display: block;
          transition: transform 0.4s ease;
        }
        .xc-blog-related-card:hover .xc-blog-related-img-wrap img {
          transform: scale(1.05);
        }
        .xc-blog-related-body {
          padding: 20px;
          display: flex;
          flex-direction: column;
          gap: 12px;
          flex: 1;
        }
        .xc-blog-related-body h3 {
          font-family: var(--font-heading);
          font-size: 20px;
          line-height: 1.3em;
          margin: 0;
          color: #121212;
        }
        .xc-blog-back-btn {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          padding: 10px 22px;
          border-radius: 999px;
          background: #121212;
          color: #fff;
          text-decoration: none;
          font-size: 14px;
          font-weight: 500;
          transition: background-color 0.2s ease;
        }
        .xc-blog-back-btn:hover {
          background: #722F37;
        }

        /* =========================================
           RESPONSIVE BREAKPOINTS
           ========================================= */

        /* 1. Desktop Half-Screen & Tablet Landscape (<= 1100px) */
        @media (max-width: 1100px) {
          .xc-blog-index-section {
            padding: 130px 24px 50px;
          }
          .xc-blog-index-container {
            gap: 36px;
          }
          .xc-blog-index-content {
            flex-direction: column;
            gap: 32px;
          }
          .xc-blog-sidebar {
            width: 100%;
            position: static;
            order: -1;
          }
          .xc-blog-sidebar-inner {
            padding: 16px 20px;
            gap: 12px;
            background: #ffffff;
            border-radius: 12px;
          }
          .xc-blog-sidebar-heading-bold {
            font-size: 15px;
            font-weight: 600;
            color: #777;
            text-transform: uppercase;
            letter-spacing: 0.04em;
          }
          .xc-blog-categories-grid {
            flex-direction: row;
            flex-wrap: wrap;
            gap: 8px;
          }
          .xc-blog-category-btn {
            padding: 7px 14px;
            border-radius: 999px;
            background: #f3f3f0;
            font-size: 13px;
            white-space: nowrap;
          }
          .xc-blog-category-btn.active {
            background: #121212;
            color: #ffffff;
          }
          .xc-blog-card-row {
            gap: 24px;
            padding: 20px;
          }
          .xc-blog-card-img-wrap {
            flex: 0 0 280px;
            width: 280px;
          }
          .xc-blog-related-grid {
            grid-template-columns: repeat(2, 1fr);
            gap: 20px;
          }
          .xc-detail-hero-section {
            padding: 130px 24px 35px;
          }
        }

        /* 2. Tablet Portrait & Narrow Half-Screen (<= 820px) */
        @media (max-width: 820px) {
          .xc-blog-index-section {
            padding: 120px 20px 40px;
          }
          .xc-blog-card-row {
            flex-direction: column;
            padding: 18px;
            gap: 16px;
          }
          .xc-blog-card-img-wrap {
            width: 100%;
            flex: none;
            aspect-ratio: 16 / 10;
          }
          .xc-blog-card-text-group h3 {
            font-size: 22px;
          }
          .xc-blog-card-text-group p {
            font-size: 14.5px;
            -webkit-line-clamp: 2;
          }
          .xc-detail-body-section {
            padding: 35px 20px 60px;
          }
          .xc-detail-related-section {
            padding: 50px 20px 70px;
          }
          .xc-detail-related-grid {
            grid-template-columns: 1fr;
          }
          .xc-detail-related-header {
            flex-direction: column;
            align-items: flex-start;
            gap: 14px;
          }
        }

        /* 3. Mobile Screens (<= 520px) */
        @media (max-width: 520px) {
          .xc-blog-index-section {
            padding: 100px 14px 36px;
          }
          .xc-blog-index-container {
            gap: 24px;
          }
          .xc-blog-index-hero {
            gap: 8px;
          }
          .xc-blog-index-hero h2 {
            font-size: 34px;
          }
          .xc-blog-index-hero p {
            font-size: 15px;
          }
          .xc-blog-search-wrap {
            margin-top: 8px;
          }
          .xc-blog-search-input {
            padding: 11px 38px 11px 16px;
            font-size: 14px;
          }
          .xc-blog-sidebar-inner {
            padding: 12px 14px;
          }
          .xc-blog-categories-grid {
            gap: 6px;
          }
          .xc-blog-category-btn {
            padding: 6px 12px;
            font-size: 12.5px;
          }
          .xc-blog-card-row {
            padding: 14px;
            gap: 14px;
            border-radius: 12px;
          }
          .xc-blog-card-text-group h3 {
            font-size: 19px;
            margin: 0 0 6px;
          }
          .xc-blog-meta-row {
            gap: 8px;
            font-size: 12px;
          }
          .xc-blog-load-more-btn {
            padding: 11px 24px;
            font-size: 13.5px;
            width: auto;
            max-width: fit-content;
            align-self: center;
          }
          .xc-detail-hero-section {
            padding: 105px 14px 24px;
          }
          .xc-detail-hero-container {
            gap: 22px;
          }
          .xc-detail-hero-top {
            gap: 14px;
          }
          .xc-detail-title-group h1 {
            font-size: 26px;
            line-height: 1.2em;
          }
          .xc-detail-subtitle {
            font-size: 14.5px;
          }
          .xc-detail-meta-line {
            font-size: 12.5px;
            gap: 10px;
          }
          .xc-detail-sticky-bar-inner {
            padding: 8px 14px;
            font-size: 12.5px;
          }
          .xc-detail-sticky-bar-inner p {
            max-width: 58%;
          }
          .xc-detail-body-section {
            padding: 24px 14px 45px;
          }
          .xc-wp-content {
            font-size: 15.5px;
            line-height: 1.65em;
          }
          .xc-wp-content h2 {
            font-size: 22px;
            margin: 28px 0 12px;
          }
          .xc-wp-content h3 {
            font-size: 19px;
            margin: 22px 0 10px;
          }
          .xc-wp-content blockquote {
            padding: 12px 16px;
            margin: 20px 0;
            font-size: 14.5px;
          }
          .xc-detail-related-section {
            padding: 30px 14px 50px;
            gap: 24px;
          }
          .xc-detail-related-title-bold {
            font-size: 25px;
          }
          .xc-blog-related-body {
            padding: 14px;
          }
          .xc-blog-related-body h3 {
            font-size: 17px;
          }
        }
      `}</style>

      {isDetailView && activeArticle ? (
        /* =========================================================
           VIEW 2: ARTICLE DETAIL (/blog/:slug)
           ========================================================= */
        <>
          <section className="xc-detail-hero-section">
            <div className="xc-detail-hero-container">
              <div className="xc-detail-hero-top">
                <Link to="/blog" className="xc-detail-cat-pill">
                  <span>{activeArticle.tag}</span>
                </Link>
                <div className="xc-detail-title-group">
                  <h1>{activeArticle.title}</h1>
                </div>
                {activeArticle.excerpt && (
                  <p className="xc-detail-subtitle">{activeArticle.excerpt}</p>
                )}
                <div className="xc-detail-meta-line">
                  <span>{activeArticle.date}</span>
                  <span>•</span>
                  <span>{activeArticle.readTime}</span>
                </div>
              </div>

              {activeArticle.image && (
                <div className="xc-detail-hero-img-wrap">
                  <img src={activeArticle.image} alt={activeArticle.title} />
                </div>
              )}
            </div>
          </section>

          {/* Sticky Scroll Progress Bar */}
          <div className="xc-detail-sticky-bar">
            <div className="xc-detail-sticky-bar-inner">
              <p>Now reading: {activeArticle.title}</p>
              <Link to="/blog" className="xc-blog-back-btn">
                ← All Articles
              </Link>
            </div>
            <div
              className="xc-detail-sticky-progress"
              style={{ transform: `scaleX(${scrollProgress})` }}
            />
          </div>

          {/* Article Body Content */}
          <section className="xc-detail-body-section">
            <div className="xc-detail-body-container">
              <div
                className="xc-wp-content"
                dangerouslySetInnerHTML={{ __html: activeArticle.content }}
              />
            </div>
          </section>

          {/* Related Articles */}
          <section className="xc-detail-related-section">
            <div className="xc-detail-related-container">
              <div className="xc-detail-related-header">
                <div>
                  <h2 className="xc-detail-related-title-bold">Related Articles</h2>
                  <p style={{ margin: '6px 0 0', color: '#666', fontSize: '15px' }}>
                    Explore more brand identity insights from Xtreme Cardz.
                  </p>
                </div>
                <Link to="/blog" className="xc-blog-back-btn">
                  View all articles
                </Link>
              </div>

              <div className="xc-blog-related-grid">
                {articles
                  .filter((a) => a.slug !== activeArticle.slug)
                  .slice(0, 3)
                  .map((rel) => (
                    <Link
                      key={rel.id}
                      to={`/${rel.slug}`}
                      className="xc-blog-related-card"
                      onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
                    >
                      <div className="xc-blog-related-img-wrap">
                        {rel.image ? (
                          <img
                            src={rel.image}
                            alt={rel.title}
                            onError={(e) => {
                              e.currentTarget.style.display = 'none';
                            }}
                          />
                        ) : (
                          <div
                            style={{
                              width: '100%',
                              height: '100%',
                              background: 'linear-gradient(135deg, #222, #141414)'
                            }}
                          />
                        )}
                      </div>
                      <div className="xc-blog-related-body">
                        <h3>{rel.title}</h3>
                        <span style={{ fontSize: '13px', color: '#888', marginTop: 'auto' }}>
                          {rel.date} • {rel.readTime}
                        </span>
                      </div>
                    </Link>
                  ))}
              </div>
            </div>
          </section>
        </>
      ) : (
        /* =========================================================
           VIEW 1: ALL ARTICLES (/blog)
           ========================================================= */
        <section className="xc-blog-index-section">
          <div className="xc-blog-index-container">
            <div className="xc-blog-index-hero">
              <h2>Xtreme Insights</h2>
              <p>Explore articles, brand guidelines, and identity architecture.</p>
              <div className="xc-blog-search-wrap">
                <input
                  type="text"
                  placeholder="Search articles, topics, materials..."
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setVisibleCount(6);
                  }}
                  className="xc-blog-search-input"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="xc-blog-search-clear"
                    title="Clear search"
                  >
                    ✕
                  </button>
                )}
              </div>
            </div>

            <div className="xc-blog-index-content">
              {/* Left Column: Article Cards */}
              <div className="xc-blog-cards-col">
                {filteredArticles.length === 0 ? (
                  <div style={{ padding: '60px 20px', textAlign: 'center', color: '#666' }}>
                    <p style={{ fontSize: '18px', fontWeight: 500, margin: '0 0 8px' }}>
                      No articles match "{searchQuery}"
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setSearchQuery('');
                        setSelectedCategory('All');
                      }}
                      style={{
                        background: '#121212',
                        color: '#fff',
                        border: 'none',
                        borderRadius: '6px',
                        padding: '8px 16px',
                        cursor: 'pointer',
                        fontSize: '14px',
                        marginTop: '10px'
                      }}
                    >
                      Reset Filter
                    </button>
                  </div>
                ) : (
                  filteredArticles.slice(0, visibleCount).map((article) => (
                    <Link
                      key={article.id}
                      to={`/${article.slug}`}
                      className="xc-blog-card-row"
                      onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
                    >
                      <div className="xc-blog-card-img-wrap">
                        {article.image ? (
                          <img
                            src={article.image}
                            alt={article.title}
                            className="xc-blog-card-img"
                            loading="eager"
                            decoding="async"
                            onError={(e) => {
                              e.currentTarget.style.display = 'none';
                            }}
                          />
                        ) : (
                          <div
                            style={{
                              width: '100%',
                              height: '100%',
                              background: 'linear-gradient(135deg, #222, #141414)'
                            }}
                          />
                        )}
                        <div className="xc-blog-card-top-bar" style={{ justifyContent: 'flex-end' }}>
                        <div className="xc-blog-arrow-box">
                          <img
                            src={ARROW_ICON}
                            alt=""
                            className="xc-blog-arrow-icon-primary"
                          />
                          <img
                            src={ARROW_ICON}
                            alt=""
                            className="xc-blog-arrow-icon-secondary"
                          />
                        </div>
                      </div>
                    </div>

                    <div className="xc-blog-card-body">
                      <div className="xc-blog-meta-row">
                        <div className="xc-blog-meta-item">
                          <img src={DARK_CALENDAR_ICON} alt="" />
                          <span>{article.date}</span>
                        </div>
                        <div className="xc-blog-meta-divider" />
                        <div className="xc-blog-meta-item">
                          <img src={DARK_CLOCK_ICON} alt="" />
                          <span>{article.readTime}</span>
                        </div>
                      </div>

                      <div className="xc-blog-card-text-group">
                        <h3>{article.title}</h3>
                        <p>{article.excerpt}</p>
                      </div>
                    </div>
                  </Link>
                )))}

                {visibleCount < filteredArticles.length && (
                  <button
                    type="button"
                    className="xc-blog-load-more-btn"
                    onClick={() => setVisibleCount((prev) => prev + 6)}
                  >
                    Load More Articles
                  </button>
                )}
              </div>

              {/* Right Column: Sticky Categories */}
              <aside className="xc-blog-sidebar">
                <div className="xc-blog-sidebar-inner">
                  <h3 className="xc-blog-sidebar-heading-bold">Categories</h3>
                  <div className="xc-blog-categories-grid">
                    {categories.map((cat) => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => {
                          setSelectedCategory(cat);
                          setVisibleCount(6);
                        }}
                        className={`xc-blog-category-btn ${selectedCategory === cat ? 'active' : ''}`}
                      >
                        <span>{cat}</span>
                        {selectedCategory === cat && <span>✓</span>}
                      </button>
                    ))}
                  </div>
                </div>
              </aside>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
