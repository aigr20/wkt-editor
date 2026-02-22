import type { Map as OlMap } from "ol";
import { WKT } from "ol/format";
import { get as getProjection } from "ol/proj";
import type VectorSource from "ol/source/Vector";
import { findInteraction } from "./map";
import { Draw, Modify } from "ol/interaction";
import type { Type } from "ol/geom/Geometry";
import { Fill, Stroke, Style } from "ol/style";

export interface CreateFeatureOptions {
  color: `#${string}`;
}

export class PolygonContainer {
  readonly #map: OlMap;
  readonly #source: VectorSource;
  readonly #wktFormat: WKT;
  #onModifiedPolygon?: (id: string, wkt: string) => void;

  #ongoingDrawInteraction: {
    resolve: (wkt: string) => void;
    reject: (reason?: unknown) => void;
    interaction: Draw;
  } | null;

  constructor(map: OlMap, source: VectorSource) {
    this.#map = map;
    this.#source = source;
    this.#wktFormat = new WKT();
    this.#ongoingDrawInteraction = null;

    this.#initModifyListener();
  }

  setOnModified(handler: (id: string, wkt: string) => void): void {
    this.#onModifiedPolygon = handler;
  }

  createOrReplaceFeature(id: string, wkt: string, options: CreateFeatureOptions): void {
    const existing = this.#source.getFeatureById(id);
    if (existing) {
      this.#source.removeFeature(existing);
    }
    const polygon = this.#wktFormat.readFeature(wkt, {
      dataProjection: "EPSG:3006",
      featureProjection: getProjection("EPSG:3857")!,
    });

    const [r, g, b] = getRgbValues(options.color);
    polygon.setStyle(
      new Style({ fill: new Fill({ color: [r, g, b, 0.5] }), stroke: new Stroke({ width: 2 }) }),
    );
    polygon.setId(id);
    this.#source.addFeature(polygon);
  }

  async startDrawing(
    id: string,
    type: Type,
    getOptionsOnDrawEnd: () => CreateFeatureOptions,
  ): Promise<string> {
    const { promise, resolve, reject } = Promise.withResolvers<string>();
    if (this.#ongoingDrawInteraction) {
      this.#ongoingDrawInteraction.reject();
      this.#map.removeInteraction(this.#ongoingDrawInteraction.interaction);
      this.#ongoingDrawInteraction = null;
    }

    const draw = new Draw({ type });
    draw.on("drawend", (event) => {
      const { feature } = event;
      const wkt = this.#wktFormat.writeFeature(feature, {
        dataProjection: "EPSG:3006",
        featureProjection: getProjection("EPSG:3857")!,
      });
      this.createOrReplaceFeature(id, wkt, getOptionsOnDrawEnd());
      this.#map.removeInteraction(draw);
      resolve(wkt);
    });

    this.#ongoingDrawInteraction = { resolve, reject, interaction: draw };
    this.#map.addInteraction(draw);

    return promise;
  }

  cancelDrawing(): void {
    if (!this.#ongoingDrawInteraction) {
      return;
    }

    this.#map.removeInteraction(this.#ongoingDrawInteraction.interaction);
    this.#ongoingDrawInteraction.reject();
    this.#ongoingDrawInteraction = null;
  }

  removeFeature(id: string): void {
    const feature = this.#source.getFeatureById(id);
    if (feature) {
      this.#source.removeFeature(feature);
    }
  }

  #initModifyListener(): void {
    const modify = findInteraction<Modify>(this.#map, (i) => i instanceof Modify);
    if (!modify) {
      throw new Error("No modify interaction added to the map");
    }

    modify.on("modifyend", (event) => {
      const features = event.features;
      for (let i = 0; i < features.getLength(); i++) {
        const feature = features.item(i);
        const id = feature.getId() as string;
        const wkt = this.#wktFormat.writeFeature(feature, {
          dataProjection: "EPSG:3006",
          featureProjection: getProjection("EPSG:3857")!,
        });
        this.#onModifiedPolygon?.(id, wkt);
      }
    });
  }
}

function getRgbValues(hexStr: `#${string}`): [number, number, number] {
  const r = Number.parseInt(hexStr.substring(1, 3), 16);
  const g = Number.parseInt(hexStr.substring(3, 5), 16);
  const b = Number.parseInt(hexStr.substring(5, 7), 16);

  return [r, g, b];
}
