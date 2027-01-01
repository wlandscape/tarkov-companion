/**
 * Pictures stay where their owner has put them. This site only keeps the link,
 * and shows nothing but pictures from these hosts. The page policy names the
 * same ones, see vite.v2.config.ts.
 */
export const pictureHosts = [
  'https://lh3.googleusercontent.com',
  'https://raw.githubusercontent.com',
  'https://i.imgur.com',
];
/** Gives out the lists of pictures that a group keeps in a spreadsheet. */
export const sheetHost = 'https://docs.google.com';

export interface Hosted {
  /** The picture itself. */
  src: string;
  /** The page with the picture, in one spelling for all links to it. */
  page: string;
  host: string;
}
const urlOf = (link: string) => {
  try {
    const url = new URL(link.trim());
    return /^https?:$/.test(url.protocol) ? url : null;
  } catch {
    return null;
  }
};

/** Reads a link that somebody copied from one of the hosts. */
export function hosted(link: string): Hosted | null {
  const url = urlOf(link);
  if (!url) return null;
  const path = url.pathname;
  switch (url.hostname) {
    case 'drive.google.com':
    case 'lh3.googleusercontent.com': {
      const id =
        /\/d\/([\w-]{20,100})(?:[/=]|$)/.exec(path)?.[1] ??
        /^[\w-]{20,100}$/.exec(url.searchParams.get('id') ?? '')?.[0];
      return id
        ? {
            src: 'https://lh3.googleusercontent.com/d/' + id + '=w1600',
            page: 'https://drive.google.com/file/d/' + id + '/view',
            host: 'Googleドライブ',
          }
        : null;
    }
    case 'github.com':
    case 'raw.githubusercontent.com': {
      const [, repo, file] =
        (url.hostname === 'github.com'
          ? /^((?:\/[\w.-]+){2})\/(?:blob|raw)(\/[^/]+\/.+)$/
          : /^((?:\/[\w.-]+){2})(\/[^/]+\/.+)$/
        ).exec(path) ?? [];
      return file && /\.(png|jpe?g|webp|gif|avif)$/i.test(file)
        ? {
            src: 'https://raw.githubusercontent.com' + repo + file,
            page: 'https://github.com' + repo + '/blob' + file,
            host: 'GitHub',
          }
        : null;
    }
    case 'imgur.com':
    case 'i.imgur.com': {
      const [, id, type = '.jpg'] =
        /^\/(\w{5,10})(\.(?:png|jpe?g|webp|gif))?$/i.exec(path) ?? [];
      return id
        ? {
            src: 'https://i.imgur.com/' + id + type,
            page: 'https://i.imgur.com/' + id + type,
            host: 'Imgur',
          }
        : null;
    }
  }
  return null;
}

/** A spreadsheet and the number of its page, out of a link to it. */
export function sheetIn(link: string) {
  const url = urlOf(link);
  const id =
    url?.hostname === 'docs.google.com' &&
    /^\/spreadsheets\/(?:u\/\d+\/)?d\/([\w-]{20,100})(?:\/|$)/.exec(
      url.pathname,
    )?.[1];
  if (!id) return null;
  const page = /[#?&]gid=(\d{1,12})/.exec(url.hash + url.search)?.[1];
  return id + '/' + (page ?? '0');
}
export const isSheet = (text: string) => /^[\w-]{20,100}\/\d{1,12}$/.test(text);
const parts = (sheet: string) => sheet.split('/') as [string, string];
export const sheetPage = (sheet: string) => {
  const [id, page] = parts(sheet);
  return sheetHost + '/spreadsheets/d/' + id + '/edit#gid=' + page;
};
export const sheetData = (sheet: string) => {
  const [id, page] = parts(sheet);
  return (
    sheetHost +
    '/spreadsheets/d/' +
    id +
    '/gviz/tq?tqx=out:csv&headers=0&gid=' +
    page
  );
};
