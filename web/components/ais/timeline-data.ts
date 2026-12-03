import type { Locale } from '@/lib/site'

export type TimelineLocale = Locale

export type TimelineModel = {
  name: string
  date: string
  summary?: Partial<Record<TimelineLocale, string>>
}

export type TimelineVendor = {
  name: string
  nameZh: string
  color: string
  models: readonly TimelineModel[]
}

export const TIMELINE_RANGE = {
  start: '2022-10-01',
  end: '2026-06-30',
  years: [2023, 2024, 2025],
} as const

/**
 * Presentation data is kept outside the React component so release facts can
 * be reviewed or generated independently from the timeline interaction code.
 */
export const AI_TIMELINE_VENDORS = [
  {
    name: 'OpenAI',
    nameZh: 'OpenAI',
    color: '#10a37f',
    models: [
      {
        name: 'GPT-4',
        date: '2023-02-14',
        summary: {
          en: 'Multimodal reasoning breakthrough',
          zh: '多模态推理能力的重要进展',
        },
      },
      { name: 'GPT-4 Turbo', date: '2023-05-13' },
      { name: 'GPT-4o', date: '2023-08-15' },
      { name: 'GPT-4o mini', date: '2023-11-06' },
      { name: 'o1-preview', date: '2024-02-15' },
      { name: 'o1', date: '2024-05-13' },
      { name: 'o1-pro', date: '2024-08-12' },
      { name: 'o3', date: '2024-08-12' },
      { name: 'o3-mini', date: '2024-08-12' },
      { name: 'GPT-4.5', date: '2024-11-07' },
      { name: 'GPT-4.1', date: '2025-02-27' },
      { name: 'o3-pro', date: '2025-02-27' },
      { name: 'o4-mini', date: '2025-02-27' },
      { name: 'GPT-5', date: '2025-08-08' },
    ],
  },
  {
    name: 'Google',
    nameZh: '谷歌',
    color: '#ea4335',
    models: [
      { name: 'Gemini 1.0 Pro', date: '2023-05-10' },
      { name: 'Gemini 1.0 Ultra', date: '2023-08-30' },
      { name: 'Gemini 1.5 Pro', date: '2023-11-02' },
      { name: 'Gemini 1.5 Flash', date: '2024-02-15' },
      { name: 'Gemini 1.5 Ultra', date: '2024-05-25' },
      { name: 'Gemini 2.0 Flash', date: '2024-08-01' },
      { name: 'Gemini 2.0 Pro', date: '2024-08-01' },
      { name: 'Gemini 2.5 Flash', date: '2024-11-05' },
      { name: 'Gemini 2.5 Pro', date: '2024-11-05' },
      { name: 'Gemini 2.5 Flash Lite', date: '2024-11-05' },
    ],
  },
  {
    name: 'Anthropic',
    nameZh: 'Anthropic',
    color: '#d4a574',
    models: [
      { name: 'Claude', date: '2023-02-15' },
      { name: 'Claude Instant', date: '2023-05-15' },
      { name: 'Claude 2', date: '2023-08-15' },
      { name: 'Claude 2.1', date: '2023-11-10' },
      { name: 'Claude Opus 3', date: '2024-02-15' },
      { name: 'Claude Sonnet 3', date: '2024-05-15' },
      { name: 'Claude Haiku 3', date: '2024-05-15' },
      { name: 'Claude 3.5 Sonnet', date: '2024-06-20' },
      { name: 'Claude 4', date: '2024-10-15' },
    ],
  },
  {
    name: 'Meta',
    nameZh: 'Meta',
    color: '#0081fb',
    models: [
      { name: 'LLaMA', date: '2023-02-15' },
      { name: 'LLaMA 2', date: '2023-06-18' },
      { name: 'LLaMA 3', date: '2023-08-15' },
      { name: 'LLaMA 3.1', date: '2023-11-10' },
      { name: 'LLaMA 3.2', date: '2024-02-15' },
      { name: 'LLaMA 3.3', date: '2024-05-15' },
      { name: 'LLaMA 4', date: '2024-08-15' },
    ],
  },
  {
    name: 'Mistral',
    nameZh: 'Mistral AI',
    color: '#9b59b6',
    models: [
      { name: 'Mistral 7B', date: '2023-05-10' },
      { name: 'Mistral Medium', date: '2023-08-15' },
      { name: 'Mistral 8x7B', date: '2023-08-15' },
      { name: 'Mistral Large', date: '2023-11-10' },
      { name: 'Mistral 8x22B', date: '2024-02-15' },
      { name: 'Mistral Large 2', date: '2024-05-15' },
      { name: 'Mistral Small 3', date: '2024-08-15' },
      { name: 'Mistral Small 3.1', date: '2024-08-15' },
      { name: 'Mistral Medium 3', date: '2024-11-10' },
    ],
  },
  {
    name: 'DeepSeek',
    nameZh: '深度求索',
    color: '#ff4444',
    models: [
      { name: 'DeepSeek V2', date: '2023-02-15' },
      { name: 'DeepSeek LLM V1', date: '2023-05-15' },
      { name: 'DeepSeek Coder V1', date: '2023-08-15' },
      { name: 'DeepSeek Coder V2', date: '2023-11-10' },
      { name: 'DeepSeek V2.5', date: '2024-02-15' },
      { name: 'DeepSeek R1', date: '2024-05-15' },
      { name: 'DeepSeek V3', date: '2024-08-15' },
      { name: 'DeepSeek R2', date: '2024-11-10' },
    ],
  },
  {
    name: 'Alibaba',
    nameZh: '阿里',
    color: '#ff6600',
    models: [
      { name: 'Qwen 7B', date: '2023-02-15' },
      { name: 'Qwen 14B', date: '2023-05-15' },
      { name: 'Qwen 1.8B', date: '2023-08-15' },
      { name: 'Qwen 1.5', date: '2023-11-10' },
      { name: 'Qwen 2', date: '2024-02-15' },
      { name: 'Qwen 2.5', date: '2024-05-15' },
      { name: 'Qwen 2.5 turbo', date: '2024-08-15' },
      { name: 'Qwen 2.5 max', date: '2024-11-10' },
      { name: 'Qwen 3', date: '2025-02-15' },
    ],
  },
  {
    name: 'Baidu',
    nameZh: '百度',
    color: '#2932e1',
    models: [
      { name: 'ERNIE 3.5', date: '2023-02-15' },
      { name: 'ERNIE 4', date: '2023-05-15' },
      { name: 'ERNIE 4 Turbo', date: '2023-08-15' },
      { name: 'ERNIE 4.5', date: '2024-02-15' },
      { name: 'ERNIE 4.5 Turbo', date: '2024-05-15' },
      { name: 'ERNIE X1', date: '2024-05-15' },
      { name: 'ERNIE X1 Turbo', date: '2024-05-15' },
      { name: 'ERNIE 5', date: '2024-11-10' },
    ],
  },
  {
    name: 'xAI',
    nameZh: 'xAI',
    color: '#00b4d8',
    models: [
      { name: 'Grok-1', date: '2023-05-15' },
      { name: 'Grok-1.5', date: '2023-08-15' },
      { name: 'Grok-2', date: '2024-02-15' },
      { name: 'Grok-3', date: '2024-05-15' },
      { name: 'Grok-4', date: '2024-11-10' },
    ],
  },
] as const satisfies readonly TimelineVendor[]
