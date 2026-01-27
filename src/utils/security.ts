// --- FRONTEND SECURITY UTILS ---

export const generateBrowserFingerprint = async () => {
    const ua = navigator.userAgent;
    const lang = navigator.language;
    const raw = `${ua}|${lang}`;
    const encoder = new TextEncoder();
    const data = encoder.encode(raw);
    const hash = await crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(hash)).map(b => b.toString(16).padStart(2, '0')).join('').substring(0, 32);
};

const CLIENT_SECRET = "SOLVEYA_CLIENT_V1_PUBLIC";
export const signPayload = async (fingerprint: string, timestamp: string) => {
    const encoder = new TextEncoder();
    const key = await crypto.subtle.importKey(
        'raw', encoder.encode(CLIENT_SECRET), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']
    );
    const payload = `${fingerprint}.${timestamp}`;
    const signature = await crypto.subtle.sign('HMAC', key, encoder.encode(payload));
    return Array.from(new Uint8Array(signature)).map(b => b.toString(16).padStart(2, '0')).join('');
};

export const getSecurityHeaders = async () => {
    const fp = await generateBrowserFingerprint();
    const ts = Date.now().toString();
    const sig = await signPayload(fp, ts);
    const nonce = Math.random().toString(36).substring(2);
    return {
        'X-SOLVEYA-SESSION': 'client-session-v1',
        'X-SOLVEYA-FP': fp,
        'X-SOLVEYA-TS': ts,
        'X-SOLVEYA-SIGN': sig,
        'X-SOLVEYA-NONCE': nonce
    };
};
