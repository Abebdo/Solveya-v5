
export interface ZeroDayReport {
  isZeroDay: boolean;
  riskScore: number;
  indicators: string[];
}

export function detectZeroDay(input: string, type: 'text' | 'url' | 'binary' | 'metadata'): ZeroDayReport {
  const indicators: string[] = [];
  let riskScore = 0;

  // 1. Entropy Analysis (Heuristic for encrypted/packed data or obfuscation)
  if (type === 'text' || type === 'url') {
    const entropy = calculateEntropy(input);
    // Normal text ~3-4. Random/Encrypted > 5.5
    if (entropy > 5.8) {
      indicators.push(`High entropy detected (${entropy.toFixed(2)}). Possible obfuscated payload.`);
      riskScore += 40;
    }
  }

  // 2. Rare Opcode / Pattern Heuristics
  const rarePatterns = [
    { regex: /\\x[0-9a-f]{2}\\x[0-9a-f]{2}\\x[0-9a-f]{2}/gi, name: "Shellcode Hex Pattern", weight: 50 },
    { regex: /powershell.*-e.*[a-zA-Z0-9=]{20,}/gi, name: "Encoded PowerShell Execution", weight: 80 },
    { regex: /eval\(base64_decode/gi, name: "PHP Obfuscation", weight: 70 },
    { regex: /(?:CreateObject|WScript\.Shell)/gi, name: "Windows Scripting Host Invocation", weight: 60 }
  ];

  for (const pattern of rarePatterns) {
    if (pattern.regex.test(input)) {
      indicators.push(pattern.name);
      riskScore += pattern.weight;
    }
  }

  // 3. Punycode & Homograph Attacks (URL specific)
  if (type === 'url') {
    if (input.includes('xn--')) {
      indicators.push("Punycode domain detected (potential homograph attack).");
      riskScore += 30;
    }
    // Deep URL hex encoding check
    if ((input.match(/%/g) || []).length > 10) {
      indicators.push("Heavy URL encoding detected.");
      riskScore += 20;
    }
  }

  // 4. Timestamp Irregularities (Simulation)
  // Real implementation would compare file headers or metadata timestamps
  // if (metadata.modified > Date.now()) ...

  return {
    isZeroDay: riskScore > 50,
    riskScore: Math.min(riskScore, 100),
    indicators
  };
}

function calculateEntropy(str: string): number {
  const len = str.length;
  const frequencies = new Map<string, number>();
  for (let i = 0; i < len; i++) {
    const char = str[i];
    frequencies.set(char, (frequencies.get(char) || 0) + 1);
  }
  
  let entropy = 0;
  for (const count of frequencies.values()) {
    const p = count / len;
    entropy -= p * Math.log2(p);
  }
  return entropy;
}
