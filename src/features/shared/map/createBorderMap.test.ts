import type * as Leaflet from "leaflet";
import { describe, expect, it, vi } from "vitest";
import type { BorderDetail } from "./borderDetailForZoom";
import { createBorderMap } from "./createBorderMap";

const shapes = {
  land: { type: "FeatureCollection" as const, features: [] },
  borders: { type: "MultiLineString" as const, coordinates: [] },
  regions: { type: "MultiLineString" as const, coordinates: [] },
  lakes: { type: "FeatureCollection" as const, features: [] },
};
const stockholm = { center: { lat: 59.33, lng: 18.07 }, zoom: 5 };

type FakeLayer = { onMap: boolean; addTo: () => FakeLayer; remove: ReturnType<typeof vi.fn>; bringToFront: ReturnType<typeof vi.fn> };

// Just enough of Leaflet to drive the map: moving it fires "move" and "moveend", and
// "zoomend" when the zoom changed, synchronously as Leaflet does without animation.
function fakeLeaflet() {
  const handlers: Record<string, () => void> = {};
  let center = { lat: 0, lng: 0 };
  let zoom = 0;
  const moveTo = (lat: number, lng: number, nextZoom: number) => {
    const zoomed = nextZoom !== zoom;
    center = { lat, lng };
    zoom = nextZoom;
    handlers.move?.();
    if (zoomed) handlers.zoomend?.();
    handlers.moveend?.();
  };
  const map = {
    on: (event: string, handler: () => void) => (handlers[event] = handler),
    getCenter: () => ({ ...center, wrap: () => ({ lat: center.lat, lng: ((((center.lng + 180) % 360) + 360) % 360) - 180 }) }),
    getZoom: () => zoom,
    setView: vi.fn(([lat, lng]: [number, number], nextZoom: number) => moveTo(lat, lng, nextZoom)),
    resize: () => handlers.resize?.(),
    remove: vi.fn(),
    fitBounds: vi.fn((bounds: { points: [number, number][] }) => moveTo(bounds.points[0][0], bounds.points[0][1], 7)),
    hasLayer: (layer: FakeLayer) => layer.onMap,
  };
  // Made in the order land, region lines, borders, for each set of shapes.
  const layers: FakeLayer[] = [];
  const zoomControl = { addTo: vi.fn() };
  const markers: { remove: ReturnType<typeof vi.fn> }[] = [];
  const L = {
    map: vi.fn((_element: HTMLElement, options: { center: [number, number]; zoom: number }) => {
      [center.lat, center.lng] = options.center;
      zoom = options.zoom;
      return map;
    }),
    canvas: vi.fn(),
    control: { zoom: vi.fn(() => zoomControl) },
    geoJSON: vi.fn(() => {
      const layer: FakeLayer = {
        onMap: false,
        addTo: () => ((layer.onMap = true), layer),
        remove: vi.fn(() => (layer.onMap = false)),
        bringToFront: vi.fn(),
      };
      layers.push(layer);
      return layer;
    }),
    divIcon: vi.fn((options: { html: string }) => options),
    latLngBounds: vi.fn((points: [number, number][]) => {
      return { points: [...points] };
    }),
    marker: vi.fn(() => {
      const marker = { addTo: () => marker, remove: vi.fn() };
      markers.push(marker);
      return marker;
    }),
  };
  return { L: L as unknown as typeof Leaflet, fake: L, map, layers, markers, userMovesTo: moveTo };
}

function setUp(loadShapes = vi.fn<(detail: BorderDetail) => Promise<typeof shapes>>(() => Promise.resolve(shapes))) {
  const leaflet = fakeLeaflet();
  const onUserMove = vi.fn();
  const element = document.createElement("div");
  const controller = createBorderMap(leaflet.L, element, { detail: "50m", shapes }, { view: stockholm, onUserMove, loadShapes });
  return { ...leaflet, element, controller, onUserMove, loadShapes };
}

// Lets the promise callbacks of a finished load run.
const settle = () => new Promise((resolve) => setTimeout(resolve));

