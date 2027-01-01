// @vitest-environment jsdom
import { renderHook, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { useDrawing } from '../../src/v2/map/drawings';
import { catalog } from './fixture';

const [customs] = catalog().maps;
afterEach(() => vi.unstubAllGlobals());

it('reports a failed drawing so that the dots take over, then tries again', async () => {
  vi.stubGlobal('fetch', vi.fn().mockRejectedValue(Error('offline')));
  const first = renderHook(() => useDrawing(customs, ''));
  await waitFor(() => expect(first.result.current?.failed).toBe(true));
  first.unmount();
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => new Response('<svg></svg>')),
  );
  const second = renderHook(() => useDrawing(customs, ''));
  await waitFor(() =>
    expect(second.result.current?.image).toBeInstanceOf(Blob),
  );
});
it('has no drawing for maps without a usable picture', () => {
  const maze = { ...customs!, key: 'the-labyrinth' };
  expect(renderHook(() => useDrawing(maze, '')).result.current).toBeNull();
});
