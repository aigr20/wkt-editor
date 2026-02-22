import { Map, View } from "ol";
import VectorSource from "ol/source/Vector";
import VectorLayer from "ol/layer/Vector";
import { Fill, Stroke, Style } from "ol/style";
import { OSM } from "ol/source";
import TileLayer from "ol/layer/Tile";
import { register } from "ol/proj/proj4";
import proj4 from "proj4";
import { Modify, Select } from "ol/interaction";
import type { Interaction } from "ol/interaction";

proj4.defs("EPSG:3006", "+proj=utm +zone=33 +ellps=GRS80 +towgs84=0,0,0,0,0,0,0 +units=m +no_defs");
register(proj4);

export function setupMap(): [Map, VectorSource] {
  const source = new VectorSource();
  const vector = new VectorLayer({
    source,
    style: () =>
      new Style({
        fill: new Fill({ color: [255, 0, 0, 0.25] }),
        stroke: new Stroke({ color: "#000000", width: 2 }),
      }),
  });

  const select = new Select();
  const modify = new Modify({ features: select.getFeatures() });

  const osm = new OSM();
  const map = new Map({
    target: "map",
    layers: [new TileLayer({ source: osm }), vector],
    view: new View({
      center: [1586322.775727639, 7922962.952782171],
      zoom: 10,
    }),
  });

  map.addInteraction(select);
  map.addInteraction(modify);

  return [map, source];
}

export function findInteraction<T extends Interaction>(
  map: Map,
  filter: (interaction: Interaction) => boolean,
): T | undefined {
  const interactions = map.getInteractions();
  for (let i = 0; i < interactions.getLength(); i++) {
    const interaction = interactions.item(i);
    if (filter(interaction)) {
      return interaction as T;
    }
  }
  return undefined;
}
