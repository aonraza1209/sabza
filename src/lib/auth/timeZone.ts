/** The device's time zone, e.g. 'Asia/Dubai'. Browsers that hide it report UTC or nothing. */
export function deviceTimeZone(): string {
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  return !zone || zone === 'UTC' || zone.startsWith('Etc/') ? 'Asia/Dubai' : zone;
}
