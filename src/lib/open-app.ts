/**
 * Query flag that leaves the landing page for the workspace. `/` shows the
 * landing page by default (see `shouldShowWelcome` in src/main.tsx); a load
 * of `/?app` boots the app instead, remembers that for the tab's session,
 * and drops the flag from the address bar.
 */
export const OPEN_APP_PARAM = "app";

/** Where every "Open Bento" / "Open web app" link on the landing page goes. */
export const OPEN_APP_HREF = `/?${OPEN_APP_PARAM}`;

/** The landing page's own address: always shows it, even mid-session. */
export const WELCOME_HREF = "/welcome";
