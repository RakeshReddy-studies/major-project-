import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import { formatINR } from '../../utils/formatCurrency';

export default function RevenueChart({ data = [] }) {
  return (
    <div className="rounded-2xl bg-white border border-slate-200 p-6 shadow-2xs">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h3 className="text-base font-bold text-slate-900">Revenue Trend</h3>
          <p className="text-xs text-slate-500">
            Computed server-side via MongoDB Aggregation Pipelines
          </p>
        </div>
      </div>

      {data.length === 0 ? (
        <div className="h-64 flex items-center justify-center text-sm text-slate-400">
          No paid transactions recorded yet.
        </div>
      ) : (
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={data}>
              <defs>
                <linearGradient id="unfazedRev" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#0F5149" stopOpacity={0.28} />
                  <stop offset="95%" stopColor="#0F5149" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
              <XAxis dataKey="period" tick={{ fontSize: 12, fill: '#64748B' }} />
              <YAxis
                tick={{ fontSize: 12, fill: '#64748B' }}
                tickFormatter={(v) => `₹${v}`}
              />
              <Tooltip
                formatter={(value) => [formatINR(value), 'Amount']}
                contentStyle={{ borderRadius: '12px', borderColor: '#E2E8F0' }}
              />
              <Area
                type="monotone"
                dataKey="gross"
                name="Gross Revenue"
                stroke="#0F5149"
                strokeWidth={2.5}
                fillOpacity={1}
                fill="url(#unfazedRev)"
              />
              <Area
                type="monotone"
                dataKey="net"
                name="Net Payout"
                stroke="#10B981"
                strokeWidth={2}
                fillOpacity={0}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}
