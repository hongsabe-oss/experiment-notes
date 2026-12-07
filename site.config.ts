/**
 * 사이트 전역 설정 — 이름·도메인이 정해지면(Q1) 이 파일만 고친다.
 * 설계서 1장(정보구조·URL), 2장(콘텐츠 모델)과 짝을 이룬다.
 */
export const SITE = {
  name: '4wave', // 제3의 물결 다음, 제4의 물결 (ADR-009)
  domain: '4wave.dev',
  author: '물결 세는 등대지기',
  /** 사이트 설명(메타 태그·RSS) */
  description: 'AI·IT 지식과 실험을 기록하는 개인 연구 노트',
  defaultLang: 'ko',
  /** 글 날짜를 읽는 시간대 */
  timezone: 'Asia/Seoul',
  langs: ['ko', 'en'] as const,
  /** 화면에는 기능 이름으로 보인다(R6). 내부 키는 대상 이름. */
  readers: {
    original: { label: '기본', short: '원문' },
    beginner: { label: '차근차근 쉽게', short: '쉽게' },
    seniors: { label: '글자 크게·쉽게', short: '크게·쉽게' },
    kids: { label: '어린이용', short: '어린이' },
  },
  pageSize: 20,
  /** 에이전트 묶음 커밋 시각(KST). FR-INGEST-03 */
  agentBatchTimesKst: ['08:30', '18:30'],
  agentDailyCap: 10,
  contentLicense: 'CC BY 4.0',
  codeLicense: 'MIT',
} as const;

export type Lang = (typeof SITE.langs)[number];
export type Reader = keyof typeof SITE.readers;
