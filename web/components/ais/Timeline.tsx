'use client'

import { useId, useState } from 'react'
import {
  AI_TIMELINE_VENDORS,
  TIMELINE_RANGE,
  type TimelineLocale,
  type TimelineModel,
  type TimelineVendor,
} from './timeline-data'

const vendors: readonly TimelineVendor[] = AI_TIMELINE_VENDORS
const toTimestamp = (date: string) => Date.parse(`${date}T00:00:00Z`)
const startDate = toTimestamp(TIMELINE_RANGE.start)
const endDate = toTimestamp(TIMELINE_RANGE.end)
const LANE_POSITIONS = [18, 50, 82] as const
const DATE_FORMATTERS: Record<TimelineLocale, Intl.DateTimeFormat> = {
  en: new Intl.DateTimeFormat('en-US', {
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }),
  zh: new Intl.DateTimeFormat('zh-CN', {
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }),
}

const COPY = {
  en: {
    title: 'AI Timeline',
    subtitle: 'Major AI model releases by company (2023–2025)',
    legend: 'Vendor legend',
    chartLabel: 'AI model release timeline grouped by company',
    instruction:
      'Click, tap, or focus a node for details. Scroll the timeline horizontally when needed.',
    details: 'Model details',
    emptyDetails: 'Choose a release point to inspect its model, vendor, and date.',
  },
  zh: {
    title: 'AI 时间线',
    subtitle: '全球主要 AI 厂商模型发布历程（2023–2025）',
    legend: '厂商图例',
    chartLabel: '按厂商排列的 AI 模型发布时间线',
    instruction:
      '点击、轻触或用键盘聚焦节点查看详情；时间线区域可横向滚动。',
    details: '模型详情',
    emptyDetails: '选择一个发布节点，查看对应模型、厂商与时间。',
  },
} as const satisfies Record<
  TimelineLocale,
  {
    title: string
    subtitle: string
    legend: string
    chartLabel: string
    instruction: string
    details: string
    emptyDetails: string
  }
>

function formatDate(date: string, locale: TimelineLocale): string {
  const parsedDate = new Date(`${date}T00:00:00Z`)
  return Number.isNaN(parsedDate.getTime())
    ? date
    : DATE_FORMATTERS[locale].format(parsedDate)
}

function getPosition(date: string): number {
  const timestamp = toTimestamp(date)
  if (!Number.isFinite(timestamp) || endDate <= startDate) return 0
  const position = ((timestamp - startDate) / (endDate - startDate)) * 100
  return Math.min(100, Math.max(0, position))
}

const yearPositions = TIMELINE_RANGE.years.map((year) => ({
  year,
  position: getPosition(`${year}-06-15`),
}))

type SelectedModel = {
  model: TimelineModel
  vendor: TimelineVendor
}

type TimelineProps = {
  locale: TimelineLocale
}

