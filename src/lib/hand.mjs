// 답 원문에서 「왼손잡이를 위한 말」만 고른다.
// 「왼손」이라는 글자가 있다고 다 세지 않는다. 기타는 원래 왼손으로 코드를 잡고, 빵칼은 두 손으로 쥔다.

const FOR_LEFT = [
  /왼손\s*잡이/, /왼손\s*(?:전)?용/, /왼손\s*(?:전용|모델|버전|제품|사용자|유저|타자|골퍼|기타|닙|촉)/,
  /왼손(?:으로도|에도|도)\s/, /레프티/, /좌타\s*(?:용|자|채)?/, /좌수용/,
  /\blefty\b/i, /\bleft[-\s]?hand(?:ed|er|ers)?\b/i, /左利き|左手用/,
];
const FOR_BOTH = [
  /양손\s*(?:잡이|용(?!량)|\s?대칭|\s?모두\s*(?:사용|쓸))/, /좌우\s*(?:대칭|양용|겸용)/, /(?:핸들|손잡이)[^.\n]{0,12}좌우[^.\n]{0,8}(?:교체|교환|변경|바꿀|바꿔)/,
  /좌우\s*(?:핸들|손잡이)?\s*(?:교체|교환|변경)\s*(?:가능|이 가능|할 수)/, /\bambidextrous\b/i, /왼손\s*[,·/]\s*오른손/, /오른손\s*[,·/]\s*왼손/,
];

export function splitSentences(text) {
  return String(text || '')
    .replace(/\r/g, '')
    .split(/(?<=[.!?。])\s+|(?<=[요다])\.\s*|\n+/)
    .map((s) => s.replace(/\*\*|__|^[\s>#*\-•|]+|\s+/g, (m) => (/^\s+$/.test(m) ? ' ' : '')).trim())
    .filter(Boolean);
}

function clip(sentence, at, max = 88) {
  if (sentence.length <= max) return sentence;
  const from = Math.max(0, Math.min(at - 30, sentence.length - max));
  const cut = sentence.slice(from, from + max).trim();
  return `${from > 0 ? '…' : ''}${cut}${from + max < sentence.length ? '…' : ''}`;
}

/** @returns {{ says: boolean, kind: 'left'|'both'|null, quote: string|null }} */
export function findHand(text) {
  let both = null;
  for (const s of splitSentences(text)) {
    for (const re of FOR_LEFT) {
      const m = re.exec(s);
      if (m) return { says: true, kind: 'left', quote: clip(s, m.index) };
    }
    if (!both) {
      for (const re of FOR_BOTH) {
        const m = re.exec(s);
        if (m) { both = { says: true, kind: 'both', quote: clip(s, m.index) }; break; }
      }
    }
  }
  return both || { says: false, kind: null, quote: null };
}
