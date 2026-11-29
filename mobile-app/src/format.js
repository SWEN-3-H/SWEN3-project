// Das Backend liefert createdAt als ISO-Text (Instant) oder als Zahl.
export function formatDate(value) {
  if (value === null || value === undefined) {
    return '-';
  }

  let date;
  if (typeof value === 'number') {
    date = new Date(value < 1e11 ? value * 1000 : value);
  } else {
    // Nachkommastellen auf 3 Stellen kuerzen, damit jede JS-Engine den Text versteht.
    const normalized = String(value).replace(/\.(\d+)/, (_, digits) => '.' + (digits + '000').slice(0, 3));
    date = new Date(normalized);
  }

  if (isNaN(date.getTime())) {
    return '-';
  }

  const pad = (n) => String(n).padStart(2, '0');
  return (
    `${pad(date.getDate())}.${pad(date.getMonth() + 1)}.${date.getFullYear()} ` +
    `${pad(date.getHours())}:${pad(date.getMinutes())}`
  );
}

export function sortLabels(labels) {
  return [...(labels || [])].sort((a, b) => a.name.localeCompare(b.name));
}