export default function Timeline({ locale }: TimelineProps) {
  const instructionId = useId()
  const [selected, setSelected] = useState<SelectedModel | null>(null)
  const [preview, setPreview] = useState<SelectedModel | null>(null)
  const copy = COPY[locale]
  const visibleModel = preview ?? selected
  const summary = visibleModel?.model.summary?.[locale]
  const selectedSummary = selected?.model.summary?.[locale]

  return (
    <section className="rounded-2xl border border-slate-200 bg-gradient-to-br from-slate-50 to-slate-100 px-4 py-8 text-slate-900 dark:border-slate-800 dark:from-slate-950 dark:to-slate-900 dark:text-slate-100 sm:px-8">
      <div className="mx-auto max-w-[1600px]">
        <header className="mb-8 text-center">
          <h1 className="mb-3 text-3xl font-bold sm:text-4xl">
            {copy.title}
          </h1>
          <p className="text-base text-slate-600 dark:text-slate-300 sm:text-lg">
            {copy.subtitle}
          </p>
        </header>

        <div
          className="mb-6 flex flex-wrap justify-center gap-x-5 gap-y-3"
          aria-label={copy.legend}
          role="list"
        >
          {vendors.map((vendor) => (
            <div key={vendor.name} className="flex items-center gap-2" role="listitem">
              <span
                className="h-3 w-3 rounded-full"
                style={{ backgroundColor: vendor.color }}
                aria-hidden="true"
              />
              <span className="text-sm font-medium text-slate-700 dark:text-slate-200">
                {locale === 'zh' ? vendor.nameZh : vendor.name}
              </span>
            </div>
          ))}
        </div>

        <div
          className="mb-5 min-h-24 rounded-xl border border-slate-200 bg-white/80 p-4 shadow-sm dark:border-slate-700 dark:bg-slate-900/70"
        >
          <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            {copy.details}
          </p>
          {visibleModel ? (
            <>
              <p className="flex items-center gap-2 text-lg font-bold text-slate-900 dark:text-slate-100">
                <span
                  className="h-3 w-3 shrink-0 rounded-full"
                  style={{ backgroundColor: visibleModel.vendor.color }}
                  aria-hidden="true"
                />
                {visibleModel.model.name}
              </p>
              <p className="text-sm text-slate-600 dark:text-slate-300">
                {locale === 'zh'
                  ? visibleModel.vendor.nameZh
                  : visibleModel.vendor.name}
                {' · '}
                <time dateTime={visibleModel.model.date}>
                  {formatDate(visibleModel.model.date, locale)}
                </time>
              </p>
              {summary && (
                <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                  {summary}
                </p>
              )}
            </>
          ) : (
            <p className="text-sm text-slate-500 dark:text-slate-400">
              {copy.emptyDetails}
            </p>
          )}
        </div>
        <p className="sr-only" aria-live="polite" aria-atomic="true">
          {selected
            ? `${selected.model.name} · ${locale === 'zh' ? selected.vendor.nameZh : selected.vendor.name} · ${formatDate(selected.model.date, locale)}${selectedSummary ? ` · ${selectedSummary}` : ''}`
            : ''}
        </p>

        <div
          className="touch-pan-x overflow-x-auto overscroll-x-contain scroll-pl-32 rounded-2xl border border-slate-200 bg-white shadow-lg outline-none focus-visible:ring-4 focus-visible:ring-slate-400/40 dark:border-slate-700 dark:bg-slate-950"
          role="region"
          aria-label={copy.chartLabel}
          aria-describedby={instructionId}
          tabIndex={0}
        >
          <div className="min-w-[1100px] px-6 py-8">
            <div className="mb-4 grid grid-cols-[8rem_minmax(0,1fr)]">
              <div
                className="sticky left-0 z-20 bg-white dark:bg-slate-950"
                aria-hidden="true"
              />
              <div className="relative h-8">
                {yearPositions.map(({ year, position }) => (
                  <div
                    key={year}
                    className="absolute -translate-x-1/2 text-sm font-semibold text-slate-500 dark:text-slate-400"
                    style={{ left: `${position}%` }}
                  >
                    {year}
                  </div>
                ))}
              </div>
            </div>

            <div className="space-y-8">
              {vendors.map((vendor) => (
                <div
                  key={vendor.name}
                  className="grid grid-cols-[8rem_minmax(0,1fr)] items-center"
                >
                  <div className="sticky left-0 z-20 flex h-full items-center gap-2 border-r border-slate-200 bg-white pr-4 text-sm font-bold text-slate-700 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-200">
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: vendor.color }}
                      aria-hidden="true"
                    />
                    {locale === 'zh' ? vendor.nameZh : vendor.name}
                  </div>
                  <div className="relative h-24">
                    <div
                      className="absolute inset-x-0 top-1/2 h-0.5 -translate-y-1/2 opacity-30"
                      style={{ backgroundColor: vendor.color }}
                      aria-hidden="true"
                    />

                    {vendor.models.map((model, index) => {
                      const lane = index % 3
                      const labelAbove = lane < 2
                      const lanePosition = LANE_POSITIONS[lane]
                      const item = { model, vendor }
                      const isSelected =
                        selected?.model === model &&
                        selected.vendor === vendor

                      return (
                        <button
                          key={`${vendor.name}-${model.name}-${model.date}`}
                          type="button"
                          className="group absolute z-10 grid h-11 w-11 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full outline-none focus-visible:ring-4 focus-visible:ring-slate-400/50"
                          style={{
                            left: `${getPosition(model.date)}%`,
                            top: `${lanePosition}%`,
                          }}
                          onClick={() =>
                            setSelected((current) =>
                              current?.model === model &&
                              current.vendor === vendor
                                ? null
                                : item,
                            )
                          }
                          onFocus={() => setPreview(item)}
                          onBlur={() => setPreview(null)}
                          onMouseEnter={() => setPreview(item)}
                          onMouseLeave={() => setPreview(null)}
                          aria-label={`${model.name} · ${locale === 'zh' ? vendor.nameZh : vendor.name} · ${formatDate(model.date, locale)}`}
                          aria-pressed={isSelected}
                        >
                          <span
                            className={`h-3.5 w-3.5 rounded-full border-2 border-white shadow-md transition-[transform,box-shadow] duration-200 motion-reduce:transition-none group-hover:scale-125 group-focus-visible:scale-125 group-active:scale-110 ${isSelected ? 'scale-125 ring-4 ring-slate-400/30' : ''}`}
                            style={{ backgroundColor: vendor.color }}
                            aria-hidden="true"
                          />
                          <span
                            className={`pointer-events-none absolute left-1/2 -translate-x-1/2 whitespace-nowrap rounded bg-white/95 px-1.5 py-0.5 text-[11px] font-medium text-slate-800 shadow-sm transition-opacity duration-200 motion-reduce:transition-none dark:bg-slate-900/95 dark:text-slate-100 ${labelAbove ? 'bottom-full mb-1' : 'top-full mt-1'} ${isSelected ? 'opacity-100' : 'opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100'}`}
                            aria-hidden="true"
                          >
                            {model.name}
                          </span>
                        </button>
                      )
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        <p id={instructionId} className="mt-5 text-center text-sm text-slate-500 dark:text-slate-400">
          {copy.instruction}
        </p>
      </div>
    </section>
  )
}
