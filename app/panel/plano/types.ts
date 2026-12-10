import type { DestinationType, OptionButton } from "@/lib/types";

export type Point = { x: number; y: number };
export type Move = { id: number; before: Point | null; after: Point | null };
export type FloorTag = {
  id: number; name: string; slug: string; state: string;
  groupId: string | null; groupName: string | null;
  position: Point | null; type: DestinationType; url: string; options: OptionButton[];
  needsConfiguration: boolean;
};
export const maxCoordinate = 100000;

export const gridSize = 20;
export const maxShapes = 200;
export const shapeKinds = ["rectangle", "circle", "line", "text"] as const;
export type ShapeKind = typeof shapeKinds[number];
export type FloorShape = Point & { id: string; kind: ShapeKind; width: number; height: number; text: string; rotation?: number };
export type FloorDrawing = { revision: number; shapes: FloorShape[] };
