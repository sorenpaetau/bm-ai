/**
 * B&M builds every page (Jens, Dec 13 2026: "B&M should be in charge of building the landing pages ...
 * hide Create a page"). Only B&M staff, working in a winery's portal from the admin page, create pages,
 * copy them for the next wine or ask the AI for a fresh draft. Wineries review and edit their pages, ask
 * B&M for changes or more pages, then approve and publish.
 */
export function canBuildPages(user: { staff?: boolean }): boolean {
  return Boolean(user.staff);
}
