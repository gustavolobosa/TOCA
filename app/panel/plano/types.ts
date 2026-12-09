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
