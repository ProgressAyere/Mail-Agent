// Calendar tool. For now it only suggests free slots from working hours.
// Replace with real Google Calendar freebusy later.
export function getFreeSlots(workingHours, count = 3) {
  const wh = workingHours || { start: '09:00', end: '17:00', days: [1, 2, 3, 4, 5] };
  const startHour = parseInt((wh.start || '09:00').split(':')[0], 10);
  const endHour = parseInt((wh.end || '17:00').split(':')[0], 10);
  const hours = [startHour + 1, Math.min(startHour + 5, endHour - 1)];

  const slots = [];
  const day = new Date();
  for (let i = 1; i <= 10 && slots.length < count; i++) {
    const d = new Date(day);
    d.setDate(day.getDate() + i);
    if (!(wh.days || [1, 2, 3, 4, 5]).includes(d.getDay())) continue;
    for (const h of hours) {
      if (slots.length >= count) break;
      const start = new Date(d);
      start.setHours(h, 0, 0, 0);
      const end = new Date(start.getTime() + 30 * 60 * 1000);
      slots.push({ start: start.toISOString(), end: end.toISOString() });
    }
  }
  return slots;
}
