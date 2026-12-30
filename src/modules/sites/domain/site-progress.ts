export interface SiteTaskProgress {
  status: string;
  progress: { progressPercent: number }[];
}

export function calculateWorkProgress(
  tasks: SiteTaskProgress[],
): number | null {
  const counted = tasks.filter((task) => task.status !== 'ANNULEE');
  if (counted.length === 0) return null;

  const total = counted.reduce(
    (sum, task) =>
      sum +
      (task.status === 'TERMINEE'
        ? 100
        : (task.progress[0]?.progressPercent ?? 0)),
    0,
  );
  return Math.round(total / counted.length);
}
