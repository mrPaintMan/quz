import type * as Leaflet from "leaflet";
import { MAP_ZOOM } from "@/domain/questionTypes/mapPin/mapPinRules";
import { borderDetailForZoom, showsRegions, type BorderDetail } from "@/features/shared/map/borderDetailForZoom";
import type { BorderShapes } from "@/features/shared/map/loadBorderShapes";
import { isSameView } from "@/features/shared/map/isSameView";
import type { Coordinates, MapView } from "@convex/questions/types/mapPin/mapPinContent";

type LeafletModule = typeof Leaflet;

// A pin drawn on the map at a place, such as a team's answer (D60): in its colour, larger for the
// team's own, and glowing as well when it scored; the target is a gold dot.
export type MapMarker = { at: Coordinates; colour: string; kind: "pin" | "own" | "target" };

export type BorderMapOptions = {
  view: MapView;
  markers?: MapMarker[];
  // Zooms to show every marker, such as the TV's answer (D60), instead of the view.
  fitToMarkers?: boolean;
  // Only moves made by the user (dragging, zooming, the keyboard) that change the view.
  onUserMove: (view: MapView) => void;
  // Fetches the borders for another detail when the map is zoomed into its range.
  loadShapes: (detail: BorderDetail) => Promise<BorderShapes>;
};

// Borders already loaded, with the detail they were loaded at.
export type InitialBorders = { detail: BorderDetail; shapes: BorderShapes };

export type BorderMapController = {
  setView: (view: MapView) => void;
  setMarkers: (markers: MapMarker[]) => void;
  destroy: () => void;
};

// Leaflet paints the shapes on a canvas, which can't read CSS variables, so the
// palette (D24) is repeated here.
const mapColors = {
  sea: "#120e14",
  land: "#322835",
  line: "#7a6880",
};

// The closest a map fitted to its markers zooms: about a region's width, as the radius circle
// used to keep it (D85).
const FIT_MAX_ZOOM = 8;

// Five decimals is about a metre.
const roundCoordinate = (value: number) => Math.round(value * 1e5) / 1e5;

function readView(map: Leaflet.Map): MapView {
  // The world repeats sideways; wrap() keeps longitudes within ±180.
  const center = map.getCenter().wrap();
  return { center: { lat: roundCoordinate(center.lat), lng: roundCoordinate(center.lng) }, zoom: map.getZoom() };
}

// The land, the lakes and the borders between countries are always on the map; the lines between
// regions are added only when zoomed in far enough (D69), and are thinner and fainter than a
// border. The lakes are water over the lines that run into them, so those end at the shore (D71).
type BorderLayers = { land: Leaflet.GeoJSON; regions: Leaflet.GeoJSON; lakes: Leaflet.GeoJSON; borders: Leaflet.GeoJSON };

function createBorderLayers(L: LeafletModule, map: Leaflet.Map, shapes: BorderShapes): BorderLayers {
  const lines = { color: mapColors.line, weight: 0.8, opacity: 1 };
  return {
    land: L.geoJSON(shapes.land, { interactive: false, style: { ...lines, fillColor: mapColors.land, fillOpacity: 1 } }).addTo(map),
    regions: L.geoJSON(shapes.regions, { interactive: false, style: { ...lines, weight: 0.6, opacity: 0.6 } }),
    lakes: L.geoJSON(shapes.lakes, { interactive: false, style: { ...lines, fillColor: mapColors.sea, fillOpacity: 1 } }).addTo(map),
    borders: L.geoJSON(shapes.borders, { interactive: false, style: lines }).addTo(map),
  };
}

function removeBorderLayers({ land, regions, lakes, borders }: BorderLayers) {
  [land, regions, lakes, borders].forEach((layer) => layer.remove());
}

// The right place's gold dot, wider than a pin so it still shows when pins land on it, now that no
// circle marks the place (D85).
const TARGET_SIZE = 30;

// A marker's look: a pin with its tip on the place, or a gold dot for the target. Markers are HTML
// over the canvas, so they can use the theme's colours and a glow.
function markerIcon(L: LeafletModule, { colour, kind }: MapMarker): Leaflet.DivIcon {
  if (kind === "target") {
    return L.divIcon({
      className: "",
      iconSize: [TARGET_SIZE, TARGET_SIZE],
      iconAnchor: [TARGET_SIZE / 2, TARGET_SIZE / 2],
      html: `<span style="display:block;width:${TARGET_SIZE}px;height:${TARGET_SIZE}px;border-radius:50%;background:var(--primary);border:4px solid var(--background);box-shadow:0 0 12px var(--primary)"></span>`,
    });
  }
  const [width, height] = kind === "pin" ? [24, 31] : [34, 44];
  const glow = "filter:drop-shadow(0 1px 1px rgb(0 0 0 / 0.5))";
  return L.divIcon({
    className: "",
    iconSize: [width, height],
    iconAnchor: [width / 2, height],
    html: `<svg width="${width}" height="${height}" viewBox="0 0 30 40" style="${glow}"><path d="M15 39C15 39 2 23 2 14a13 13 0 0 1 26 0c0 9-13 25-13 25z" fill="${colour}" stroke="var(--background)" stroke-width="2"/><circle cx="15" cy="14" r="5" fill="var(--background)"/></svg>`,
  });
}

