/**
 * The way to the version that is on trial. It opens in a tab of its own,
 * because leaving this page would end the login.
 */
export const NewVersion = () => (
  <a
    className="new-version"
    href={import.meta.env.BASE_URL + 'v2/'}
    target="_blank"
    rel="noreferrer"
    title="ログインなしで使える新しい版を別のタブで開きます。この版の記録は変わりません。"
  >
    新しい版<small>試験中</small>
  </a>
);
