
import { getGeoIntel, getInfraIntel } from '../utils/intel';

export interface IOCData {
  domains: string[];
  ips: string[];
  emails: string[];
  hashes: string[];
  geo: any[];
  asn: string[];
  provider: string[];
  ages: number[];
}

export function extractIOCs(input: string): IOCData {
  const ioc: IOCData = {
    domains: [],
    ips: [],
    emails: [],
    hashes: [],
    geo: [],
    asn: [],
    provider: [],
    ages: []
  };

  // Regex Patterns
  const ipv4Regex = /\b(?:\d{1,3}\.){3}\d{1,3}\b/g;
  const domainRegex = /\b(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z0-9][a-z0-9-]{0,61}[a-z0-9]\b/gi;
  const emailRegex = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}\b/g;
  const hashRegex = /\b[a-fA-F0-9]{32,64}\b/g; // MD5/SHA256

  // Extraction
  ioc.ips = [...new Set(input.match(ipv4Regex) || [])];
  ioc.domains = [...new Set((input.match(domainRegex) || [] as string[]).filter(d => !d.match(ipv4Regex)))]; // Exclude IPs matched as domains
  ioc.emails = [...new Set(input.match(emailRegex) || [])];
  ioc.hashes = [...new Set(input.match(hashRegex) || [])];

  // Enrichment (Simulated based on Phase 7 Intel Utils)
  // For domains/IPs, we fetch Geo/Infra data
  const artifacts = [...ioc.domains, ...ioc.ips];
  
  artifacts.slice(0, 5).forEach(artifact => {
    const geo = getGeoIntel(artifact);
    const infra = getInfraIntel(artifact);

    if (geo.country !== 'Unknown') ioc.geo.push(geo);
    if (infra.asn) ioc.asn.push(infra.asn);
    if (infra.provider) ioc.provider.push(infra.provider);
    if (infra.dns_age_days) ioc.ages.push(infra.dns_age_days);
  });

  return ioc;
}