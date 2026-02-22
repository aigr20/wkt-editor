import { PolygonContainer } from "./polygon-container";
import { setupDom } from "./dom";
import { setupMap } from "./map";

document.addEventListener("DOMContentLoaded", async () => {
  const [map, source] = setupMap();
  const polygonContainer = new PolygonContainer(map, source);
  setupDom(polygonContainer);
});
