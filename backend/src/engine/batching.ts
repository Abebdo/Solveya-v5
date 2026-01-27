
// In a Cloudflare Worker environment, true batching across requests requires Queues or Durable Objects.
// This utility is designed for bulk endpoint processing or internal fan-out.

export async function processBatch<T, R>(
  items: T[], 
  processor: (item: T) => Promise<R>,
  concurrency: number = 3
): Promise<R[]> {
  const results: R[] = [];
  const errors: any[] = [];

  // Chunk array
  for (let i = 0; i < items.length; i += concurrency) {
    const chunk = items.slice(i, i + concurrency);
    
    // Process chunk in parallel
    const promises = chunk.map(async (item) => {
        try {
            return await processor(item);
        } catch (e) {
            console.error("Batch Item Error", e);
            return null; // or error object
        }
    });

    const chunkResults = await Promise.all(promises);
    chunkResults.forEach(r => {
        if(r) results.push(r);
    });
  }

  return results;
}

// Optimized queue wrapper if binding exists
export async function enqueueAnalysis(env: any, payload: any) {
    if (env.ANALYSIS_QUEUE) {
        await env.ANALYSIS_QUEUE.send(payload);
        return { queued: true };
    }
    return { queued: false };
}
