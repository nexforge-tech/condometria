import React, { useState } from 'react';

export interface MonthlyBarDatum {
  label: string;
  consumoM3: number;
  valorReais?: number;
}

export function MonthlyConsumptionChart({
  data,
  height = 220,
}: {
  data: MonthlyBarDatum[];
  height?: number;
}) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const maxVal = Math.max(...data.map((d) => d.consumoM3), 10);
  const yTicks = [0, Math.round(maxVal * 0.5), maxVal];

  return (
    <div className="w-full select-none">
      <div className="relative" style={{ height }}>
        <div className="absolute inset-0 flex flex-col justify-between pointer-events-none pb-7 pr-2">
          {[...yTicks].reverse().map((tick, i) => (
            <div key={i} className="flex items-center gap-2 w-full">
              <span className="w-10 text-right text-[11px] font-mono tabular-nums text-slate-400">
                {tick}
              </span>
              <div className="flex-1 border-b border-dashed border-slate-200" />
            </div>
          ))}
        </div>

        <div className="relative z-10 h-full pl-12 pr-2 pb-7 flex items-end justify-between gap-3">
          {data.map((item, idx) => {
            const pct = Math.max(4, Math.round((item.consumoM3 / maxVal) * 100));
            const isHovered = hoveredIdx === idx;
            return (
              <div
                key={item.label}
                onMouseEnter={() => setHoveredIdx(idx)}
                onMouseLeave={() => setHoveredIdx(null)}
                className="flex-1 h-full flex flex-col justify-end items-center relative group cursor-pointer"
              >
                {isHovered && (
                  <div className="absolute -top-2 z-20 px-2.5 py-1.5 rounded-lg bg-slate-900 text-white text-xs shadow-md whitespace-nowrap pointer-events-none">
                    <div className="font-semibold tabular-nums">{item.consumoM3} m³</div>
                    {item.valorReais !== undefined && (
                      <div className="text-[11px] text-slate-300 tabular-nums">
                        R$ {item.valorReais.toFixed(2).replace('.', ',')}
                      </div>
                    )}
                  </div>
                )}
                <div className="w-full max-w-[44px] flex-1 flex items-end">
                  <div
                    style={{ height: `${pct}%` }}
                    className={`w-full rounded-t-md transition-colors duration-150 ${
                      isHovered
                        ? 'bg-blue-700'
                        : idx === data.length - 1
                        ? 'bg-blue-600'
                        : 'bg-slate-800/85'
                    }`}
                  />
                </div>
                <span className="absolute -bottom-6 text-[11px] font-medium text-slate-500 whitespace-nowrap">
                  {item.label}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export interface SituationSlice {
  label: string;
  count: number;
  colorClass: string;
  barColor: string;
}

export function SituationBreakdownChart({ slices }: { slices: SituationSlice[] }) {
  const total = Math.max(
    slices.reduce((acc, s) => acc + s.count, 0),
    1
  );

  return (
    <div className="space-y-4">
      <div className="h-3 w-full rounded-md overflow-hidden bg-slate-100 flex">
        {slices.map((slice) => {
          const widthPct = (slice.count / total) * 100;
          if (widthPct <= 0) return null;
          return (
            <div
              key={slice.label}
              style={{ width: `${widthPct}%` }}
              className={`${slice.barColor} transition-all duration-300`}
              title={`${slice.label}: ${slice.count}`}
            />
          );
        })}
      </div>

      <div className="divide-y divide-slate-100">
        {slices.map((slice) => {
          const pct = Math.round((slice.count / total) * 100);
          return (
            <div key={slice.label} className="py-2.5 flex items-center justify-between gap-4">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className={`w-2.5 h-2.5 rounded-sm shrink-0 ${slice.barColor}`} />
                <span className="text-sm text-slate-700 truncate">{slice.label}</span>
              </div>
              <div className="flex items-center gap-3 shrink-0 font-mono tabular-nums text-xs">
                <span className="font-semibold text-slate-900">{slice.count}</span>
                <span className="text-slate-400 w-9 text-right">{pct}%</span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export interface RevenueComparisonDatum {
  id: string;
  label: string;
  estimada: number;
  faturada: number;
  rateiosProcessados: number;
}

function formatBrlShort(val: number): string {
  return val.toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  });
}

export function RevenueComparisonChart({
  data,
}: {
  data: RevenueComparisonDatum[];
}) {
  const maxVal = Math.max(
    ...data.flatMap((d) => [d.estimada, d.faturada]),
    100
  );

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-end gap-5 text-xs text-slate-600">
        <div className="flex items-center gap-2">
          <span className="w-3 h-3 rounded-xs bg-slate-300 inline-block" />
          <span>Receita Estimada</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="w-3 h-3 rounded-xs bg-emerald-600 inline-block" />
          <span>Faturada (Rateios Processados)</span>
        </div>
      </div>

      <div className="space-y-3.5">
        {data.map((row) => {
          const estWidth = Math.max(2, Math.round((row.estimada / maxVal) * 100));
          const fatWidth =
            row.faturada > 0 ? Math.max(2, Math.round((row.faturada / maxVal) * 100)) : 0;
          const realizationPct =
            row.estimada > 0 ? Math.round((row.faturada / row.estimada) * 100) : 0;

          return (
            <div key={row.id} className="space-y-1.5">
              <div className="flex items-center justify-between gap-3 text-xs">
                <span className="font-medium text-slate-800 truncate">{row.label}</span>
                <div className="flex items-center gap-3 shrink-0 font-mono tabular-nums">
                  <span className="text-slate-500">
                    Est.: <strong className="text-slate-800">{formatBrlShort(row.estimada)}</strong>
                  </span>
                  <span className="text-emerald-700">
                    Fat.: <strong>{formatBrlShort(row.faturada)}</strong>
                  </span>
                  <span className="text-[11px] text-slate-400 w-10 text-right">
                    {realizationPct}%
                  </span>
                </div>
              </div>

              <div className="space-y-1">
                <div className="h-2.5 w-full bg-slate-100 rounded-sm overflow-hidden">
                  <div
                    style={{ width: `${estWidth}%` }}
                    className="h-full bg-slate-300 rounded-sm transition-all duration-300"
                    title={`Estimada: ${formatBrlShort(row.estimada)}`}
                  />
                </div>
                <div className="h-2.5 w-full bg-slate-100 rounded-sm overflow-hidden">
                  <div
                    style={{ width: `${fatWidth}%` }}
                    className="h-full bg-emerald-600 rounded-sm transition-all duration-300"
                    title={`Faturada (${row.rateiosProcessados} rateio(s)): ${formatBrlShort(row.faturada)}`}
                  />
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

