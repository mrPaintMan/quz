import { v, type Infer } from "convex/values";
import { numberOrNull } from "../../numberOrNull";

export const coordinates = v.object({ lat: v.number(), lng: v.number() });
const mapView = v.object({ center: coordinates, zoom: v.number() });

export type Coordinates = Infer<typeof coordinates>;
export type MapView = Infer<typeof mapView>;

export const mapPinContent = v.object({
  type: v.literal("mapPin"),
  // null until the hosts place the target on the map.
  target: v.union(coordinates, v.null()),
  // Närmast vinner: the points for the closest pins, place by place (D85). Optional, and the radius
  // and its points kept as leftovers, only until migrateMapPinScoring has run on every deployment;
  // then narrowed to pointsByRank alone, as in docs/deploy.md.
  pointsByRank: v.optional(v.array(numberOrNull)),
  radiusMeters: v.optional(numberOrNull),
  points: v.optional(numberOrNull),
  initialView: mapView,
});
