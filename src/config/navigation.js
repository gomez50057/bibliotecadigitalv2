export const MAIN_NAV_LINKS = [
  // { href: "/", label: "Biblioteca", match: "/" }
];

export function isActivePath(pathname, match) {
  return match === "/" ? pathname === match : pathname.startsWith(match);
}
