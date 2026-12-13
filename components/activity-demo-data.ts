import { addDay, emptyBucket, inclusiveDays, type DayBucket } from "@/lib/activity-distribution";

export const firstMonth = "2026-09";
export const lastDay = "2026-11-30";

// Cada perfil indica las aperturas típicas por hora, desde las 7 hasta las 20.
export const stands = [
  { id: 1, name: "Caja", destination: "Reseña de Google", x: 26, y: 26, hours: [1, 4, 7, 4, 2, 3, 6, 5, 3, 2, 4, 5, 2, 1] },
  { id: 2, name: "Mesón", destination: "WhatsApp", x: 71, y: 26, hours: [0, 3, 3, 2, 2, 5, 4, 2, 1, 1, 2, 3, 2, 0] },
  { id: 3, name: "Mesa 1", destination: "Carta digital", x: 18, y: 72, hours: [0, 1, 2, 1, 1, 2, 5, 3, 1, 1, 2, 1, 1, 0] },
  { id: 4, name: "Mesa 2", destination: "Carta digital", x: 50, y: 72, hours: [0, 1, 1, 2, 2, 2, 3, 2, 1, 0, 1, 2, 1, 0] },
  { id: 5, name: "Terraza", destination: "Instagram", x: 82, y: 72, hours: [0, 0, 1, 1, 1, 1, 2, 3, 1, 2, 4, 5, 3, 1] },
];

type RecordsByDate = Record<string, DayBucket>;
export const activity: RecordsByDate = {};
export const byStand: Record<number, RecordsByDate> = {};

// Variación fija por día, hora y ubicación para que todos los totales coincidan.
const firstDay = firstMonth + "-01";
const length = inclusiveDays(firstDay, lastDay);
for (let day = 0; day < length; day++) {
  const date = new Date(firstDay);
  date.setUTCDate(day + 1);
  const iso = date.toISOString().slice(0, 10);
  const demand = [0.7, 0.43, 0.55, 0.69, 0.77, 1.03, 1.25][date.getUTCDay()];
  activity[iso] = emptyBucket();
  for (const stand of stands) {
    // El café de ejemplo cierra la terraza los martes.
    if (stand.id === 5 && date.getUTCDay() === 2) continue;
    const factor = demand * (0.78 + ((day * 17 + stand.id * 7) % 11) / 20);
    const bucket = emptyBucket();
    stand.hours.forEach((base, hour) => {
      const count = Math.floor(base * factor + ((day * 3 + hour * 7 + stand.id) % 10) / 10);
      bucket.hours[hour + 7] = count;
      bucket.total += count;
    });
    bucket.destinations["dest:" + stand.destination] = bucket.total;
    bucket.tags[stand.id] = bucket.total;
    (byStand[stand.id] ??= {})[iso] = bucket;
    addDay(activity[iso], bucket);
  }
}
