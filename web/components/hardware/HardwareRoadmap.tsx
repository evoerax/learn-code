"use client";

import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  HARDWARE_ROADMAP,
  type HardwareRoadmapLayer,
  type HardwareRoadmapSection,
} from "./hardware-roadmap-data";
import styles from "./HardwareRoadmap.module.css";
import type { Locale } from "@/lib/site";

type ExpandedState = Record<string, boolean>;
type CheckedState = Record<string, true>;

const STORAGE_KEY = "hardware-roadmap-checked-v2";
const LEGACY_STORAGE_KEY = "hardware-roadmap-checked-v1";

const COPY = {
  en: {
    eyebrow: "FROM ZERO TO MASTERY",
    title: "Hardware mastery roadmap",
    description:
      "Track eleven knowledge domains and more than two hundred skills. Progress is stored only in this browser.",
    navigation: "Roadmap levels",
    progress: "Overall progress",
    sectionProgress: "Level progress",
    jumpTo: "Jump to",
  },
  zh: {
    eyebrow: "从零到掌握",
    title: "智能硬件完全精通路线",
    description:
      "覆盖 11 大知识域和 200 余个核心技能点。勾选已掌握的条目，进度仅保存在当前浏览器。",
    navigation: "路线层级",
    progress: "总学习进度",
    sectionProgress: "本层进度",
    jumpTo: "跳转到",
  },
} as const satisfies Record<
  Locale,
  {
    eyebrow: string;
    title: string;
    description: string;
    navigation: string;
    progress: string;
    sectionProgress: string;
    jumpTo: string;
  }
>;

function CheckIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden="true">
      <path className="check-path" d="M2.5 7.5L5.5 10.5L11.5 3.5" stroke="currentColor" strokeWidth="2"
        strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function ChevronIcon({ open }: { open: boolean }) {
  return (
    <svg className="roadmap-chevron" data-open={open} width="16" height="16"
      viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path d="M6 4L10 8L6 12" stroke="currentColor" strokeWidth="1.8"
        strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function sectionKey(
  layer: Pick<HardwareRoadmapLayer, "id">,
  section: Pick<HardwareRoadmapSection, "name">,
): string {
  return `${layer.id}:section:${encodeURIComponent(section.name)}`;
}

function topicKey(
  layer: Pick<HardwareRoadmapLayer, "id">,
  section: Pick<HardwareRoadmapSection, "name">,
  topic: string,
): string {
  return `${layer.id}:topic:${encodeURIComponent(section.name)}:${encodeURIComponent(topic)}`;
}

const CURRENT_TOPIC_KEYS = new Set(
  HARDWARE_ROADMAP.flatMap((layer) =>
    layer.sections.flatMap((section) =>
      section.topics.map((topic) => topicKey(layer, section, topic)),
    ),
  ),
);

function sanitizeChecked(value: unknown): CheckedState | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const sanitized: Record<string, true> = {};
  for (const [key, checked] of Object.entries(value)) {
    if (CURRENT_TOPIC_KEYS.has(key) && checked === true) sanitized[key] = true;
  }
  return sanitized;
}

function migrateLegacyChecked(value: unknown): CheckedState | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const legacyChecked = new Set(
    Object.entries(value)
      .filter(([, checked]) => checked === true)
      .map(([key]) => key),
  );
  const migrated: Record<string, true> = {};
  HARDWARE_ROADMAP.forEach((layer) => {
    layer.sections.forEach((section, sectionIndex) => {
      section.topics.forEach((topic, topicIndex) => {
        if (legacyChecked.has(`${layer.id}-${sectionIndex}-${topicIndex}`)) {
          migrated[topicKey(layer, section, topic)] = true;
        }
      });
    });
  });
  return migrated;
}

function parseStoredChecked(
  value: string | null,
  normalize: (parsed: unknown) => CheckedState | null,
): CheckedState | null {
  if (value === null) return null;
  try {
    return normalize(JSON.parse(value));
  } catch {
    return null;
  }
}

