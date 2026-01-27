
// Configuration to exclude 'mustache' from the Cloudflare Pages Functions bundle
export const config = {
  bundler: {
    external: ["mustache"]
  }
};
