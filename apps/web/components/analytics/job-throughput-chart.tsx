'use client';

import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';

interface JobThroughputChartProps {
  data: {
    date: string;
    completedJobs: number;
    failedJobs: number;
  }[];
}

export function JobThroughputChart({ data }: JobThroughputChartProps): React.JSX.Element {
  return (
    <div className="h-[320px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data}>
          <CartesianGrid strokeDasharray="3 3" stroke="#d9dfd1" />
          <XAxis dataKey="date" stroke="#5b6470" />
          <YAxis allowDecimals={false} stroke="#5b6470" />
          <Tooltip />
          <Bar dataKey="completedJobs" name="Completed" fill="#173f2c" radius={[6, 6, 0, 0]} />
          <Bar dataKey="failedJobs" name="Failed" fill="#d9485f" radius={[6, 6, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
