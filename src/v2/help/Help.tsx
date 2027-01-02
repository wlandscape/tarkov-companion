import { useEffect, useRef, useState } from 'react';
import { useApp } from '../context';
import { layerNames } from '../data/usePrefs';
import { ExitLegend } from '../raid/Exits';
import { Sign } from '../raid/Sign';
import { go } from '../ui/route';
import {
  flow,
  pages,
  type HelpPage,
  type PageKey,
  type Picture,
} from './pages';
import frames from './pictures/frames.json';

const files = import.meta.glob<string>('./pictures/*.webp', {
  eager: true,
  import: 'default',
  query: '?url',
});
const isPage = (key: string): key is PageKey => key in pages;

/** A picture of the site. The numbered frames are drawn here, so that they stay
 *  sharp and can answer to the steps beside them. */
function Shot({
  picture,
  alt,
  from = 1,
  hot,
}: {
  picture: Picture;
  alt: string;
  from?: number;
  hot?: number;
}) {
  const { size, marks } = frames[picture];
  return (
    <div className="help-shot" style={{ aspectRatio: size.join(' / ') }}>
      <img
        src={files['./pictures/' + picture + '.webp']}
        alt={alt}
        width={size[0]}
        height={size[1]}
      />
      {marks.map(([x, y, width, height], i) => (
        <i
          key={i}
          aria-hidden="true"
          className={hot === i ? 'hot' : undefined}
          style={{
            left: x + '%',
            top: y + '%',
            width: width + '%',
            height: height + '%',
          }}
        >
          <b>{from + i}</b>
        </i>
      ))}
    </div>
  );
}

/** The part of a picture that matters, filling the width. */
function Crop({ picture, view: [x, y, part] }: (typeof flow)[number]) {
  const [width, height] = frames[picture].size as [number, number];
  const zoom = 100 / part;
  return (
    <div className="help-crop">
      <img
        src={files['./pictures/' + picture + '.webp']}
        alt=""
        style={{
          width: 100 * zoom + '%',
          left: -x * zoom + '%',
          // In percent of the height of the box, which is 1.6 times as wide.
          top: -y * zoom * (height / width) * 1.6 + '%',
        }}
      />
    </div>
  );
}

function Part({
  picture,
  alt,
  steps,
  from,
}: NonNullable<HelpPage['parts']>[number] & { from: number }) {
  const [hot, point] = useState<number>();
  return (
    <section className="help-part">
      <Shot picture={picture} alt={alt} from={from} hot={hot} />
      <ol start={from}>
        {steps.map(([title, text], i) => (
          <li
            key={title}
            onMouseEnter={() => point(i)}
            onMouseLeave={() => point(undefined)}
          >
            <i className="help-number" aria-hidden="true">
              {from + i}
            </i>
            <div>
              <h2>{title}</h2>
              <p>{text}</p>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}

/** One raid in pictures. Each opens the page that tells more. */
const Flow = () => (
  <ol className="help-flow">
    {flow.map((step, i) => (
      <li key={step.page}>
        <a href={'#/help/' + step.page}>
          <Crop {...step} />
          <span>
            <i className="help-number" aria-hidden="true">
              {i + 1}
            </i>
            <b>{step.title}</b>
          </span>
        </a>
        <p>{step.text}</p>
      </li>
    ))}
  </ol>
);

/** How to use the site, in pictures of it: one page for each thing to do. */
export function Help({ part }: { part: string }) {
  const { room, book, teach, setPrefs, setSteps } = useApp();
  const key =
      isPage(part) && (part !== 'crew' || room.possible) ? part : 'flow',
    page = pages[key];
  const keys = (Object.keys(pages) as PageKey[]).filter(
      (k) => k !== 'crew' || room.possible,
    ),
    next = keys[keys.indexOf(key) + 1];
  const top = useRef<HTMLElement>(null);
  useEffect(() => {
    top.current?.scrollTo?.(0, 0);
  }, [key]);
  const parts = page.parts ?? [];
  return (
    <div className="help">
      <nav aria-label="使い方の項目">
        {keys.map((k) => (
          <a
            key={k}
            href={'#/help/' + k}
            aria-current={k === key ? 'page' : undefined}
          >
            {pages[k].title}
          </a>
        ))}
      </nav>
      <article ref={top}>
        <header>
          <h1>{page.title}</h1>
          <p>{page.lead}</p>
          {/* A raid has no room for the guide. */}
          {page.lesson && !book.start && (
            <button
              type="button"
              onClick={() => {
                teach(page.lesson!);
                // The steps to an exit would cover what comes next.
                setSteps(null);
                setPrefs({ folded: false });
                go('raid');
              }}
            >
              地図で順番に試す
            </button>
          )}
        </header>
        {key === 'flow' && <Flow />}
        {parts.map((p, i) => (
          <Part
            key={p.picture}
            {...p}
            from={
              1 +
              parts.slice(0, i).reduce((n, { steps }) => n + steps.length, 0)
            }
          />
        ))}
        {page.legend && (
          <section className="help-signs">
            <h2>アイコンの意味</h2>
            <dl>
              {page.legend.map(([layer, text]) => (
                <div key={layer}>
                  <dt>
                    <Sign layer={layer} />
                    {layerNames[layer]}
                  </dt>
                  <dd>{text}</dd>
                </div>
              ))}
            </dl>
            <h2>脱出地点の種類</h2>
            <ul className="symbols">
              <ExitLegend />
            </ul>
          </section>
        )}
        {page.words && (
          <dl className="help-words">
            {page.words.map(([word, text]) => (
              <div key={word}>
                <dt>{word}</dt>
                <dd>{text}</dd>
              </div>
            ))}
          </dl>
        )}
        {page.more && (
          <section className="help-more">
            {parts.length > 0 && <h2>知っておくと便利なこと</h2>}
            <ul>
              {page.more.map((text) => (
                <li key={text}>{text}</li>
              ))}
            </ul>
          </section>
        )}
        {(next || page.links) && (
          <footer>
            {page.links?.map(([name, path]) => (
              <a key={path} className="button" href={'#/' + path}>
                {name}
              </a>
            ))}
            {next && (
              <a href={'#/help/' + next}>次の項目：{pages[next].title}</a>
            )}
            {(parts.length > 0 || key === 'flow') && (
              <p className="note">
                画像の地図：Shebukaほか（CC BY-NC-SA 4.0）。時刻や件数は例です。
              </p>
            )}
          </footer>
        )}
      </article>
    </div>
  );
}