describe("createBorderMap", () => {
  it("opens at the given view with land, borders, region lines and Swedish zoom buttons", () => {
    const { fake, element, layers } = setUp();
    expect(fake.map).toHaveBeenCalledWith(element, expect.objectContaining({ center: [59.33, 18.07], zoom: 5, inertia: false }));
    expect(fake.geoJSON).toHaveBeenCalledTimes(4);
    expect(layers.every((layer) => layer.onMap)).toBe(true);
    expect(fake.control.zoom).toHaveBeenCalledWith(expect.objectContaining({ zoomInTitle: "Zooma in", zoomOutTitle: "Zooma ut" }));
    expect(element.style.background).not.toBe("");
  });

  it("reports where the user moved the map, rounded to about a metre and within ±180°", () => {
    const { userMovesTo, onUserMove } = setUp();
    userMovesTo(67.855555555, 200.123456789, 7);
    expect(onUserMove).toHaveBeenCalledWith({ center: { lat: 67.85556, lng: -159.87654 }, zoom: 7 });
  });

  it("ignores a move that leaves the view as it was, such as a resized page", () => {
    const { userMovesTo, onUserMove } = setUp();
    userMovesTo(59.33, 18.07, 5);
    expect(onUserMove).not.toHaveBeenCalled();
  });

  it("goes back to the last view after the page is resized, instead of drifting", () => {
    const { map, onUserMove } = setUp();
    map.resize();
    expect(map.setView).toHaveBeenCalledWith([59.33, 18.07], 5, { animate: false });
    expect(onUserMove).not.toHaveBeenCalled();
  });

  it("moves to a new view from outside without reporting it as the user's", () => {
    const { controller, map, onUserMove } = setUp();
    controller.setView({ center: { lat: 67.85, lng: 20.23 }, zoom: 6 });
    expect(map.setView).toHaveBeenCalledWith([67.85, 20.23], 6, { animate: false });
    expect(onUserMove).not.toHaveBeenCalled();
  });

  it("keeps the asked-for view when Leaflet rounds a tiny move away", () => {
    const { controller, map, userMovesTo, onUserMove } = setUp();
    map.setView.mockImplementationOnce(() => userMovesTo(59.33, 18.07, 5));
    controller.setView({ center: { lat: 59.33, lng: 18.08 }, zoom: 5 });
    expect(onUserMove).not.toHaveBeenCalled();
    map.resize();
    expect(map.setView).toHaveBeenLastCalledWith([59.33, 18.08], 5, { animate: false });
  });

  it("stays put for the view it already shows", () => {
    const { controller, map } = setUp();
    controller.setView(stockholm);
    expect(map.setView).not.toHaveBeenCalled();
  });

  it("swaps in finer borders when zoomed in past 6", async () => {
    const { fake, layers, loadShapes, userMovesTo } = setUp();
    userMovesTo(59.33, 18.07, 6);
    expect(loadShapes).toHaveBeenCalledWith("10m");
    await settle();
    expect(fake.geoJSON).toHaveBeenCalledTimes(8);
    expect(layers.slice(0, 4).map((layer) => layer.onMap)).toEqual([false, false, false, false]);
    expect(layers.slice(4).map((layer) => layer.onMap)).toEqual([true, true, true, true]);
  });

  it("shows the lines between regions only from zoom 4, under the lakes and the borders", () => {
    const { layers, userMovesTo } = setUp();
    const [, regions, lakes, borders] = layers;
    userMovesTo(59.33, 18.07, 3.75);
    expect(regions.onMap).toBe(false);
    expect(lakes.onMap).toBe(true);
    expect(borders.onMap).toBe(true);
    const order: string[] = [];
    lakes.bringToFront.mockImplementation(() => order.push("lakes"));
    borders.bringToFront.mockImplementation(() => order.push("borders"));
    userMovesTo(59.33, 18.07, 4);
    expect(regions.onMap).toBe(true);
    expect(order).toEqual(["lakes", "borders"]);
  });

  it("swaps in borders while zoomed far out without their region lines", async () => {
    const leaflet = fakeLeaflet();
    createBorderMap(leaflet.L, document.createElement("div"), { detail: "10m", shapes }, {
      view: { ...stockholm, zoom: 2 },
      onUserMove: vi.fn(),
      loadShapes: () => Promise.resolve(shapes),
    });
    const order: string[] = [];
    leaflet.fake.geoJSON.mockImplementation(() => {
      const layer: FakeLayer = { onMap: false, addTo: () => (order.push("layer"), (layer.onMap = true), layer), remove: vi.fn(), bringToFront: vi.fn() };
      leaflet.layers.push(layer);
      return layer;
    });
    await settle();
    expect(leaflet.layers[5].onMap).toBe(false);
    expect(order).toEqual(["layer", "layer", "layer"]);
  });

  it("loads the right borders straight away when the ones given don't suit the starting zoom", () => {
    const leaflet = fakeLeaflet();
    const loadShapes = vi.fn(() => Promise.resolve(shapes));
    createBorderMap(leaflet.L, document.createElement("div"), { detail: "10m", shapes }, { view: stockholm, onUserMove: vi.fn(), loadShapes });
    expect(loadShapes).toHaveBeenCalledWith("50m");
  });

  it("keeps the borders it has while zooming within their range", () => {
    const { loadShapes, userMovesTo } = setUp();
    userMovesTo(59.33, 18.07, 1);
    expect(loadShapes).not.toHaveBeenCalled();
  });

  it("drops borders that arrive after the map zoomed back out", async () => {
    let finish = () => {};
    const { fake, loadShapes, userMovesTo } = setUp(vi.fn(() => new Promise<typeof shapes>((resolve) => (finish = () => resolve(shapes)))));
    userMovesTo(59.33, 18.07, 7);
    expect(loadShapes).toHaveBeenCalledWith("10m");
    userMovesTo(59.33, 18.07, 5);
    finish();
    await settle();
    expect(fake.geoJSON).toHaveBeenCalledTimes(4);
  });

  it("keeps the old borders when the finer ones can't be loaded, and tries again on the next zoom", async () => {
    const loadShapes = vi.fn<(detail: BorderDetail) => Promise<typeof shapes>>().mockRejectedValueOnce(new Error("offline")).mockResolvedValue(shapes);
    const { fake, layers, userMovesTo } = setUp(loadShapes);
    userMovesTo(59.33, 18.07, 10);
    await settle();
    expect(fake.geoJSON).toHaveBeenCalledTimes(4);
    expect(layers[0].remove).not.toHaveBeenCalled();
    userMovesTo(59.33, 18.07, 11);
    await settle();
    expect(loadShapes).toHaveBeenCalledTimes(2);
    expect(fake.geoJSON).toHaveBeenCalledTimes(8);
  });

  it("draws nothing that arrives after the map was removed", async () => {
    const { controller, fake, userMovesTo } = setUp();
    userMovesTo(59.33, 18.07, 8);
    controller.destroy();
    await settle();
    expect(fake.geoJSON).toHaveBeenCalledTimes(4);
  });

  it("removes the map when destroyed", () => {
    const { controller, map } = setUp();
    controller.destroy();
    expect(map.remove).toHaveBeenCalled();
  });

  it("draws pins in their colours, the team's own larger, and replaces them when told", () => {
    const leaflet = fakeLeaflet();
    const options = { view: stockholm, onUserMove: vi.fn(), loadShapes: vi.fn() };
    const markers = [
      { at: { lat: 59, lng: 18 }, colour: "#f00", kind: "pin" as const },
      { at: { lat: 60, lng: 17 }, colour: "#00f", kind: "own" as const },
      { at: { lat: 59.3, lng: 18.1 }, colour: "", kind: "target" as const },
    ];
    const controller = createBorderMap(leaflet.L, document.createElement("div"), { detail: "50m", shapes }, { ...options, markers });
    expect(leaflet.fake.marker).toHaveBeenCalledTimes(3);
    const icons = leaflet.fake.divIcon.mock.calls.map(([icon]) => icon as { html: string; iconSize: number[] });
    expect(icons[0].html).toContain('fill="#f00"');
    expect(icons[1].iconSize).toEqual([34, 44]);
    // The right place is a gold dot wider than a pin, so pins on it don't hide it (D85).
    expect(icons[2]).toMatchObject({ iconSize: [30, 30], iconAnchor: [15, 15] });
    expect(icons[2].html).toContain("border-radius:50%");
    controller.setMarkers([]);
    expect(leaflet.markers.every((marker) => marker.remove.mock.calls.length === 1)).toBe(true);
  });

  it("zooms to show the markers when asked, as a move of its own, and again when they change", () => {
    const leaflet = fakeLeaflet();
    const onUserMove = vi.fn();
    const controller = createBorderMap(leaflet.L, document.createElement("div"), { detail: "50m", shapes }, {
      view: stockholm,
      markers: [
        { at: { lat: 59, lng: 18 }, colour: "#f00", kind: "pin" },
        { at: { lat: 60, lng: 15 }, colour: "", kind: "target" },
      ],
      fitToMarkers: true,
      onUserMove,
      loadShapes: vi.fn(() => Promise.resolve(shapes)),
    });
    // Never closer than a region's width, so the right place alone still shows where it is.
    expect(leaflet.map.fitBounds).toHaveBeenCalledWith({ points: [[59, 18], [60, 15]] }, expect.objectContaining({ padding: [24, 24], maxZoom: 8 }));
    expect(onUserMove).not.toHaveBeenCalled();
    controller.setMarkers([{ at: { lat: 61, lng: 14 }, colour: "", kind: "target" }]);
    expect(leaflet.map.fitBounds).toHaveBeenLastCalledWith({ points: [[61, 14]] }, expect.anything());
    controller.setMarkers([]);
    expect(leaflet.map.fitBounds).toHaveBeenCalledTimes(2);
  });
});

