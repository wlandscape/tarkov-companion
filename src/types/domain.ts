export interface Point {
  x: number;
  y: number;
}

export interface GameMap {
  id: string;
  name: string;
  image: string;
  width: number;
  height: number;
}

export const markerColors = {
  amber: { name: '黄', hex: '#f0cb76' },
  mint: { name: '緑', hex: '#81d4ae' },
  blue: { name: '青', hex: '#84bfff' },
  rose: { name: '赤', hex: '#ff9b9f' },
} as const;

export type MarkerColor = keyof typeof markerColors;
export const markerColorOptions = Object.keys(markerColors) as MarkerColor[];

export interface Marker extends Point {
  id: string;
  mapId: string;
  name: string;
  color: MarkerColor;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface Task {
  id: string;
  mapId: string;
  title: string;
  location: string;
  point: Point;
}

export interface TaskProgress {
  playerId: string;
  taskId: string;
  completed: boolean;
  updatedAt: string;
}

export interface WorkspaceData {
  markers: Marker[];
  taskProgress: TaskProgress[];
}
