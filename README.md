# 오른손 기준

AI가 추천한 물건이 왼손에도 맞는지, 왼손용의 정확한 이름까지 찾아 주는 웹입니다.

왼손잡이가 만년필이나 마우스를 사기 전날 밤에 엽니다. 물건을 누르면 AI 서비스 여섯 곳의 답 가운데 왼손을 말한 답이 몇 개인지 나오고, 답에 나온 이름 중 왼손으로 살 수 있는 모델명을 확인한 곳과 함께 줍니다. 이름을 복사하거나, 바로 찾거나, 가게에 물어볼 말을 가져가면 됩니다.

출처: [GenRank.com](https://www.genrank.com/ko-kr)

## 쓰는 GenRank.com API

- `GET /api/v2/runs?language=ko&scope=national`: 새 측정 주가 끝났는지 봅니다. (`scripts/fetch.mjs`)
- `GET /api/v2/questions/{slug}/results?language=ko&week=`: 질문 여섯 개의 AI 답 원문과 이름을 읽습니다. (`scripts/fetch.mjs`, `src/lib/genrank.mjs`)

질문은 `data/tools.json` 에 있습니다. 읽은 답은 그 자리에서 왼손 이야기가 있는지만 보고 전문은 버립니다. 저장하는 것은 짧은 인용 한 문장, 이름, 순서입니다. 한 주에 7번쯤 부르고, 처음 한 번은 지난 세 주까지 25번 부릅니다.

## 실행

Node 20 이상이면 됩니다. 설치할 패키지가 없습니다.

```bash
npm test
```

```bash
GENRANK_API_KEY=grk_... npm run fetch
```

```bash
npm run build && npm run serve
```

키가 없으면 가짜 응답으로 화면만 볼 수 있습니다. 모든 페이지 위에 가짜라는 띠가 붙고 측정 주가 2000년으로 나옵니다. 진짜 자료가 없으면 `npm run build` 는 멈춥니다.

```bash
npm run build:fake && npm run serve
```

## 배포

`.github/workflows/weekly.yml` 이 월요일과 화요일에 새 주 자료를 받아 GitHub Pages 에 올립니다. 저장소 Settings 의 Secrets 에 `GENRANK_API_KEY` 를 넣고 Pages 의 Source 를 GitHub Actions 로 바꾸면 됩니다. 키는 서버 쪽 작업에서만 읽고 화면과 저장소에는 없습니다. 자료를 받지 못한 주에는 지난 주 자료를 보여 주고 그렇다고 화면에 적습니다.

## 왼손 이야기를 세는 법

`src/lib/hand.mjs` 에 있습니다. 왼손용, 왼손잡이라면, 좌우 교체 같은 말만 셉니다. 글자만 보면 틀리는 예를 시험에 넣어 두었습니다.

- 세지 않음: 왼손으로 코드를 잡고 (기타는 원래 그렇습니다)
- 세지 않음: 빵칼의 양손 그립감 (두 손으로 쥔다는 말입니다)
- 셈: 왼손잡이라면 Lift 왼손용도 있어요

## 왼손용이 있는지 확인한 표

`data/hands.json` 입니다. GenRank.com 자료가 아니라 제조사와 판매처 페이지를 열어 따로 모았습니다. 이름마다 확인한 주소와 날짜가 있습니다. 찾지 못한 것은 없다고 하지 않고 `unknown` 으로 둡니다. 틀린 곳이나 새 이름은 이슈로 알려 주세요. 확인한 주소를 함께 적어 주시면 됩니다.

## 엄지로 손을 맞히는 법

`src/lib/swipe.mjs` 입니다. 엄지는 손바닥 아래 관절을 축으로 돌기 때문에 그은 선이 호가 됩니다. 선에 원을 맞춰 축이 오른쪽에 있으면 오른손, 왼쪽에 있으면 왼손으로 봅니다. 곧거나 애매하면 맞히지 않고 물어봅니다. 자동 시험은 흉내 낸 선으로 한 것이라 사람 손의 정확도가 아닙니다. 사람으로 재는 페이지는 `/handtest/` 입니다. 선은 브라우저 밖으로 나가지 않습니다.

## 한계

- 질문 하나에 답이 여섯 개라 한 주 숫자는 흔들립니다. 그래서 네 주를 함께 보여 줍니다.
- 질문에 왼손이라는 말이 없었습니다. AI가 모른다는 뜻이 아니라, 묻지 않으면 말해 주지 않는다는 뜻입니다.
- AI가 부른 이름은 품질이나 판매 순위가 아닙니다.

## 만든 과정

AI 코딩 도구 Claude Code 로 주제 조사, 코드, 시험, 화면, 왼손용 확인표의 초안을 만들었습니다. 사람이 한 일은 제출 전에 여기에 적습니다.

글꼴 [Pretendard](https://github.com/orioncactus/pretendard) (SIL OFL 1.1). 물건 그림은 이 저장소에서 직접 그린 SVG 입니다. 코드는 MIT 입니다.
