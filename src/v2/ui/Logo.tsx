/** The sign of this site: a pin of the map with a stencilled T. The file
 *  `v2/icon.svg` has the same shape for the tab of the browser. */
export const Logo = () => (
  <svg viewBox="0 0 32 32" aria-hidden="true">
    <path
      fill="currentColor"
      d="M16 31C8 23.6 3.5 18.3 3.5 12.8a12.5 12.5 0 0 1 25 0C28.5 18.3 24 23.6 16 31Z"
    />
    <path
      fill="var(--ground)"
      d="M8.6 7h14.8v4H8.6ZM14 12.6h4V22l-2 2.4-2-2.4Z"
    />
  </svg>
);
