
export class SecurityError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SecurityError";
  }
}

export function sanitizeText(text: string, maxLength: number = 40000): string {
  if (!text) return "";

  // 1. Length Check
  if (text.length > maxLength) {
    throw new SecurityError(`Payload exceeds maximum length of ${maxLength} chars.`);
  }

  // 2. Normalize Unicode (NFKC) - collapses compatible characters
  let clean = text.normalize('NFKC');

  // 3. Strip Null Bytes and Control Characters (preserve newline/tab)
  clean = clean.replace(/[\x00-\x09\x0B-\x1F\x7F]/g, "");

  // 4. Aggressive HTML/Script Stripping
  // Remove script tags and content
  clean = clean.replace(/<script\b[^>]*>([\s\S]*?)<\/script>/gim, "");
  // Remove iframe tags
  clean = clean.replace(/<iframe\b[^>]*>([\s\S]*?)<\/iframe>/gim, "");
  // Remove style tags
  clean = clean.replace(/<style\b[^>]*>([\s\S]*?)<\/style>/gim, "");
  // Remove generic tags
  clean = clean.replace(/<[^>]+>/g, "");

  // 5. Escape potentially dangerous sequences for AI context
  // Prevent AI system prompt overrides
  clean = clean.replace(/system instruction/gi, "user_text");
  clean = clean.replace(/ignore previous/gi, "user_text");

  return clean.trim();
}

export function sanitizeUrl(url: string): string {
  if (!url) throw new SecurityError("Empty URL");
  
  // Normalize
  let safeUrl = url.trim();
  
  // Block Javascript URI scheme
  if (/^javascript:/i.test(safeUrl)) throw new SecurityError("Javascript URIs not allowed");
  if (/^data:/i.test(safeUrl)) throw new SecurityError("Data URIs not allowed");
  if (/^vbscript:/i.test(safeUrl)) throw new SecurityError("VBScript URIs not allowed");

  if (!/^https?:\/\//i.test(safeUrl)) {
    safeUrl = 'https://' + safeUrl;
  }

  try {
    const parsed = new URL(safeUrl);
    
    // Block dangerous schemes
    if (!['http:', 'https:'].includes(parsed.protocol)) {
      throw new SecurityError("Invalid URL scheme. Only HTTP/HTTPS allowed.");
    }
    
    // Block restricted IPs
    const hostname = parsed.hostname;
    if (hostname === 'localhost' || hostname === '127.0.0.1' || hostname.startsWith('192.168.') || hostname.startsWith('10.') || hostname.includes('::1')) {
      throw new SecurityError("Restricted network segment.");
    }
    
    return parsed.toString();
  } catch (e: any) {
    if (e instanceof SecurityError) throw e;
    throw new SecurityError("Malformed URL");
  }
}

export function validateFile(file: File): void {
  // 1. Size Limit (10MB)
  const MAX_SIZE = 10 * 1024 * 1024;
  if (file.size > MAX_SIZE) {
    throw new SecurityError("File exceeds 10MB size limit.");
  }

  // 2. Name validation
  if (!/^[a-zA-Z0-9._-]+$/.test(file.name)) {
     // Warning only, sanitize in consumption
  }

  // 3. Double Extension Check
  if (/\.[a-z]+\.(exe|bat|cmd|sh|vbs)$/i.test(file.name)) {
      throw new SecurityError("Double extension malware pattern detected.");
  }
}

export function normalizeEntity(name: string): string {
  return sanitizeText(name, 200).toUpperCase();
}
