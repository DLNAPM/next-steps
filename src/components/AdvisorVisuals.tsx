import React, { useState, useMemo } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  AreaChart,
  Area,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import {
  BarChart3,
  PieChart as PieChartIcon,
  TrendingUp,
  Table as TableIcon,
  Download,
  Maximize2,
  X,
  Info,
  Layers,
  Activity,
} from 'lucide-react';
import {
  AdvisorChart,
  AdvisorChartType,
  AdvisorKeyMetric,
  AdvisorTable,
  AdvisorTone,
  AdvisorValueFormat,
  AdvisorVisualData,
} from '../types/advisor';
import { cn } from '../lib/utils';

const VIBRANT_PALETTE = [
  '#4f46e5', // Indigo 600
  '#10b981', // Emerald 500
  '#0ea5e9', // Sky 500
  '#f59e0b', // Amber 500
  '#f43f5e', // Rose 500
  '#8b5cf6', // Violet 500
  '#14b8a6', // Teal 500
  '#ec4899', // Pink 500
  '#ea580c', // Orange 600
  '#06b6d4', // Cyan 500
];

const TONE_STYLES: Record<
  AdvisorTone,
  {
    topBar: string;
    valueText: string;
    tableHeaderBg: string;
    tableHeaderText: string;
    tableBorder: string;
    softBg: string;
  }
> = {
  indigo: {
    topBar: 'bg-indigo-600',
    valueText: 'text-indigo-700',
    tableHeaderBg: 'bg-indigo-600',
    tableHeaderText: 'text-white',
    tableBorder: 'border-indigo-200',
    softBg: 'bg-indigo-50/70',
  },
  emerald: {
    topBar: 'bg-emerald-600',
    valueText: 'text-emerald-700',
    tableHeaderBg: 'bg-emerald-600',
    tableHeaderText: 'text-white',
    tableBorder: 'border-emerald-200',
    softBg: 'bg-emerald-50/70',
  },
  sky: {
    topBar: 'bg-sky-600',
    valueText: 'text-sky-700',
    tableHeaderBg: 'bg-sky-600',
    tableHeaderText: 'text-white',
    tableBorder: 'border-sky-200',
    softBg: 'bg-sky-50/70',
  },
  amber: {
    topBar: 'bg-amber-500',
    valueText: 'text-amber-700',
    tableHeaderBg: 'bg-amber-600',
    tableHeaderText: 'text-white',
    tableBorder: 'border-amber-200',
    softBg: 'bg-amber-50/70',
  },
  rose: {
    topBar: 'bg-rose-600',
    valueText: 'text-rose-700',
    tableHeaderBg: 'bg-rose-600',
    tableHeaderText: 'text-white',
    tableBorder: 'border-rose-200',
    softBg: 'bg-rose-50/70',
  },
  violet: {
    topBar: 'bg-violet-600',
    valueText: 'text-violet-700',
    tableHeaderBg: 'bg-violet-600',
    tableHeaderText: 'text-white',
    tableBorder: 'border-violet-200',
    softBg: 'bg-violet-50/70',
  },
};

function getToneStyle(tone?: AdvisorTone) {
  return TONE_STYLES[tone || 'indigo'] || TONE_STYLES.indigo;
}

export function formatVisualValue(value: number, format: AdvisorValueFormat, compact = false): string {
  if (typeof value !== 'number' || Number.isNaN(value)) return '—';

  if (format === 'currency') {
    if (compact) {
      const abs = Math.abs(value);
      const sign = value < 0 ? '-' : '';
      if (abs >= 1_000_000) return `${sign}$${(abs / 1_000_000).toFixed(1)}M`;
      if (abs >= 1_000) return `${sign}$${(abs / 1_000).toFixed(0)}k`;
      return `${sign}$${abs.toFixed(0)}`;
    }
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      maximumFractionDigits: Math.abs(value) >= 100 ? 0 : 2,
    }).format(value);
  }

  if (format === 'percent') {
    return `${value.toFixed(1)}%`;
  }

  if (format === 'years') {
    return `${value.toFixed(1)} yrs`;
  }

  if (compact && Math.abs(value) >= 1_000) {
    return new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 }).format(value);
  }

  return new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 }).format(value);
}

function getSafeColor(color: string | undefined, index: number): string {
  if (color && /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(color.trim())) {
    return color.trim();
  }
  return VIBRANT_PALETTE[index % VIBRANT_PALETTE.length];
}