export default function HardwareRoadmap({ locale }: { locale: Locale }) {
  const copy = COPY[locale];
  const titleId = useId();
  const roadmapRef = useRef<HTMLElement>(null);
  const [expanded, setExpanded] = useState<ExpandedState>({});
  const [checked, setChecked] = useState<CheckedState>({});
  const [hydrated, setHydrated] = useState(false);
  const [activeLayer, setActiveLayer] = useState(HARDWARE_ROADMAP[0]?.id ?? null);

  useEffect(() => {
    try {
      const current = parseStoredChecked(
        localStorage.getItem(STORAGE_KEY),
        sanitizeChecked,
      );
      setChecked(
        current ??
          parseStoredChecked(
            localStorage.getItem(LEGACY_STORAGE_KEY),
            migrateLegacyChecked,
          ) ??
          {},
      );
    } catch {
      setChecked({});
    }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(checked));
      localStorage.removeItem(LEGACY_STORAGE_KEY);
    } catch {
      // Keep in-memory progress when browser storage is unavailable.
    }
  }, [checked, hydrated]);

  const completedKeys = useMemo(
    () => new Set(Object.keys(checked)),
    [checked],
  );

  const getProgress = useCallback((layer: HardwareRoadmapLayer) => {
    const keys = layer.sections.flatMap((section) =>
      section.topics.map((topic) => topicKey(layer, section, topic)),
    );
    const done = keys.filter((key) => completedKeys.has(key)).length;
    return keys.length ? Math.round((done / keys.length) * 100) : 0;
  }, [completedKeys]);

  const totalTopics = CURRENT_TOPIC_KEYS.size;
  const totalDone = completedKeys.size;
  const globalPct = totalTopics ? Math.round((totalDone / totalTopics) * 100) : 0;

  const toggleTopic = useCallback((key: string) => {
    setChecked((previous) => {
      const next = { ...previous };
      if (next[key]) delete next[key];
      else next[key] = true;
      return next;
    });
  }, []);

  const scrollToLayer = (id: string) => {
    setActiveLayer(id);
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    roadmapRef.current
      ?.querySelector<HTMLElement>(`[data-roadmap-layer="${id}"]`)
      ?.scrollIntoView({
      behavior: reduceMotion ? "auto" : "smooth",
      block: "start",
    });
  };

  useEffect(() => {
    const nodes = roadmapRef.current?.querySelectorAll<HTMLElement>(
      "[data-roadmap-layer]",
    );
    if (!nodes?.length || !("IntersectionObserver" in window)) return;
    const observer = new IntersectionObserver((entries) => {
      const visible = entries.filter((entry) => entry.isIntersecting)
        .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
      if (!(visible?.target instanceof HTMLElement)) return;
      const layerId = visible.target.dataset.roadmapLayer;
      if (layerId) setActiveLayer(layerId);
    }, { rootMargin: "-35% 0px -50% 0px", threshold: [0, 0.25, 0.5, 0.75, 1] });
    nodes.forEach((node) => observer.observe(node));
    return () => observer.disconnect();
  }, []);

  return (
    <section ref={roadmapRef} className={styles.root} aria-labelledby={titleId}>
      <div className="roadmap-intro">
        <p className="mono roadmap-eyebrow">{copy.eyebrow}</p>
        <h2 id={titleId} className="roadmap-title">{copy.title}</h2>
        <p className="roadmap-description">{copy.description}</p>
        <div className="overall-progress">
          <div className="progress-track overall-progress-track" role="progressbar"
            aria-label={copy.progress} aria-valuemin={0} aria-valuemax={100} aria-valuenow={globalPct}>
            <div className="progress-fill overall-progress-fill" style={{ width: `${globalPct}%` }} />
          </div>
          <span className="mono progress-count">{totalDone}/{totalTopics} · {globalPct}%</span>
        </div>
        <nav className="roadmap-nav" aria-label={copy.navigation}>
          {HARDWARE_ROADMAP.map((layer) => {
            const progress = getProgress(layer);
            return (
              <button key={layer.id} type="button" onClick={() => scrollToLayer(layer.id)}
                className="nav-target" style={{ color: layer.color }}
                title={`${layer.title} · ${progress}%`}
                aria-label={`${copy.jumpTo} ${layer.title} · ${progress}%`}
                aria-current={activeLayer === layer.id ? "location" : undefined}>
                <span className="nav-dot" style={{ background: progress > 0 ? layer.color : undefined }} aria-hidden="true" />
                <span className="mono nav-code" aria-hidden="true">{layer.id}</span>
              </button>
            );
          })}
        </nav>
      </div>

      <div className="roadmap-list">
        {HARDWARE_ROADMAP.map((layer) => {
          const progress = getProgress(layer);
          return (
            <article key={layer.id} data-roadmap-layer={layer.id} className="layer-card">
              <header className="layer-header">
                <div>
                  <p className="mono layer-subtitle">{layer.subtitle}</p>
                  <h3 className="layer-title">{layer.title}</h3>
                </div>
                <span className="mono layer-percent" data-complete={progress === 100}>{progress}%</span>
              </header>
              <div className="progress-track layer-progress"
                role="progressbar" aria-label={`${layer.title} · ${copy.sectionProgress}`}
                aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress}>
                <div className="progress-fill" style={{ width: `${progress}%`, background: layer.color }} />
              </div>

              {layer.sections.map((section, sectionIndex) => {
                const id = sectionKey(layer, section);
                const contentId = `${titleId}-section-${layer.id}-${sectionIndex}`;
                const isOpen = Boolean(expanded[id]);
                const completed = section.topics.filter((topic) =>
                  completedKeys.has(topicKey(layer, section, topic)),
                ).length;
                return (
                  <section key={id} className={sectionIndex ? "section-divider" : undefined}>
                    <h4 className="section-heading">
                      <button type="button" className="section-trigger"
                        onClick={() => setExpanded((previous) => ({ ...previous, [id]: !previous[id] }))}
                        aria-expanded={isOpen} aria-controls={contentId}>
                        <ChevronIcon open={isOpen} />
                        <span className="section-name">{section.name}</span>
                        <span className="mono section-count">{completed}/{section.topics.length}</span>
                      </button>
                    </h4>
                    <div
                      id={contentId}
                      className="section-content"
                      data-open={isOpen}
                      aria-hidden={!isOpen}
                      inert={isOpen ? undefined : true}
                    >
                      <div className="section-content-inner">
                        {section.topics.map((topic) => {
                          const key = topicKey(layer, section, topic);
                          const isChecked = completedKeys.has(key);
                          return (
                            <label key={key} className="topic-label">
                              <input type="checkbox" checked={isChecked} onChange={() => toggleTopic(key)} />
                              <span className="checkbox" aria-hidden="true" style={{
                                color: layer.color,
                                borderColor: isChecked ? layer.color : undefined,
                                background: isChecked ? `color-mix(in srgb,${layer.color} 22%,transparent)` : undefined,
                              }}>{isChecked && <CheckIcon />}</span>
                              <span className={`topic-text${isChecked ? " topic-text-checked" : ""}`}>
                                {topic}
                              </span>
                            </label>
                          );
                        })}
                      </div>
                    </div>
                  </section>
                );
              })}
            </article>
          );
        })}
      </div>
    </section>
  );
}
