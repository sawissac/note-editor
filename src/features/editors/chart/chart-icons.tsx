import {
  type Icon,
  IconChartBar,
  IconChartDots,
  IconChartHistogram,
  IconChartLine,
  IconChartPie,
} from "@tabler/icons-react";

import type { ChartType } from "@/lib/chart-doc";

const ICONS: Record<ChartType, Icon> = {
  bar: IconChartBar,
  line: IconChartLine,
  histogram: IconChartHistogram,
  scatter: IconChartDots,
  pie: IconChartPie,
};

/** The icon for a chart type (decorative). */
export function ChartTypeIcon({
  type,
  className,
}: {
  type: ChartType;
  className?: string;
}) {
  const Glyph = ICONS[type];
  return <Glyph aria-hidden className={className} />;
}
