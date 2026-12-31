import { describe, expect, it, vi } from 'vitest';
import {
  createLocalWorkspaceRepository,
  LOCAL_WORKSPACE_KEY,
} from '../src/repositories/localWorkspaceRepository';
import { emptyWorkspace } from '../src/repositories/workspaceRepository';
import type { WorkspaceData } from '../src/types/domain';

function setup() {
  const saved = new Map<string, string>();
  const repository = createLocalWorkspaceRepository(() => ({
    getItem: (key) => saved.get(key) ?? null,
    setItem: (key, value) => {
      saved.set(key, value);
    },
  }));
  return { saved, repository };
}

const timestamp = '2026-12-02T00:00:00Z';

describe('local workspace repository', () => {
  it('has no records before the first save', () => {
    expect(setup().repository.load()).toEqual(emptyWorkspace());
  });

  it('restores pins for multiple maps and task progress for each player', () => {
    const { repository } = setup();
    const data: WorkspaceData = {
      markers: [
        {
          id: 'local-1',
          mapId: 'yard',
          x: 50,
          y: 30,
          name: '集合',
          color: 'mint',
          createdBy: 'player-a',
          createdAt: timestamp,
          updatedAt: timestamp,
        },
        {
          id: 'local-2',
          mapId: 'ridge',
          x: 400,
          y: 82,
          name: '偵察',
          color: 'blue',
          createdBy: 'player-b',
          createdAt: timestamp,
          updatedAt: timestamp,
        },
      ],
      taskProgress: [
        {
          playerId: 'player-a',
          taskId: 'yard-rally',
          completed: true,
          updatedAt: timestamp,
        },
        {
          playerId: 'player-b',
          taskId: 'yard-rally',
          completed: false,
          updatedAt: timestamp,
        },
      ],
    };
    repository.save(data);
    expect(repository.load()).toEqual(data);
  });

  it.each([
    '{invalid',
    '{"version":2}',
    '{"version":1,"markers":[null],"taskProgress":[]}',
  ])(
    'reports damaged or unsupported storage without replacing it: %s',
    (raw) => {
      const { repository, saved } = setup();
      saved.set(LOCAL_WORKSPACE_KEY, raw);
      expect(() => repository.load()).toThrow();
      expect(saved.get(LOCAL_WORKSPACE_KEY)).toBe(raw);
    },
  );

  it('propagates writes rejected by the browser', () => {
    const setItem = vi.fn(() => {
      throw new Error('quota');
    });
    const repository = createLocalWorkspaceRepository(() => ({
      getItem: () => null,
      setItem,
    }));
    expect(() => repository.save(emptyWorkspace())).toThrow('quota');
  });
});
