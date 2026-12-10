export type DayBucket = {
  total: number;
  hours: number[];
  buttonClicks: Record<string, number>;
  destinations: Record<string, number>;
  tags: Record<number, number>;
};

export function emptyBucket(): DayBucket {
  return { total: 0, hours: Array(24).fill(0), destinations: {}, tags: {}, buttonClicks: {} };
}

export function addDay(sum: DayBucket, day: DayBucket) {
  sum.total += day.total;
  day.hours.forEach((amount, h) => { sum.hours[h] += amount; });
  for (const [key, amount] of Object.entries(day.destinations)) sum.destinations[key] = (sum.destinations[key] ?? 0) + amount;
  for (const [key, amount] of Object.entries(day.buttonClicks)) sum.buttonClicks[key] = (sum.buttonClicks[key] ?? 0) + amount;
  for (const [key, amount] of Object.entries(day.tags)) {
    const id = Number(key);
    sum.tags[id] = (sum.tags[id] ?? 0) + amount;
  }
}

export function sumDays(records: Record<string, DayBucket>, dates: string[]) {
  const sum = emptyBucket();
  for (const date of dates) {
    const day = records[date];
    if (!day) continue;
    addDay(sum, day);
  }
  return sum;
}

export function inclusiveDays(first: string, last: string) {
  return 1 + (Date.parse(last + "T00:00:00Z") - Date.parse(first + "T00:00:00Z")) / 86_400_000;
}
