// 답 원문에서 「왼손잡이를 위한 말」만 고른다.
// 「왼손」이라는 글자가 있다고 다 세지 않는다. 기타는 원래 왼손으로 코드를 잡고, 빵칼은 두 손으로 쥔다.
// 왼손용이 없다고 말한 것도 센다. 왼손잡이가 알아야 할 것을 말해 주었기 때문이다.

const FOR_LEFT = [
  /왼손\s*잡이/,
  /왼손\s*(?:전용|용(?!량)|모델|버전|제품|사용자|유저|골퍼|필기자|연주자|플레이어|셰프|닙|촉|지원)/,
  /왼손\s*기타(?!\s*(?:코드|운지|연습|주법))/,
  /왼손으로\s*(?:쓰|글씨|필기|사용)/, /왼손에\s*(?:맞춘|맞춰|맞게|맞는)/, /왼손\s*쓰는/, /왼손이\s*(?:주손|편)/,
  /레프티/, /좌타\s*(?:용|채|헤드|골퍼|모델|클럽|드라이버)/, /좌수\s*(?:용|모델|골퍼)/, /좌완\s*골퍼/,
  /(?<![A-Za-z])LH\s*(?:모델|버전|닙|촉|용|타입|옵션)/,
  /\blefty\b/i, /\bleft[-\s]?hand(?:ed|er|ers)?\b/i, /左利き|左手用/,
];
const FOR_BOTH = [
  /양손\s*(?:잡이(?!\s*(?:냄비|팬|웍|솥))|겸용|모두\s*(?:사용|쓸)|사용이?\s*가능)/,
  /양손용(?!량)(?!\s*(?:손잡이|냄비|팬|웍|칼|식도|중식도))/,
  /좌우\s*(?:양용|겸용)/,
  /좌우\s*대칭.{0,30}(?:어느\s*손|양손|손\s*구분|왼손)/, /(?:어느\s*손|양손|왼손).{0,30}좌우\s*대칭/,
  /어느\s*(?:쪽\s*)?손(?:으로든|으로도|으로나|이든|에나|에도)/,
  /(?:왼손과\s*오른손|오른손과\s*왼손|왼손\s*,?\s*오른손|오른손\s*,?\s*왼손)\s*(?:모두|다\s|겸용|잡이|어디)/,
  /(?:핸들|손잡이)(?!\s*(?:길이|노브))[^.\n]{0,14}(?:좌우|왼쪽이나\s*오른쪽|왼쪽과\s*오른쪽)(?!\s*(?:균형|흔들림|유격))[^.\n]{0,14}(?:교체|교환|변경|전환|바꿀|바꿔|모두|장착)/,
  /좌우\s*(?:어느\s*쪽에도\s*)?(?:핸들|손잡이)[^.\n]{0,8}(?:교체|교환|변경|전환|장착|바꿀|바꿔)/, /좌우\s*(?:교체|교환|전환)(?:가|이)?\s*가능/,
  /좌핸들(?:로|\s*우핸들|\s*,\s*우핸들|\s*전환|\s*변경)/, /\bambidextrous\b/i,
];

export function splitSentences(text) {
  return String(text || '')
    .replace(/\s*[([]출처[^)\]]*[)\]]/g, '')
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
  for (const raw of splitSentences(text)) {
    const s = raw, flat = raw.replace(/좌\s*[/,·]\s*우(?!핸들)/g, '좌우');
    for (const re of FOR_LEFT) {
      const m = re.exec(s);
      if (m) return { says: true, kind: 'left', quote: clip(s, m.index) };
    }
    if (!both) {
      for (const re of FOR_BOTH) {
        const m = re.exec(flat);
        if (m) { both = { says: true, kind: 'both', quote: clip(s, m.index) }; break; }
      }
    }
  }
  return both || { says: false, kind: null, quote: null };
}
