/** Encrypted pictures of the wiki, made by scripts/wiki-pictures.ts. */
const files = import.meta.glob<string>('./wiki/*.bin', {
  eager: true,
  query: '?url',
  import: 'default',
});
/** Address of each file by its name. Empty if the site has no such pictures. */
export const sealed = new Map(
  Object.entries(files).map(([path, url]) => [
    path.slice(path.lastIndexOf('/') + 1, -4),
    url,
  ]),
);
