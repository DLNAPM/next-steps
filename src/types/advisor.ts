export type AdvisorTone = 'emerald' | 'indigo' | 'amber' | 'rose' | 'sky' | 'violet';

export interface AdvisorKeyMetric {
  label: string;
  value: string;
  subtext?: string;
  tone?: AdvisorTone;
}

export type ChartDataKey = 'value' | 'series1' | 'series2' | 'series3';

export interface AdvisorChartSeries {
  dataKey: ChartDataKey;
  label: string;
  color?: string;
}

export interface AdvisorChartDataPoint {
  name: string;
  value?: number;
  series1?: number;
  series2?: number;
  series3?: number;
}

export type AdvisorChartType =
  | 'bar'
  | 'horizontalBar'
  | 'pie'
  | 'donut'
  | 'area'
  | 'line'
  | 'stackedBar';

export type AdvisorValueFormat = 'currency' | 'percent' | 'number' | 'years';

export interface AdvisorChart {
  id: string;
  title: string;
  subtitle?: string;
  chartType: AdvisorChartType;
  valueFormat: AdvisorValueFormat;
  series: AdvisorChartSeries[];
  data: AdvisorChartDataPoint[];
  insight?: string;
}

export interface AdvisorTableColumn {
  label: string;
  align?: 'left' | 'right' | 'center';
}

export interface AdvisorTableRow {
  cells: string[];
  highlight?: 'none' | 'positive' | 'warning' | 'negative' | 'total';
}

export interface AdvisorTable {
  id: string;
  title: string;
  subtitle?: string;
  accentColor?: AdvisorTone;
  columns: AdvisorTableColumn[];
  rows: AdvisorTableRow[];
  footnote?: string;
}

export interface AdvisorVisualData {
  summaryHeadline?: string;
  metrics?: AdvisorKeyMetric[];
  charts?: AdvisorChart[];
  tables?: AdvisorTable[];
}

export interface AdvisorMessage {
  role: 'user' | 'model';
  text: string;
  visualData?: AdvisorVisualData;
}
