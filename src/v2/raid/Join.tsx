import { readPlan } from '../logic/codes';
import { progressOf } from '../logic/progress';
import { Code, Dialog, TraderTag } from '../ui/parts';
import { useApp } from '../context';
import { go } from '../ui/route';

/** Opens a plan that a teammate sent as a link. Nothing changes until agreed. */
export function Join({ parts }: { parts: string[] }) {
  const { catalog, mode, setMode, book, data, choose, guide } = useApp();
  const { openMap, survey } = useApp();
  const close = () => go('raid', true);
  if (!catalog.tasks.length) return null;
  const plan = readPlan(parts, catalog);
  if (!plan?.map || (!plan.tasks.length && !plan.unknown))
    return (
      <Dialog title="仲間の計画" close={close}>
        <p>リンクを読み取れません。もう一度送ってもらってください。</p>
      </Dialog>
    );
  if (plan.mode !== mode) {
    const name = plan.mode === 'pve' ? 'PvE' : 'PvP';
    return (
      <Dialog title="仲間の計画" close={close}>
        <p>
          この計画は{name}用です。表示するには、ゲームモードを切り替えます。
        </p>
        <div className="dialog-foot">
          <button type="button" onClick={close}>
            閉じる
          </button>
          <button
            type="button"
            className="primary"
            onClick={() => setMode(plan.mode)}
          >
            {name}に切り替える
          </button>
        </div>
      </Dialog>
    );
  }
  const { map, tasks, unknown } = plan;
  // A task counts as the own one once it is held or already in the own plan.
  const own = tasks.filter((t) => {
    const p = progressOf(book, t.id);
    return p.status === 'active' || (p.status === 'open' && p.chosen);
  });
  return (
    <Dialog title={'仲間の計画：' + map.name} close={close}>
      <ul className="links">
        {tasks.map((t) => (
          <li key={t.id}>
            <span className="plan-task">
              <Code task={t} />
              <span className="grow">{t.name}</span>
              <TraderTag id={t.trader} />
              {own.includes(t) && <span className="note">自分のタスク</span>}
            </span>
          </li>
        ))}
      </ul>
      {unknown > 0 && (
        <p role="alert">
          {unknown}
          件のタスクが、このブラウザのデータにありません。
          <button
            type="button"
            className="link"
            disabled={data.phase === 'load'}
            onClick={() => void data.refresh()}
          >
            データを更新する
          </button>
        </p>
      )}
      <p className="note">
        自分が受注中か追加済みのもの以外は、「仲間のタスク」として追加します。仲間のタスクに付けたチェックは、自分の記録には反映されません。
      </p>
      <div className="dialog-foot">
        <button type="button" onClick={close}>
          追加しない
        </button>
        <button
          type="button"
          className="primary"
          disabled={!tasks.length}
          onClick={() => {
            const theirs = tasks.filter((t) => !own.includes(t));
            if (own.length) choose(own, true);
            if (theirs.length) guide(theirs, true);
            openMap(map.id);
            survey();
            close();
          }}
        >
          レイドに追加する
        </button>
      </div>
    </Dialog>
  );
}
