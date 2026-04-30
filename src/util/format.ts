export function getGreeting(date = new Date()): string {
  const h = date.getHours();
  if (h < 5) { return 'Still up?'; }
  if (h < 12) { return 'Good morning'; }
  if (h < 18) { return 'Good afternoon'; }
  return 'Good evening';
}

export function getDateDisplay(date = new Date()): string {
  return date.toLocaleDateString('en-US', {
    weekday: 'long', year: 'numeric', month: 'long', day: 'numeric'
  });
}

export function timeAgo(iso: string, now = new Date()): string {
  const ms = now.getTime() - new Date(iso).getTime();
  const s = Math.max(1, Math.floor(ms / 1000));
  if (s < 60) { return `${s}s ago`; }
  const m = Math.floor(s / 60);
  if (m < 60) { return `${m}m ago`; }
  const h = Math.floor(m / 60);
  if (h < 24) { return `${h}h ago`; }
  const d = Math.floor(h / 24);
  if (d < 30) { return `${d}d ago`; }
  return new Date(iso).toLocaleDateString();
}
