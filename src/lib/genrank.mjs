// GenRank.com API v2 읽기. 키는 환경변수에서만 읽고 어디에도 적지 않는다.
import { findHand } from './hand.mjs';

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

export class GenRankError extends Error {
  constructor(message, { status, code } = {}) { super(message); this.status = status; this.code = code; }
}

export function client({ key, base = 'https://www.genrank.com/api/v2', fetchImpl = fetch, sleep = wait, timeoutMs = 20000, maxWaitSec = 90, gapMs = 6500 } = {}) {
  if (!key) throw new GenRankError('GENRANK_API_KEY 가 없습니다. .env.example 을 보세요.', { code: 'NO_KEY' });
  let last = 0;
  return async function get(path, params = {}) {
    const url = new URL(base + path);
    for (const [k, v] of Object.entries({ language: 'ko', ...params })) if (v != null) url.searchParams.set(k, v);
    for (let attempt = 1; ; attempt++) {
      const gap = last + gapMs - Date.now();
      if (gap > 0) await sleep(gap);
      last = Date.now();
      let res;
      try {
        res = await fetchImpl(url, { headers: { Authorization: `Bearer ${key}` }, signal: AbortSignal.timeout(timeoutMs) });
      } catch (e) {
        if (attempt >= 3) throw new GenRankError(`응답을 받지 못했습니다 (${path})`, { code: 'NETWORK' });
        await sleep(1500 * attempt);
        continue;
      }
      if (res.ok) {
        const body = await res.json();
        return { body, stale: res.headers.get('x-genrank-stale'), left: { day: res.headers.get('x-quota-remaining'), month: res.headers.get('x-quota-month-remaining'), perDay: res.headers.get('x-quota-limit'), perMinute: res.headers.get('x-ratelimit-limit') } };
      }
      const err = await res.json().catch(() => ({}));
      const after = Number(res.headers.get('retry-after') || err.retry_after_seconds || 0);
      // 하루나 한 달 몫을 다 쓴 것은 기다려도 소용없다.
      const retry = (res.status === 429 && err.code !== 'QUOTA_EXCEEDED') || res.status === 503;
      if (!retry || attempt >= 4 || after > maxWaitSec) throw new GenRankError(err.error || `HTTP ${res.status}`, { status: res.status, code: err.code });
      await sleep((after || 5 * attempt) * 1000);
    }
  };
}

// API 는 모델 이름을 주고, GenRank.com 화면은 서비스 이름을 쓴다. 사람이 아는 쪽으로 적는다.
const SERVICE = [[/^openai\//, 'ChatGPT'], [/^anthropic\//, 'Claude'], [/^google\//, 'Gemini'], [/google-ai/, '구글 AI 개요'], [/naver-ai-(?:b|overview)/, '네이버 AI 브리핑'], [/naver-ai-(?:m|t)/, '네이버 AI탭']];
export const service = (id, name) => SERVICE.find(([re]) => re.test(id))?.[1] || name || id;

/** 응답 전문은 남기지 않는다. 우리가 센 것과 짧은 인용, 이름만 남긴다. */
export function slim(body) {
  const names = new Map((body.models || []).map((m) => [m.model_id, m.name]));
  const weight = new Map((body.models || []).map((m) => [m.model_id, m.weight]));
  return {
    slug: body.question.slug,
    text: body.question.text,
    category: body.question.categories?.[0] || null,
    week: body.week_start,
    answers: [...(body.responses || [])].sort((a, b) => (weight.get(b.model_id) || 0) - (weight.get(a.model_id) || 0)).map((r) => {
      const ok = r.status !== 'empty' && r.status !== 'failed' && !!r.response_text;
      const h = ok ? findHand(r.response_text) : { says: false, kind: null, quote: null };
      return {
        model: service(r.model_id, names.get(r.model_id)),
        ok,
        says: h.says,
        kind: h.kind,
        quote: h.quote,
        names: (r.entities || []).filter((e) => !e.role || e.role === 'answer').map((e) => ({ name: e.name, slug: e.slug, rank: e.rank })),
      };
    }),
  };
}