function truncateLabel(label: string, maxLen = 18): string {
  if (!label) return '';
  return label.length > maxLen ? `${label.slice(0, maxLen - 1)}…` : label;
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: any[];
  label?: string;
  format: AdvisorValueFormat;
  isPie?: boolean;
  totalValue?: number;
}

function AdvisorChartTooltip({ active, payload, label, format, isPie, totalValue }: CustomTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;

  return (
    <div className="bg-white/95 backdrop-blur-sm border border-slate-200 shadow-lg rounded-xl px-3.5 py-2.5 text-xs min-w-[160px]">
      <p className="font-semibold text-slate-900 mb-1.5 border-b border-slate-100 pb-1">
        {isPie ? payload[0]?.name : label}
      </p>
      <div className="space-y-1">
        {payload.map((entry: any, i: number) => {
          const val = Number(entry.value ?? 0);
          const pct = isPie && totalValue && totalValue > 0 ? ((Math.abs(val) / totalValue) * 100).toFixed(1) : null;
          return (
            <div key={i} className="flex items-center justify-between gap-4">
              <span className="flex items-center gap-1.5 text-slate-600">
                <span
                  className="w-2.5 h-2.5 rounded-sm shrink-0"
                  style={{ backgroundColor: entry.color || entry.payload?.fill || VIBRANT_PALETTE[i % VIBRANT_PALETTE.length] }}
                />
                <span className="truncate max-w-[140px]">{isPie ? 'Amount' : entry.name}</span>
              </span>
              <span className="font-mono font-semibold tabular-nums text-slate-900">
                {formatVisualValue(val, format)}
                {pct !== null && <span className="text-slate-500 font-normal ml-1">({pct}%)</span>}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

interface ChartCardProps {
  chart: AdvisorChart;
  chartKey: string;
  expanded?: boolean;
  onExpand?: () => void;
}

function AdvisorChartCard({ chart, chartKey, expanded = false, onExpand }: ChartCardProps) {
  const [activeType, setActiveType] = useState<AdvisorChartType>(chart.chartType || 'bar');

  const normalizedSeries = useMemo(() => {
    if (chart.series && chart.series.length > 0) {
      return chart.series.map((s, idx) => ({
        ...s,
        color: getSafeColor(s.color, idx),
      }));
    }
    return [{ dataKey: 'value' as const, label: 'Value', color: VIBRANT_PALETTE[0] }];
  }, [chart.series]);

  const isMultiSeries = normalizedSeries.length > 1;
  const primaryKey = normalizedSeries[0]?.dataKey || 'value';

  const cleanData = useMemo(() => {
    return (chart.data || []).map((item, idx) => {
      const point: Record<string, any> = {
        name: item.name || `Item ${idx + 1}`,
      };
      if (typeof item.value === 'number') point.value = item.value;
      if (typeof item.series1 === 'number') point.series1 = item.series1;
      if (typeof item.series2 === 'number') point.series2 = item.series2;
      if (typeof item.series3 === 'number') point.series3 = item.series3;
      // Ensure primaryKey always resolves to a finite number when available
      if (point[primaryKey] === undefined) {
        const fallbackVal = item.value ?? item.series1 ?? item.series2 ?? item.series3 ?? 0;
        point[primaryKey] = fallbackVal;
      }
      return point;
    });
  }, [chart.data, primaryKey]);

  const pieTotal = useMemo(() => {
    return cleanData.reduce((sum, d) => sum + Math.abs(Number(d[primaryKey] || 0)), 0);
  }, [cleanData, primaryKey]);

  const hasNegativeValues = useMemo(() => {
    return cleanData.some((d) => Number(d[primaryKey] || 0) < 0);
  }, [cleanData, primaryKey]);

  const availableTypes: { type: AdvisorChartType; label: string; icon: React.ReactNode }[] = useMemo(() => {
    if (isMultiSeries) {
      return [
        { type: 'bar', label: 'Bar', icon: <BarChart3 className="w-3.5 h-3.5" /> },
        { type: 'stackedBar', label: 'Stacked', icon: <Layers className="w-3.5 h-3.5" /> },
        { type: 'area', label: 'Area', icon: <TrendingUp className="w-3.5 h-3.5" /> },
        { type: 'line', label: 'Line', icon: <Activity className="w-3.5 h-3.5" /> },
      ];
    }
    const opts: { type: AdvisorChartType; label: string; icon: React.ReactNode }[] = [
      { type: 'bar', label: 'Bar', icon: <BarChart3 className="w-3.5 h-3.5" /> },
      { type: 'horizontalBar', label: 'H-Bar', icon: <Layers className="w-3.5 h-3.5" /> },
      { type: 'area', label: 'Area', icon: <TrendingUp className="w-3.5 h-3.5" /> },
    ];
    if (!hasNegativeValues && pieTotal > 0) {
      opts.push({ type: 'donut', label: 'Donut', icon: <PieChartIcon className="w-3.5 h-3.5" /> });
    }
    return opts;
  }, [isMultiSeries, hasNegativeValues, pieTotal]);

  const effectiveType: AdvisorChartType = useMemo(() => {
    if ((activeType === 'pie' || activeType === 'donut') && (isMultiSeries || hasNegativeValues || pieTotal <= 0)) {
      return 'bar';
    }
    return activeType;
  }, [activeType, isMultiSeries, hasNegativeValues, pieTotal]);

  const chartHeight = expanded ? 420 : effectiveType === 'horizontalBar' ? Math.max(250, cleanData.length * 42 + 40) : 280;

  if (cleanData.length === 0) return null;

  return (
    <div
      className={cn(
        'bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col print:break-inside-avoid',
        expanded ? 'border-0' : ''
      )}
    >
      {/* Chart Header */}
      <div className="px-4 py-3.5 border-b border-slate-100 bg-slate-50/60 flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <h4 className="text-sm font-semibold text-slate-900 leading-snug">{chart.title}</h4>
          {chart.subtitle && (
            <p className="text-xs text-slate-500 mt-0.5 leading-snug">{chart.subtitle}</p>
          )}
        </div>
        <div className="flex items-center gap-2 shrink-0 print:hidden">
          <div className="inline-flex items-center p-0.5 bg-slate-200/70 rounded-lg">
            {availableTypes.map((opt) => (
              <button
                key={opt.type}
                type="button"
                onClick={() => setActiveType(opt.type)}
                className={cn(
                  'inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer',
                  effectiveType === opt.type || (effectiveType === 'pie' && opt.type === 'donut')
                    ? 'bg-white text-indigo-700 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                )}
                title={`Switch to ${opt.label} chart`}
              >
                {opt.icon}
                <span className="hidden sm:inline">{opt.label}</span>
              </button>
            ))}
          </div>
          {!expanded && onExpand && (
            <button
              type="button"
              onClick={onExpand}
              className="p-1.5 text-slate-500 hover:text-indigo-700 hover:bg-indigo-50 rounded-lg transition-colors cursor-pointer"
              title="Expand chart"
            >
              <Maximize2 className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Chart Canvas */}
      <div className="p-4 flex-1">
        <div style={{ width: '100%', height: chartHeight }}>
          <ResponsiveContainer width="100%" height="100%">
            {effectiveType === 'pie' || effectiveType === 'donut' ? (
              <PieChart>
                <Pie
                  data={cleanData}
                  dataKey={primaryKey}
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={effectiveType === 'donut' ? (expanded ? 86 : 56) : 0}
                  outerRadius={expanded ? 148 : 96}
                  paddingAngle={2}
                  stroke="#ffffff"
                  strokeWidth={2}
                >
                  {cleanData.map((_, idx) => (
                    <Cell key={`cell-${idx}`} fill={VIBRANT_PALETTE[idx % VIBRANT_PALETTE.length]} />
                  ))}
                </Pie>
                <Tooltip
                  content={
                    <AdvisorChartTooltip
                      format={chart.valueFormat}
                      isPie={true}
                      totalValue={pieTotal}
                    />
                  }
                />
                <Legend
                  verticalAlign="bottom"
                  iconType="circle"
                  iconSize={9}
                  formatter={(value) => <span className="text-xs text-slate-700 font-medium">{truncateLabel(String(value), 22)}</span>}
                />
              </PieChart>
            ) : effectiveType === 'horizontalBar' ? (
              <BarChart
                data={cleanData}
                layout="vertical"
                margin={{ top: 6, right: 24, left: 8, bottom: 6 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                <XAxis
                  type="number"
                  tick={{ fill: '#64748b', fontSize: 11 }}
                  axisLine={{ stroke: '#cbd5e1' }}
                  tickLine={false}
                  tickFormatter={(v) => formatVisualValue(Number(v), chart.valueFormat, true)}
                />
                <YAxis
                  type="category"
                  dataKey="name"
                  width={expanded ? 160 : 115}
                  tick={{ fill: '#334155', fontSize: 11, fontWeight: 500 }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => truncateLabel(String(v), expanded ? 24 : 16)}
                />
                <Tooltip content={<AdvisorChartTooltip format={chart.valueFormat} />} cursor={{ fill: '#f8fafc' }} />
                {isMultiSeries && (
                  <Legend
                    iconType="circle"
                    iconSize={9}
                    formatter={(value) => <span className="text-xs text-slate-700 font-medium">{value}</span>}
                  />
                )}
                {normalizedSeries.map((s, sIdx) => (
                  <Bar
                    key={s.dataKey}
                    dataKey={s.dataKey}
                    name={s.label}
                    fill={s.color}
                    radius={[0, 6, 6, 0]}
                    maxBarSize={28}
                  >
                    {!isMultiSeries &&
                      cleanData.map((entry, idx) => {
                        const val = Number(entry[s.dataKey] ?? 0);
                        const fill = val < 0 ? '#f43f5e' : VIBRANT_PALETTE[idx % VIBRANT_PALETTE.length];
                        return <Cell key={`hbar-${sIdx}-${idx}`} fill={fill} />;
                      })}
                  </Bar>
                ))}
              </BarChart>
            ) : effectiveType === 'area' ? (
              <AreaChart data={cleanData} margin={{ top: 10, right: 16, left: 4, bottom: 6 }}>
                <defs>
                  {normalizedSeries.map((s, idx) => (
                    <linearGradient key={s.dataKey} id={`grad-${chartKey}-${idx}`} x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor={s.color} stopOpacity={0.38} />
                      <stop offset="95%" stopColor={s.color} stopOpacity={0.03} />
                    </linearGradient>
                  ))}
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis
                  dataKey="name"
                  tick={{ fill: '#64748b', fontSize: 11 }}
                  axisLine={{ stroke: '#cbd5e1' }}
                  tickLine={false}
                  tickFormatter={(v) => truncateLabel(String(v), 14)}
                />
                <YAxis
                  tick={{ fill: '#64748b', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  width={62}
                  tickFormatter={(v) => formatVisualValue(Number(v), chart.valueFormat, true)}
                />
                <Tooltip content={<AdvisorChartTooltip format={chart.valueFormat} />} />
                {isMultiSeries && (
                  <Legend
                    iconType="circle"
                    iconSize={9}
                    formatter={(value) => <span className="text-xs text-slate-700 font-medium">{value}</span>}
                  />
                )}
                {normalizedSeries.map((s, idx) => (
                  <Area
                    key={s.dataKey}
                    type="monotone"
                    dataKey={s.dataKey}
                    name={s.label}
                    stroke={s.color}
                    strokeWidth={2.5}
                    fill={`url(#grad-${chartKey}-${idx})`}
                    activeDot={{ r: 5, strokeWidth: 2, stroke: '#ffffff' }}
                  />
                ))}
              </AreaChart>
            ) : effectiveType === 'line' ? (
              <LineChart data={cleanData} margin={{ top: 10, right: 16, left: 4, bottom: 6 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis
                  dataKey="name"
                  tick={{ fill: '#64748b', fontSize: 11 }}
                  axisLine={{ stroke: '#cbd5e1' }}
                  tickLine={false}
                  tickFormatter={(v) => truncateLabel(String(v), 14)}
                />
                <YAxis
                  tick={{ fill: '#64748b', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  width={62}
                  tickFormatter={(v) => formatVisualValue(Number(v), chart.valueFormat, true)}
                />
                <Tooltip content={<AdvisorChartTooltip format={chart.valueFormat} />} />
                {isMultiSeries && (
                  <Legend
                    iconType="circle"
                    iconSize={9}
                    formatter={(value) => <span className="text-xs text-slate-700 font-medium">{value}</span>}
                  />
                )}
                {normalizedSeries.map((s) => (
                  <Line
                    key={s.dataKey}
                    type="monotone"
                    dataKey={s.dataKey}
                    name={s.label}
                    stroke={s.color}
                    strokeWidth={2.75}
                    dot={{ r: 3.5, fill: '#ffffff', stroke: s.color, strokeWidth: 2 }}
                    activeDot={{ r: 6, stroke: '#ffffff', strokeWidth: 2 }}
                  />
                ))}
              </LineChart>
            ) : (
              <BarChart data={cleanData} margin={{ top: 10, right: 16, left: 4, bottom: 6 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis
                  dataKey="name"
                  tick={{ fill: '#64748b', fontSize: 11 }}
                  axisLine={{ stroke: '#cbd5e1' }}
                  tickLine={false}
                  tickFormatter={(v) => truncateLabel(String(v), 14)}
                />
                <YAxis
                  tick={{ fill: '#64748b', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  width={62}
                  tickFormatter={(v) => formatVisualValue(Number(v), chart.valueFormat, true)}
                />
                <Tooltip content={<AdvisorChartTooltip format={chart.valueFormat} />} cursor={{ fill: '#f8fafc' }} />
                {isMultiSeries && (
                  <Legend
                    iconType="circle"
                    iconSize={9}
                    formatter={(value) => <span className="text-xs text-slate-700 font-medium">{value}</span>}
                  />
                )}
                {normalizedSeries.map((s, sIdx) => (
                  <Bar
                    key={s.dataKey}
                    dataKey={s.dataKey}
                    name={s.label}
                    stackId={effectiveType === 'stackedBar' ? 'stack' : undefined}
                    fill={s.color}
                    radius={effectiveType === 'stackedBar' ? [0, 0, 0, 0] : [6, 6, 0, 0]}
                    maxBarSize={46}
                  >
                    {!isMultiSeries &&
                      cleanData.map((entry, idx) => {
                        const val = Number(entry[s.dataKey] ?? 0);
                        const fill = val < 0 ? '#f43f5e' : VIBRANT_PALETTE[idx % VIBRANT_PALETTE.length];
                        return <Cell key={`bar-${sIdx}-${idx}`} fill={fill} />;
                      })}
                  </Bar>
                ))}
              </BarChart>
            )}
          </ResponsiveContainer>
        </div>

        {/* Pie/Donut Compact Value Breakdown List for immediate scanability */}
        {(effectiveType === 'pie' || effectiveType === 'donut') && cleanData.length <= 8 && (
          <div className="mt-3 pt-3 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1.5">
            {cleanData.map((d, idx) => {
              const val = Number(d[primaryKey] ?? 0);
              const share = pieTotal > 0 ? (Math.abs(val) / pieTotal) * 100 : 0;
              return (
                <div key={idx} className="flex items-center justify-between gap-2 text-xs">
                  <span className="flex items-center gap-2 min-w-0 text-slate-700">
                    <span
                      className="w-2.5 h-2.5 rounded-sm shrink-0"
                      style={{ backgroundColor: VIBRANT_PALETTE[idx % VIBRANT_PALETTE.length] }}
                    />
                    <span className="truncate">{d.name}</span>
                  </span>
                  <span className="font-mono tabular-nums text-slate-900 font-medium shrink-0">
                    {formatVisualValue(val, chart.valueFormat)}{' '}
                    <span className="text-slate-400 font-normal">({share.toFixed(1)}%)</span>
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Insight Footer */}
      {chart.insight && (
        <div className="px-4 py-2.5 bg-slate-50 border-t border-slate-100 flex items-start gap-2 text-xs text-slate-600">
          <Info className="w-3.5 h-3.5 text-indigo-600 shrink-0 mt-0.5" />
          <p className="leading-relaxed">{chart.insight}</p>
        </div>
      )}
    </div>
  );
}

interface TableCardProps {
  table: AdvisorTable;
  expanded?: boolean;
  onExpand?: () => void;
}

function AdvisorTableCard({ table, expanded = false, onExpand }: TableCardProps) {
  const tone = getToneStyle(table.accentColor);

  const handleDownloadCsv = () => {
    const escapeCell = (val: string) => {
      const str = String(val ?? '');
      if (str.includes(',') || str.includes('"') || str.includes('\n')) {
        return `"${str.replace(/"/g, '""')}"`;
      }
      return str;
    };
    const headerRow = table.columns.map((c) => escapeCell(c.label)).join(',');
    const bodyRows = table.rows.map((r) => r.cells.map(escapeCell).join(',')).join('\n');
    const csv = `${headerRow}\n${bodyRows}`;
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${table.title.replace(/[^a-z0-9]+/gi, '_').toLowerCase()}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const getRowClasses = (highlight?: string, idx = 0) => {
    switch (highlight) {
      case 'positive':
        return 'bg-emerald-50/70 text-emerald-950 hover:bg-emerald-50';
      case 'warning':
        return 'bg-amber-50/70 text-amber-950 hover:bg-amber-50';
      case 'negative':
        return 'bg-rose-50/70 text-rose-950 hover:bg-rose-50';
      case 'total':
        return 'bg-slate-100 font-semibold text-slate-900 border-t-2 border-slate-300';
      default:
        return idx % 2 === 1 ? 'bg-slate-50/50 hover:bg-indigo-50/30' : 'bg-white hover:bg-indigo-50/30';
    }
  };

  const looksNumeric = (val: string) => {
    const trimmed = String(val ?? '').trim();
    return /^[+-]?(\$)?[\d,.]+(%|x|\s?yrs?)?$/i.test(trimmed);
  };

  if (!table.columns?.length || !table.rows?.length) return null;

  return (
    <div
      className={cn(
        'bg-white border border-slate-200 rounded-xl overflow-hidden print:break-inside-avoid',
        expanded ? 'border-0' : ''
      )}
    >
      {/* Colored Header Strip */}
      <div className={cn('px-4 py-3 flex items-center justify-between gap-3', tone.tableHeaderBg, tone.tableHeaderText)}>
        <div className="flex items-center gap-2.5 min-w-0">
          <TableIcon className="w-4 h-4 opacity-90 shrink-0" />
          <div className="min-w-0">
            <h4 className="text-sm font-semibold leading-snug truncate">{table.title}</h4>
            {table.subtitle && (
              <p className="text-xs opacity-85 truncate">{table.subtitle}</p>
            )}
          </div>
        </div>
        <div className="flex items-center gap-1.5 shrink-0 print:hidden">
          <button
            type="button"
            onClick={handleDownloadCsv}
            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium bg-white/15 hover:bg-white/25 text-white rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            title="Download table as CSV"
          >
            <Download className="w-3.5 h-3.5" />
            <span>CSV</span>
          </button>
          {!expanded && onExpand && (
            <button
              type="button"
              onClick={onExpand}
              className="p-1.5 bg-white/15 hover:bg-white/25 text-white rounded-lg transition-colors cursor-pointer"
              title="Expand table"
            >
              <Maximize2 className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Scrollable Data Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs sm:text-sm">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-200">
              {table.columns.map((col, idx) => (
                <th
                  key={idx}
                  className={cn(
                    'px-4 py-2.5 font-semibold text-slate-700 whitespace-nowrap',
                    col.align === 'right' ? 'text-right' : col.align === 'center' ? 'text-center' : 'text-left'
                  )}
                >
                  {col.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {table.rows.map((row, rIdx) => (
              <tr key={rIdx} className={cn('transition-colors', getRowClasses(row.highlight, rIdx))}>
                {table.columns.map((col, cIdx) => {
                  const cellVal = row.cells?.[cIdx] ?? '—';
                  const numeric = col.align === 'right' || looksNumeric(cellVal);
                  const isSignedPositive = /^\+\$?[\d,.]+/.test(cellVal.trim());
                  const isSignedNegative = /^-\$?[\d,.]+/.test(cellVal.trim());

                  return (
                    <td
                      key={cIdx}
                      className={cn(
                        'px-4 py-2.5 align-middle',
                        col.align === 'right' ? 'text-right' : col.align === 'center' ? 'text-center' : 'text-left',
                        numeric ? 'font-mono tabular-nums whitespace-nowrap' : 'text-slate-700',
                        cIdx === 0 && row.highlight !== 'total' ? 'font-medium text-slate-900' : '',
                        isSignedPositive && row.highlight !== 'total' ? 'text-emerald-700 font-semibold' : '',
                        isSignedNegative && row.highlight !== 'total' ? 'text-rose-700 font-semibold' : ''
                      )}
                    >
                      {cellVal}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {table.footnote && (
        <div className="px-4 py-2 bg-slate-50/80 border-t border-slate-100 text-[11px] text-slate-500">
          {table.footnote}
        </div>
      )}
    </div>
  );
}

interface AdvisorVisualsProps {
  visualData: AdvisorVisualData;
  messageIndex: number;
}

export default function AdvisorVisuals({ visualData, messageIndex }: AdvisorVisualsProps) {
  const [expandedItem, setExpandedItem] = useState<
    | { kind: 'chart'; chart: AdvisorChart; chartKey: string }
    | { kind: 'table'; table: AdvisorTable }
    | null
  >(null);

  const metrics = visualData.metrics?.filter((m) => m.label && m.value) || [];
  const charts = visualData.charts?.filter((c) => c.data && c.data.length > 0) || [];
  const tables = visualData.tables?.filter((t) => t.columns?.length > 0 && t.rows?.length > 0) || [];

  if (metrics.length === 0 && charts.length === 0 && tables.length === 0) {
    return null;
  }

  return (
    <div className="mt-5 pt-5 border-t border-slate-200 space-y-5">
      {/* Section Header */}
      {visualData.summaryHeadline && (
        <div className="flex items-center justify-between gap-3">
          <h3 className="text-sm font-semibold text-slate-900 tracking-tight">
            {visualData.summaryHeadline}
          </h3>
          <span className="text-xs text-slate-500 whitespace-nowrap shrink-0">
            {[
              charts.length > 0 ? `${charts.length} ${charts.length === 1 ? 'Chart' : 'Charts'}` : null,
              tables.length > 0 ? `${tables.length} ${tables.length === 1 ? 'Table' : 'Tables'}` : null,
            ]
              .filter(Boolean)
              .join(' · ')}
          </span>
        </div>
      )}

      {/* Key Metrics Grid */}
      {metrics.length > 0 && (
        <div
          className={cn(
            'grid gap-3',
            metrics.length === 1
              ? 'grid-cols-1'
              : metrics.length === 2
              ? 'grid-cols-1 sm:grid-cols-2'
              : metrics.length === 3
              ? 'grid-cols-1 sm:grid-cols-3'
              : 'grid-cols-2 lg:grid-cols-4'
          )}
        >
          {metrics.map((metric: AdvisorKeyMetric, idx: number) => {
            const style = getToneStyle(metric.tone);
            return (
              <div
                key={idx}
                className="bg-slate-50/80 border border-slate-200 rounded-xl overflow-hidden flex flex-col"
              >
                <div className={cn('h-1 w-full', style.topBar)} />
                <div className="p-3.5">
                  <p className="text-xs font-medium text-slate-500 truncate">{metric.label}</p>
                  <p className={cn('text-lg sm:text-xl font-bold font-mono tabular-nums mt-1', style.valueText)}>
                    {metric.value}
                  </p>
                  {metric.subtext && (
                    <p className="text-[11px] text-slate-500 mt-1 leading-snug">{metric.subtext}</p>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Charts Grid */}
      {charts.length > 0 && (
        <div
          className={cn(
            'grid gap-4',
            charts.length === 1 ? 'grid-cols-1' : 'grid-cols-1 xl:grid-cols-2'
          )}
        >
          {charts.map((chart, idx) => {
            const cKey = `msg-${messageIndex}-chart-${idx}-${chart.id || idx}`;
            return (
              <AdvisorChartCard
                key={cKey}
                chart={chart}
                chartKey={cKey}
                onExpand={() => setExpandedItem({ kind: 'chart', chart, chartKey: `${cKey}-exp` })}
              />
            );
          })}
        </div>
      )}

      {/* Tables Stack */}
      {tables.length > 0 && (
        <div className="space-y-4">
          {tables.map((table, idx) => (
            <AdvisorTableCard
              key={`msg-${messageIndex}-table-${idx}-${table.id || idx}`}
              table={table}
              onExpand={() => setExpandedItem({ kind: 'table', table })}
            />
          ))}
        </div>
      )}

      {/* Fullscreen Inspection Modal */}
      {expandedItem && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 print:hidden"
          onClick={() => setExpandedItem(null)}
        >
          <div
            className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-5xl max-h-[90vh] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between bg-slate-50">
              <span className="text-sm font-semibold text-slate-900">
                {expandedItem.kind === 'chart' ? expandedItem.chart.title : expandedItem.table.title}
              </span>
              <button
                type="button"
                onClick={() => setExpandedItem(null)}
                className="p-1.5 text-slate-500 hover:text-slate-800 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
                aria-label="Close expanded view"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 overflow-y-auto">
              {expandedItem.kind === 'chart' ? (
                <AdvisorChartCard
                  chart={expandedItem.chart}
                  chartKey={expandedItem.chartKey}
                  expanded={true}
                />
              ) : (
                <AdvisorTableCard table={expandedItem.table} expanded={true} />
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
