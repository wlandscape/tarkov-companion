import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// The rules are written at the top of the style sheet. Without this check,
// single values creep in until every screen looks a little different.
const css = readFileSync('src/v2/styles.css', 'utf8').replace(
  /\/\*[\s\S]*?\*\//g,
  '',
);
const rules = [...css.matchAll(/([^{};]+)\{([^{}]*)\}/g)].map(
  ([, selector, body]) => ({
    selector: selector!.trim().replace(/\s+/g, ' '),
    props: new Map(
      [...body!.matchAll(/([\w-]+):\s*([^;]+);/g)].map(
        ([, name, value]) => [name!, value!.replace(/\s+/g, ' ')] as const,
      ),
    ),
  }),
);
const wrong = (fits: (props: Map<string, string>) => boolean) =>
  rules.filter((r) => !fits(r.props)).map((r) => r.selector);
const px = (value: string) =>
  [...value.matchAll(/(-?[\d.]+)px/g)].map((m) => Number(m[1]));

describe('style sheet of the new version', () => {
  it('uses the sizes of the scale, each with its own line', () => {
    expect(rules.length).toBeGreaterThan(300);
    expect(
      wrong((p) => {
        const size = p.get('font-size'),
          line = p.get('line-height');
        if (!size) return true;
        if (size === '0') return true;
        const step = /^var\(--type-(s|m|l|xl|tag|count)\)$/.exec(size)?.[1];
        // A single sign in the middle of a mark needs no line.
        return (
          !!step &&
          (line === '1' ||
            line === `var(--line-${step})` ||
            // Names on the map and the name of the site.
            (step === 's' && line === 'var(--line-name)'))
        );
      }),
    ).toEqual([]);
  });

  it('has no lines of its own', () => {
    expect(
      wrong((p) =>
        /^(1|var\(--line-(s|m|l|xl|tag|count|read|name)\))$/.test(
          p.get('line-height') ?? '1',
        ),
      ),
    ).toEqual([]);
  });

  it('is never bolder than 500, and thin only for the clock', () => {
    expect(
      wrong((p) => /^(400|500)$/.test(p.get('font-weight') ?? '400')),
    ).toEqual(['.clock .remaining']);
  });

  it('keeps to the grid for the space inside and between', () => {
    expect(
      wrong((p) =>
        [...p]
          .filter(([name]) => /^(padding|margin|gap|column-gap)/.test(name))
          .flatMap(([, value]) => px(value).map(Math.abs))
          .every((n) => n % 4 === 0 || n === 1 || n === 2),
      ),
    ).toEqual([]);
  });

  it('rounds controls and marks, and nothing else by halves', () => {
    expect(
      wrong((p) =>
        /^(0|50%|var\(--(mark-)?radius\)|\d+px)$/.test(
          p.get('border-radius') ?? '0',
        ),
      ),
    ).toEqual([]);
    // In pixels: only the round ends of stops and of switches.
    expect(
      rules
        .filter((r) => /px$/.test(r.props.get('border-radius') ?? ''))
        .map((r) => r.selector),
    ).toEqual(['.mark-stop', ".layer > input[role='switch']"]);
  });

  it('marks what is pointed at or chosen without making it larger', () => {
    const about = rules.filter((r) =>
      /\.hot|\.selected|\.chosen/.test(r.selector),
    );
    expect(about.length).toBeGreaterThan(0);
    expect(
      about
        .filter((r) => r.props.has('scale') || r.props.has('font-size'))
        .map((r) => r.selector),
    ).toEqual([]);
  });
});
