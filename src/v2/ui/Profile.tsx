import { useApp } from '../context';
import type { Player } from '../logic/unlock';
import { wikiTraders } from '../data/places';
import { Segmented, TraderTag } from './parts';
import { judging } from '../data/usePrefs';

/** Level, faction and loyalty. Stored on this device and never shared. */
export function Profile({ short = false }: { short?: boolean }) {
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
      !['Fence', 'Lightkeeper', 'Ref'].includes(t.name),
  );
  const fence = catalog.traders.find((t) => t.name === 'Fence');
  return (
    <div className="stack profile">
      <div className="fields">
        <label>
          プレイヤーレベル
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
              label={t.name + 'のLL'}
              value={String(player.ll[t.id] ?? 1)}
              options={(['1', '2', '3', '4'] as const).map(
                (n) => [n as string, 'LL' + n] as const,
              )}
              change={(n) => set({ ll: { ...own.ll, [t.id]: Number(n) } })}
            />
          </div>
        ))}
      </div>
      {fence && !short && (
        <label className="inline">
          Fenceの信頼度（Scavカルマ）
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
      {!short && (
        <>
          <label className="inline">
            <input
              type="checkbox"
              checked={judging(prefs)}
              onChange={(e) =>
                setPrefs({ judge: e.target.checked, known: true })
              }
            />
            受注可能なタスクと未解放のタスクを分けて表示する
          </label>
          <p className="note">
            オフにすると、受注中と完了以外のタスクはすべて「未受注」と表示されます。
          </p>
          <p className="note">
            LLはトレーダーのロイヤリティレベルです。受注中または完了にしたタスクから分かるレベルとLLは、自動で反映されます。入力した内容はこのブラウザだけに保存され、仲間には共有されません。
          </p>
        </>
      )}
    </div>
  );
}
