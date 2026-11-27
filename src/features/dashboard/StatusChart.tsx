import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { Schemas } from "@/api/types";

type Counts = Schemas["StatusCountsDto"];

export function StatusChart({ posts, projects }: { posts: Counts; projects: Counts }) {
  const rows = (["draft", "scheduled", "published", "archived"] as const).map((key) => ({
    status: key.charAt(0).toUpperCase() + key.slice(1),
    Posts: posts[key],
    Projects: projects[key],
  }));
  const summary = rows.map((x) => `${x.status}: ${x.Posts} posts, ${x.Projects} projects`).join(". ");

  return (
    <>
      {/* The same numbers as text, for screen readers. */}
      <p className="sr-only">{summary}</p>
      <div aria-hidden className="h-56">
        <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 400, height: 224 }}>
          <BarChart
            data={rows}
            margin={{ top: 4, right: 4, bottom: 0, left: -24 }}
            accessibilityLayer={false}
          >
            <CartesianGrid stroke="var(--line)" vertical={false} />
            <XAxis dataKey="status" tick={{ fill: "var(--muted)", fontSize: 11 }} stroke="var(--line)" />
            <YAxis allowDecimals={false} tick={{ fill: "var(--muted)", fontSize: 11 }} stroke="var(--line)" />
            <Tooltip
              cursor={{ fill: "var(--surface)" }}
              contentStyle={{
                background: "var(--raised)",
                border: "1px solid var(--line)",
                color: "var(--ink)",
                fontSize: 12,
              }}
            />
            <Legend
              wrapperStyle={{ fontSize: 12 }}
              formatter={(value) => <span style={{ color: "var(--ink)" }}>{value}</span>}
            />
            <Bar dataKey="Posts" fill="var(--accent)" radius={[3, 3, 0, 0]} isAnimationActive={false} />
            <Bar dataKey="Projects" fill="var(--success)" radius={[3, 3, 0, 0]} isAnimationActive={false} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </>
  );
}
