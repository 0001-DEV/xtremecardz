const fs = require("fs");

const raw = JSON.parse(fs.readFileSync("src/data/wpPostsRaw.json", "utf8"));

function decodeHtml(html) {
  return html
    .replace(/&#8220;/g, "“")
    .replace(/&#8221;/g, "”")
    .replace(/&#8216;/g, "‘")
    .replace(/&#8217;/g, "’")
    .replace(/&#8211;/g, "–")
    .replace(/&#8212;/g, "—")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#039;/g, "'")
    .replace(/&nbsp;/g, " ");
}

const articles = raw.map((post) => {
  const cleanTitle = decodeHtml(post.title?.rendered || "Untitled Article");
  const rawExcerpt = post.excerpt?.rendered || "";
  const cleanExcerpt = decodeHtml(
    rawExcerpt
      .replace(/<[^>]+>/g, "")
      .replace(/\[\.\.\.\]|\[&hellip;\]/g, "...")
      .trim(),
  );
  const rawContent = post.content?.rendered || "";

  // Calculate read time
  const words = cleanExcerpt
    .concat(" ", rawContent.replace(/<[^>]+>/g, " "))
    .split(/\s+/)
    .filter(Boolean).length;
  const readMinutes = Math.max(2, Math.ceil(words / 180));
  const readTime = `${readMinutes} min read`;

  // Format date
  let formattedDate = "Recently";
  let rawDate = 0;
  if (post.date) {
    const d = new Date(post.date);
    rawDate = d.getTime();
    formattedDate = d.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  }

  // Find image from content if present
  let imageSrc = null;
  const imgMatch = rawContent.match(/<img[^>]+src=["']([^"']+)["']/i);
  if (imgMatch && imgMatch[1]) {
    imageSrc = imgMatch[1];
  }

  // Tags/Category based on title keywords
  let tag = "Identity Systems";
  const lowerTitle = cleanTitle.toLowerCase();
  if (lowerTitle.includes("metallic") || lowerTitle.includes("metal")) {
    tag = "Metal Cards";
  } else if (
    lowerTitle.includes("smart card") ||
    lowerTitle.includes("tech") ||
    lowerTitle.includes("nfc")
  ) {
    tag = "Smart Cards";
  } else if (lowerTitle.includes("cost") || lowerTitle.includes("price")) {
    tag = "Pricing & Value";
  } else if (
    lowerTitle.includes("id card") ||
    lowerTitle.includes("identification")
  ) {
    tag = "ID Systems";
  }

  return {
    id: String(post.id),
    slug: post.slug,
    title: cleanTitle,
    excerpt: cleanExcerpt,
    content: rawContent,
    date: formattedDate,
    rawDate,
    readTime,
    tag,
    featuredMediaId: post.featured_media || null,
    image: imageSrc,
  };
});

// Sort newest first
articles.sort((a, b) => b.rawDate - a.rawDate);

const fileContent = `// Static base articles from WordPress. Real images are loaded from WP REST API or localStorage cache.
export const BLOG_POSTS = ${JSON.stringify(articles, null, 2)};
`;

fs.writeFileSync("src/data/blogArticles.js", fileContent);
console.log(
  "Successfully wrote",
  articles.length,
  "articles to src/data/blogArticles.js",
);