export function createBorderMap(
  L: LeafletModule,
  element: HTMLElement,
  // Drawn straight away, so the map never opens blank; swapped if they don't suit the zoom.
  initialBorders: InitialBorders,
  { view, markers = [], fitToMarkers = false, onUserMove, loadShapes }: BorderMapOptions,
): BorderMapController {
  const map = L.map(element, {
    center: [view.center.lat, view.center.lng],
    zoom: view.zoom,
    minZoom: MAP_ZOOM.min,
    maxZoom: MAP_ZOOM.max,
    zoomSnap: 0.25,
    // Zoom around the pin, so zooming never changes what it points at. The scroll wheel
    // stays with the page, which would otherwise get stuck on a big map.
    touchZoom: "center",
    doubleClickZoom: "center",
    scrollWheelZoom: false,
    maxBounds: [[-85, -540], [85, 540]],
    maxBoundsViscosity: 1,
    renderer: L.canvas(),
    attributionControl: false,
    zoomControl: false,
    // The map stops where the finger lets go, so a team's last move counts at once rather than
    // after a glide, which could end after the time is out (D64).
    inertia: false,
  });
  element.style.background = mapColors.sea;
  L.control.zoom({ position: "topright", zoomInTitle: "Zooma in", zoomOutTitle: "Zooma ut" }).addTo(map);
  let borderLayers = createBorderLayers(L, map, initialBorders.shapes);
  let shownDetail = initialBorders.detail;

  let markerLayers: Leaflet.Marker[] = [];
  let markerPlaces: Coordinates[] = [];
  const placeMarkers = (next: MapMarker[]) => {
    markerLayers.forEach((marker) => marker.remove());
    markerPlaces = next.map((marker) => marker.at);
    markerLayers = next.map((marker) =>
      L.marker([marker.at.lat, marker.at.lng], { icon: markerIcon(L, marker), interactive: false, keyboard: false }).addTo(map),
    );
  };
  placeMarkers(markers);

  // The old borders stay until the new ones have loaded, so the map is never blank; a load
  // that fails keeps them, and the next zoom tries again. By the time a load finishes the map
  // may have zoomed back out of that range, or been removed, and then the result is dropped.
  let removed = false;
  const showDetailForZoom = () => {
    const wanted = borderDetailForZoom(map.getZoom());
    if (wanted === shownDetail) return;
    loadShapes(wanted).then((next) => {
      if (removed || wanted !== borderDetailForZoom(map.getZoom()) || wanted === shownDetail) return;
      removeBorderLayers(borderLayers);
      borderLayers = createBorderLayers(L, map, next);
      shownDetail = wanted;
      showRegionsForZoom();
    }, () => undefined);
  };
  // The canvas paints in the order layers were added: region lines go under the lakes and the
  // borders between countries.
  const showRegionsForZoom = () => {
    const { regions, lakes, borders } = borderLayers;
    const wanted = showsRegions(map.getZoom());
    if (wanted === map.hasLayer(regions)) return;
    if (!wanted) {
      regions.remove();
      return;
    }
    regions.addTo(map);
    lakes.bringToFront();
    borders.bringToFront();
  };
  map.on("zoomend", () => {
    showRegionsForZoom();
    showDetailForZoom();
  });
  showRegionsForZoom();
  showDetailForZoom();

  // Leaflet also fires "moveend" for our own moves and when the page is resized; only a
  // move that changes the view and isn't ours counts as the user's. Leaflet pans in whole
  // pixels, so a tiny change from outside may not move the map at all: lastView keeps the
  // view we asked for, not the one Leaflet rounded to.
  let lastView = readView(map);
  let movingByCode = false;
  const showView = (view: MapView) => {
    lastView = view;
    movingByCode = true;
    map.setView([view.center.lat, view.center.lng], view.zoom, { animate: false });
    movingByCode = false;
  };
  // A resize keeps the centre only to the nearest pixel, kilometres when zoomed out.
  map.on("resize", () => showView(lastView));
  map.on("moveend", () => {
    const view = readView(map);
    if (movingByCode || isSameView(view, lastView)) return;
    lastView = view;
    onUserMove(view);
  });

  // Shows every marker, as a move of our own, when the map is asked to fit them; never closer than
  // a region's width, so pins close together or the right place alone still show where they are.
  const fit = () => {
    if (!fitToMarkers || markerPlaces.length === 0) return;
    const bounds = L.latLngBounds(markerPlaces.map(({ lat, lng }) => [lat, lng] as [number, number]));
    movingByCode = true;
    map.fitBounds(bounds, { padding: [24, 24], maxZoom: FIT_MAX_ZOOM, animate: false });
    movingByCode = false;
    lastView = readView(map);
  };
  fit();

  return {
    setView: (next) => {
      if (!isSameView(next, lastView)) showView(next);
    },
    setMarkers: (next) => {
      placeMarkers(next);
      fit();
    },
    destroy: () => {
      removed = true;
      map.remove();
    },
  };
}
