/** Open V2 separately so that the V1 sign-in stays active. */
export const NewVersion = () => (
  <a
    className="new-version"
    href="../"
    target="_blank"
    rel="noreferrer"
    title="ログインなしで使えるV2を別のタブで開きます。"
  >
    現行版を開く<small>V2</small>
  </a>
);
