// Injects schema.org JSON-LD so Google can show star ratings (rich snippets)
// in search results and Shopping. Emitted once per product.
import type { Review, ReviewSummary } from "./api.ts";

export function injectProductSchema(
  productName: string,
  summary: ReviewSummary,
  reviews: Review[],
) {
  if (!productName || !summary.total) return;
  if (document.getElementById("rv-jsonld")) return;

  const data = {
    "@context": "https://schema.org/",
    "@type": "Product",
    name: productName,
    aggregateRating: {
      "@type": "AggregateRating",
      ratingValue: summary.average.toFixed(1),
      reviewCount: summary.total,
      bestRating: 5,
      worstRating: 1,
    },
    review: reviews.slice(0, 20).map((r) => ({
      "@type": "Review",
      reviewRating: {
        "@type": "Rating",
        ratingValue: r.rating,
        bestRating: 5,
        worstRating: 1,
      },
      author: { "@type": "Person", name: r.author_name },
      datePublished: r.created_at?.slice(0, 10),
      name: r.title || undefined,
      reviewBody: r.body || undefined,
    })),
  };

  const script = document.createElement("script");
  script.type = "application/ld+json";
  script.id = "rv-jsonld";
  script.textContent = JSON.stringify(data);
  document.head.appendChild(script);
}
