"use client";

import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, Legend,
} from "recharts";
import { statusLabel, categoryLabel } from "@/lib/constants";
import type { Category, Status } from "@prisma/client";

// Recharts renders in the browser, so this must be a client component.
// The counting already happened in Postgres (see /api/stats) — this file only
// draws what it is handed.

const STATUS_COLOR: Record<string, string> = {
  OPEN: "#B45309",
  IN_PROGRESS: "#1D4ED8",
  RESOLVED: "#15803D",
};

export function StatusPie({ data }: { data: { key: Status; count: number }[] }) {
  const rows = data.map((d) => ({ name: statusLabel(d.key), value: d.count, key: d.key }));
  return (
    <ResponsiveContainer width="100%" height={260}>
      <PieChart>
        <Pie data={rows} dataKey="value" nameKey="name" innerRadius={58} outerRadius={92} paddingAngle={2}>
          {rows.map((r) => (
            <Cell key={r.key} fill={STATUS_COLOR[r.key] ?? "#767C88"} stroke="none" />
          ))}
        </Pie>
        <Tooltip contentStyle={{ borderRadius: 6, border: "1px solid #DDE0E5", fontSize: 13 }} />
        <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />
      </PieChart>
    </ResponsiveContainer>
  );
}

export function CategoryBars({ data }: { data: { key: Category; count: number }[] }) {
  const rows = [...data]
    .sort((a, b) => b.count - a.count)
    .map((d) => ({ name: categoryLabel(d.key), count: d.count }));
  return (
    <ResponsiveContainer width="100%" height={300}>
      <BarChart data={rows} layout="vertical" margin={{ left: 22, right: 16, top: 4, bottom: 4 }}>
        <CartesianGrid horizontal={false} stroke="#DDE0E5" />
        <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: "#767C88" }} />
        <YAxis
          type="category"
          dataKey="name"
          width={92}
          tick={{ fontSize: 11, fill: "#3F4450" }}
          axisLine={false}
          tickLine={false}
        />
        <Tooltip
          cursor={{ fill: "#F1F2F4" }}
          contentStyle={{ borderRadius: 6, border: "1px solid #DDE0E5", fontSize: 13 }}
        />
        <Bar dataKey="count" fill="#16181D" radius={[0, 3, 3, 0]} barSize={16} />
      </BarChart>
    </ResponsiveContainer>
  );
}
