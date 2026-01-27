
// Removed @cloudflare/ai import to rely on native worker binding and avoid dependency issues
// import { Ai } from '@cloudflare/ai';

export interface Env {
  AI: any;
  SUPABASE_URL?: string;
  SUPABASE_ANON_KEY?: string;
}

// Polyfill for Cloudflare PagesFunction type if not available globally
export type PagesFunction<T = any> = (context: {
  request: Request;
  env: T;
  params: Record<string, any>;
  waitUntil: (promise: Promise<any>) => void;
  next: (input?: Request | string, init?: RequestInit) => Promise<Response>;
  data: Record<string, any>;
}) => Response | Promise<Response>;

export const headers = {
  'Content-Type': 'application/json',
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};

export function createResponse(data: any, status = 200) {
  return new Response(JSON.stringify(data), { status, headers });
}

export function createError(message: string, status = 400) {
  return new Response(JSON.stringify({ error: message }), { status, headers });
}

/**
 * Run inference using Cloudflare Workers AI (Native Binding)
 */
export async function runLLM(env: Env, systemPrompt: string, userPrompt: string) {
  if (!env.AI) {
    console.warn("AI binding not found. Returning mock response.");
    return null;
  }
  
  try {
    // Using native env.AI.run directly instead of the class wrapper
    // This resolves dependency issues with 'mustache' and uses the latest binding format
    const response = await env.AI.run('@cf/meta/llama-3.1-8b-instruct', {
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt }
      ],
      stream: false,
      max_tokens: 1024,
      temperature: 0.3 // Low temperature for analytical consistency
    });

    // The native binding returns the result directly or in a 'response' property depending on the model/binding version.
    // Usually for text generation it returns { response: string } or similar.
    // We handle both cases to be safe.
    return (response as any).response || response;
  } catch (error) {
    console.error("AI Inference Error:", error);
    return null;
  }
}

/**
 * Perform DNS lookup via Cloudflare DNS over HTTPS
 */
export async function dnsLookup(name: string, type: string = 'A') {
  try {
    const res = await fetch(`https://cloudflare-dns.com/dns-query?name=${name}&type=${type}`, {
      headers: { 'Accept': 'application/dns-json' }
    });
    const data: any = await res.json();
    return data.Answer || [];
  } catch (e) {
    console.error(`DNS Lookup failed for ${name} (${type})`, e);
    return [];
  }
}

/**
 * Fetch RDAP data for domain registration info
 */
export async function rdapLookup(domain: string) {
  try {
    // Using rdap.org as a redirector to the authoritative server
    const res = await fetch(`https://rdap.org/domain/${domain}`);
    if (!res.ok) return null;
    return await res.json();
  } catch (e) {
    console.error(`RDAP Lookup failed for ${domain}`, e);
    return null;
  }
}

/**
 * Calculate SHA-256 hash of a file buffer (Web Crypto API)
 */
export async function calculateHash(buffer: ArrayBuffer): Promise<string> {
  const hashBuffer = await crypto.subtle.digest('SHA-256', buffer);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
}

/**
 * Basic Sanitization
 */
export function sanitizeText(text: string): string {
  return text.replace(/<[^>]*>?/gm, '').trim().slice(0, 5000); // Limit length
}
