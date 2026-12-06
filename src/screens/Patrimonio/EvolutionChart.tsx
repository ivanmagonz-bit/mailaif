import { Area, AreaChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { formatMonthShort } from '../../domain/dates'
import { formatCents } from '../../domain/money'
import styles from './EvolutionChart.module.css'

interface Point {
  month: string
  cents: number
}

/** Evolución del patrimonio neto: una foto por mes + el mes en curso. */
export function EvolutionChart({ data }: { data: Point[] }) {
  const last = data.at(-1)
  return (
    <figure
      className={styles.chart}
      aria-label={`Evolución del patrimonio: ${data.length} meses, último ${last ? formatCents(last.cents) : ''}`}
    >
      <ResponsiveContainer width="100%" height={180}>
        <AreaChart data={data} margin={{ top: 12, right: 0, bottom: 0, left: 0 }}>
          <defs>
            <linearGradient id="nwFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--color-chart)" stopOpacity={0.35} />
              <stop offset="100%" stopColor="var(--color-chart)" stopOpacity={0} />
            </linearGradient>
          </defs>
          <XAxis
            dataKey="month"
            tickFormatter={formatMonthShort}
            tickLine={false}
            axisLine={false}
            tick={{ fontSize: 11, fill: 'var(--color-text-secondary)' }}
            minTickGap={24}
          />
          <YAxis dataKey="cents" hide domain={['dataMin', 'dataMax']} />
          <Tooltip
            formatter={(v) => [formatCents(Number(v)), 'Patrimonio']}
            labelFormatter={(m) => formatMonthShort(String(m))}
            contentStyle={{
              background: 'var(--color-card)',
              border: '0.5px solid var(--color-separator)',
              borderRadius: 10,
              fontSize: 13,
              fontFamily: 'var(--font-mono)',
            }}
          />
          <Area
            type="monotone"
            dataKey="cents"
            stroke="var(--color-chart)"
            strokeWidth={1.75}
            fill="url(#nwFill)"
            isAnimationActive={false}
          />
        </AreaChart>
      </ResponsiveContainer>
    </figure>
  )
}
