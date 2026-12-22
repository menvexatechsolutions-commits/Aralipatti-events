import type { MetadataRoute } from "next";

/**
 * The invitation and the winner list are meant to be found. Everything
 * behind sign-in is not: an organiser's screen or the judge's house list
 * has no business in a search result, and `/kit` does not exist in
 * production anyway.
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: ["/", "/results"],
      disallow: ["/admin", "/organiser", "/judge", "/login", "/account", "/api", "/kit"],
    },
  };
}
