const sun =
  '<circle cx="12" cy="12" r="4.8" fill="#ffc241"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/>';
const cloud = '<path d="M7 16a4.7 4.7 0 1 1 .6-9.3A6 6 0 0 1 19 9a3.5 3.5 0 0 1-.5 7Z" fill="#cff0fa"/>';
const paths: Record<string, string> = {
  clear: sun,
  noon: sun,
  night:
    '<path d="M19 17A9 9 0 0 1 8 4a9.2 9.2 0 1 0 11 13Z" fill="#efba45"/><path d="M17 4v6m-3-3h6"/>',
  overcast: cloud,
  rain: cloud + '<path d="M7 19l-1 2m7-2-1 2m7-2-1 2"/>',
  breezy:
    '<path d="M2 8h9a2.7 2.7 0 1 0-2.6-3M4 12h15a2.6 2.6 0 1 0-2.6-3M2 16h11a2.6 2.6 0 1 1-2.6 3"/>',
  sunrise:
    '<path d="M2 18h20M5 21h14M5.5 15a6.5 6.5 0 0 1 13 0M2 11l1 .5M21 11l-1 .5M12 8V1m-3 3 3-3 3 3"/>',
  sunset:
    '<path d="M2 18h20M5 21h14M5.5 15a6.5 6.5 0 0 1 13 0M2 11l1 .5M21 11l-1 .5M12 1v6m-3-3 3 3 3-3"/>',
  muted: '<path d="M3 9h4l5-5v16l-5-5H3ZM16.5 10l5 5m0-5-5 5"/>',
  sound: '<path d="M2 9h4l6-5v16l-6-5H2ZM16 8q3 4 0 8m3-11q5 7 0 14"/>',
  bell: '<path d="M10 4a2 2 0 0 1 4 0M5 13c0-6 2-8.7 7-8.7S19 7 19 13l2 4H3ZM10 20q2 2.7 4 0" fill="#ffbd54"/><path d="M11.5 16.5l-1-2 2-1.2-.8-2"/>',
  journal:
    '<path d="M12 6v15C9 18.4 5.5 18 2 19V4c3-.8 7-.5 10 2Zm0 0c3-2.5 7-2.8 10-2v15c-3.5-1-7-.6-10 2"/><path d="M16 5v6l2-1.3 1.6.9V4" fill="#ed7c40"/>',
  help: '<circle cx="12" cy="12" r="9.2"/><path d="M9 9a3 3 0 0 1 6 .3c0 2-3 2-3 4m0 3.1v.2"/>',
  hide: '<path d="M8 4H4v4M16 4h4v4M4 16v4h4m12-4v4h-4M9.5 12h5"/>',
  show: '<path d="M4 8h4V4m12 4h-4V4M8 20v-4H4m16 0h-4v4"/>',
  reset:
    '<circle cx="12" cy="12" r="7.5"/><circle cx="12" cy="12" r="2.5"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3"/>',
  map: '<path d="m2 5 7-2 6 2 7-2v16l-7 2-6-2-7 2ZM9 3v16m6-14v16"/>',
  close: '<path d="m5 5 14 14M19 5 5 19"/>',
  auto: '<path d="M4 11A8 8 0 1 1 6 17M3 5l1 6 5-2M12 7v5l3 2"/>',
};
export const icon = (key: string) =>
  '<svg aria-hidden="true" viewBox="0 0 24 24" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" fill="none" stroke-width="2.1">' +
  paths[key] +
  "</svg>";
