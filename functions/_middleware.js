// Configuration to exclude 'mustache' from the Cloudflare Pages Functions bundle
export const onRequest = [];

export const config = {
  bundler: {
    external: ["mustache"]
  }
};
