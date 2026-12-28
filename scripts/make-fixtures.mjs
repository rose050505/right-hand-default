// 가짜 응답. API 문서의 응답 꼴만 흉내 낸 것이고 숫자와 문장은 모두 지어냈다.
// 진짜와 헷갈리지 않게 측정 주를 2000년으로 두고, 이 자료로 만든 쪽마다 「시험 화면」 띠를 단다.
import { writeFile, readFile, mkdir } from 'node:fs/promises';
import { slim } from '../src/lib/genrank.mjs';
const root = new URL('../', import.meta.url);
const tools = JSON.parse(await readFile(new URL('data/tools.json', root), 'utf8'));
const models = ['ChatGPT', '네이버 AI 브리핑', 'Claude', 'Gemini', '구글 AI 개요', '네이버 AI탭'].map((name, i) => ({ model_id: `fake/model-${i + 1}`, name, provider: 'fake', weight: 0, web_search: true, collection: 'api' }));
const N = {
  'fountain-pen': ['파이롯트 카쿠노', '플래티넘 프레피', '라미 사파리', '트위스비 에코', '진하오 82'],
  'acoustic-guitar': ['Cort AD810', 'Yamaha F310', '고퍼우드 G110', '콜트 어스 100', '헥스 F100'],
  'golf-driver': ['테일러메이드 Qi4D', '핑 G440 K', '캘러웨이 퀀텀 맥스', '코브라 OPTM', '스릭슨 ZXi Max'],
  'vertical-mouse': ['로지텍 Lift', '로지텍 MX Vertical', '삼성 SM-M1300', '스마텍 STM-V1000', '앱코 WEM60'],
  'kitchen-knife': ['즈윌링', 'Global', '휘스토프', '슌', 'Victorinox'],
  'spinning-reel': ['시마노 세도나', '시마노 나스키', '다이와 레가리스 LT', '시마노 울테그라', '가짜 상표 릴'],
};
const says = { 0: { 'vertical-mouse': [0, 2], 'spinning-reel': [4] }, 1: { 'vertical-mouse': [1] } };
await mkdir(new URL('fixtures/weeks/', root), { recursive: true });
for (const [w, week] of ['2000-01-09', '2000-01-02'].entries()) {
  const out = { week, fake: true, source: '가짜 응답', tools: {} };
  for (const t of tools) {
    const names = N[t.id];
    const body = {
      _fake: true,
      question: { id: `fake-${t.id}`, slug: t.slug, text: `${t.label} 추천해 줘 (가짜 질문)`, status: 'active', intent: 'best', categories: ['fake'] },
      week_start: week, methodology_version: 'fake', models,
      responses: models.map((m, i) => {
        const pick = names.filter((_, k) => (k * 3 + i + w) % 5 < 3);
        const left = says[w][t.id]?.includes(i);
        const empty = t.id === 'golf-driver' && i === 5;
        return { model_id: m.model_id, measured_at: `${week}T03:00:00Z`, week_start: week, route: 'direct', search_location: null,
          response_text: empty ? '' : `가짜 답입니다. ${pick.join(', ')} 순으로 적었습니다. ${left ? '왼손잡이라면 왼손용이 따로 있는지 보세요.' : '값과 무게를 견주어 고르세요.'}`,
          entities: empty ? [] : pick.map((n, k) => ({ id: `fake-${n}`, slug: `fake-${n}`, name: n, rank: k + 1, role: 'answer' })), citations: [], status: empty ? 'empty' : 'ok' };
      }),
      cells_4w: { from_week: week, to_week: week, cells: [] }, entities: [], meta: { generated_at: `${week}T03:00:00Z` },
    };
    if (w === 0) await writeFile(new URL(`fixtures/${t.id}.results.json`, root), JSON.stringify(body, null, 1) + '\n');
    out.tools[t.id] = slim(body);
  }
  await writeFile(new URL(`fixtures/weeks/${week}.json`, root), JSON.stringify(out, null, 1) + '\n');
}
console.log('가짜 응답을 fixtures/ 에 만들었습니다.');
