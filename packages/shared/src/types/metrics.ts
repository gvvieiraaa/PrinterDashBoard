export interface StatusCount {
  label: string;
  value: number;
}

export interface ThroughputPoint {
  date: string;
  completedJobs: number;
  failedJobs: number;
}
