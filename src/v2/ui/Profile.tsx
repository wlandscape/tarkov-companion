import { useApp } from '../context';
import type { Player } from '../logic/unlock';
import { wikiTraders } from '../data/places';
import { Segmented, TraderTag } from './parts';
import { judging } from '../data/usePrefs';

/** Level, faction and loyalty. Stored on this device and never shared. */
export function Profile() {
  const { prefs, setPrefs, player, catalog } = useApp();
  const own = prefs.player;
  const set = (part: Partial<Player>) =>
    setPrefs((now) => ({
      player: { ...now.player, ...part },
      known: true,
      judge: now.judge ?? true,
    }));
  const main = catalog.traders.filter(
    (t) =>
      wikiTraders.includes(t.name) &&
      !['Fence', 'Lightkeeper'].includes(t.name),
  );
  const fence = catalog.traders.find((t) => t.name === 'Fence');
  return (
    <div className="stack profile">
      <div className="fields">
        <label>
          レベル
          <input
            key={player.level}
            type="number"
            inputMode="numeric"
            min={1}
            max={79}
            defaultValue={player.level}
            onBlur={(e) => {
              const level = Math.round(Number(e.target.value));
              if (level >= 1 && level <= 79) set({ level });
              else e.target.value = String(player.level);
            }}
          />
        </label>
        <div>
          <span className="field-name">所属</span>
          <Segmented
            label="所属"
            value={own.faction}
            options={[
              ['', '未設定'],
              ['BEAR', 'BEAR'],
              ['USEC', 'USEC'],
            ]}
            change={(faction) => set({ faction })}
          />
        </div>
      </div>
      <div className="loyalty">
        {main.map((t) => (
          <div key={t.id}>
            <span className="grow">
              <TraderTag id={t.id} />
            </span>
            <Segmented
              label={t.name + ' の LL'}
              value={String(player.ll[t.id] ?? 1)}
              options={(['1', '2', '3', '4'] as const).map(
                (n) => [n as string, 'LL' + n] as const,
              )}
              change={(n) => set({ ll: { ...own.ll, [t.id]: Number(n) } })}
            />
          </div>
        ))}
      </div>
      {fence && (
        <label className="inline">
          Fence の評判(Scav カルマ)
          <input
            key={own.rep[fence.id] ?? 0}
            type="number"
            step="0.01"
            min={-7}
            max={20}
            defaultValue={own.rep[fence.id] ?? 0}
            onBlur={(e) => {
              const n = Number(e.target.value);
              if (e.target.value && Number.isFinite(n))
                set({ rep: { ...own.rep, [fence.id]: n } });
            }}
          />
        </label>
      )}
      <label className="inline">
        <input
          type="checkbox"
          checked={judging(prefs)}
          onChange={(e) => setPrefs({ judge: e.target.checked, known: true })}
        />
        着手できるかを、この内容で判定する
      </label>
      <p className="note">
        判定しないときは、受注中と完了のほかを「未着手」として同じように並べます。
      </p>
      <p className="note">
        この端末だけに保存し、仲間には見せません。受注中や完了にしたタスクから分かる分は自動で引き上げます。
      </p>
    </div>
  );
}
