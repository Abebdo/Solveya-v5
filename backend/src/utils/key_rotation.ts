
const KEY_TTL = 21600000; // 6 hours

async function derive(secret: string, slot: number) {
    const enc = new TextEncoder();
    return crypto.subtle.importKey(
        'raw', 
        enc.encode(`${secret}::${slot}`), 
        { name: 'HMAC', hash: 'SHA-256' }, 
        false, 
        ['sign', 'verify']
    );
}

async function verify(secret: string, slot: number, signature: string, payload: string) {
    const key = await derive(secret, slot);
    const sigBuf = new Uint8Array(signature.match(/[\da-f]{2}/gi)?.map(h => parseInt(h, 16)) || []);
    return crypto.subtle.verify('HMAC', key, sigBuf, new TextEncoder().encode(payload));
}

export async function validateWithRotation(signature: string, payload: string, env: any): Promise<boolean> {
    const now = Date.now();
    const currentSlot = Math.floor(now / KEY_TTL);
    
    // 1. Try Current Key
    if (await verify(env.SIGNING_SECRET || "dev-secret", currentSlot, signature, payload)) return true;
    
    // 2. Try Previous Key (Grace Period)
    if (await verify(env.SIGNING_SECRET || "dev-secret", currentSlot - 1, signature, payload)) return true;
    
    return false;
}
