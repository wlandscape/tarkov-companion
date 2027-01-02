import { X } from 'lucide-react';
import type { CSSProperties } from 'react';
import { useApp } from '../context';
import { groupsOf, stopsOf } from '../logic/stops';
import { hues, stepTile } from '../map/glyphs';
import { Tiles } from '../map/Tiles';
import { StepPhoto } from '../pictures/WikiShots';
import { useExit } from './choice';

/** The steps to the chosen exit, when they are to be shown on the open map. */
export function useSteps() {
  const { map, steps } = useApp(),
    exit = useExit();
  return map && steps?.mapId === map.id && steps.exit === exit?.title
    ? stopsOf(map, exit)
    : [];
}

/** What has to be switched on before an exit opens, with a picture of each
 *  place. Lies below the map, which leaves room for it. */
export function Steps() {
  const { look, setSteps, steps } = useApp(),
    stops = useSteps();
  if (!stops.length) return null;
  const pages = [
    ...new Map(
      stops.flatMap(({ photos }) =>
        photos ? [[photos.page.split('#')[0]!, photos.page] as const] : [],
      ),
    ).values(),
  ];
  return (
    <section className="stops" aria-labelledby="stops" key={steps!.at}>
      <div className="stops-head">
        <h3 id="stops">「{steps!.exit}」を使うための手順</h3>
        <small>
          写真：英語版Wiki
          {pages.map((page) => (
            <a key={page} href={page} target="_blank" rel="noreferrer">
              「
              {decodeURIComponent(
                page.split('/wiki/')[1]!.split('#')[0]!,
              ).replace(/_/g, ' ')}
              」
            </a>
          ))}
          。ゲーム画像の権利はBattlestate Gamesにあります。
        </small>
        <button
          type="button"
          className="quiet square"
          aria-label="手順を閉じる"
          onClick={() => setSteps(null)}
        >
          <X />
        </button>
      </div>
      <ol>
        {groupsOf(stops).map((group) => (
          <li
            key={group[0]!.n}
            style={
              { '--after': (group[0]!.n - 1) * 400 + 'ms' } as CSSProperties
            }
          >
            {group[0]!.photos && (
              <StepPhoto of={group[0]!.photos} name={group[0]!.text} />
            )}
            {group.map(({ n, text, spot, title }) => (
              <button
                key={n}
                type="button"
                className="plain"
                disabled={!spot}
                title={spot && '地図で場所を見る'}
                onClick={() => look([spot!])}
              >
                <Tiles look="lever" tiles={[stepTile(n)]} color={hues.act} />
                <span>
                  {text}
                  {(spot?.floor || title) && (
                    <small>
                      {[spot?.storey ?? spot?.floor, title]
                        .filter(Boolean)
                        .join('・')}
                    </small>
                  )}
                </span>
              </button>
            ))}
          </li>
        ))}
      </ol>
    </section>
  );
}
