import { onCLS, onFCP, onINP, onLCP, onTTFB, type Metric } from 'web-vitals';
import { recordMetric, type MetricOptions } from './report.ts';

/**
 * Units per Core Web Vital. CLS is a unitless layout-shift score: sending it as 'millisecond' (as the lab slide
 * does) makes Sentry show "0.08 ms" and breaks any threshold written in seconds. Every other vital is a duration.
 */
export const VITAL_UNITS: Readonly<Record<Metric['name'], 'millisecond' | undefined>> = {
  CLS: undefined,
  FCP: 'millisecond',
  INP: 'millisecond',
  LCP: 'millisecond',
  TTFB: 'millisecond',
};

export function toDistribution(metric: Pick<Metric, 'name' | 'value' | 'rating' | 'navigationType'>): [string, number, MetricOptions] {
  const unit = VITAL_UNITS[metric.name];
  const options: MetricOptions = { attributes: { rating: metric.rating, navigation_type: metric.navigationType } };
  return [`web_vital.${metric.name.toLowerCase()}`, metric.value, unit ? { ...options, unit } : options];
}

type Subscribe = (callback: (metric: Metric) => void) => void;
const DEFAULT_SUBSCRIBERS: readonly Subscribe[] = [onCLS, onFCP, onINP, onLCP, onTTFB];

/** Reports each vital once, when web-vitals finalises it (CLS and INP on page hide). */
export function startVitals(subscribers: readonly Subscribe[] = DEFAULT_SUBSCRIBERS, record = recordMetric): void {
  for (const subscribe of subscribers) subscribe((metric) => record(...toDistribution(metric)));
}
