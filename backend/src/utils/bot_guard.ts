
export interface BotStatus {
  isBot: boolean;
  score: number;
  action: 'allow' | 'throttle' | 'block' | 'challenge';
}

export function checkBotStatus(request: Request): BotStatus {
  // Cloudflare populates 'cf-bot-score' (1-99). < 30 is likely automated.
  const scoreHeader = request.headers.get('cf-bot-score');
  const score = scoreHeader ? parseInt(scoreHeader) : 99; // Default to human if missing in dev

  let action: BotStatus['action'] = 'allow';

  if (score < 10) {
      action = 'block';
  } else if (score < 30) {
      action = 'throttle'; // Or challenge
  }

  return {
      isBot: score < 30,
      score,
      action
  };
}
