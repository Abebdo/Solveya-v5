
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
