import type { PolygonContainer } from "./polygon-container";
import { debounce } from "./util";
import type { Type } from "ol/geom/Geometry";

const polygonIdToForm = new Map<string, HTMLFormElement>();

const SUPPORTED_TYPES: Type[] = ["Polygon", "MultiPolygon"] as const;

export function setupDom(polygons: PolygonContainer): void {
  const newPolygonBtn = document.querySelector<HTMLButtonElement>("#add-polygon");
  const polygonForms = document.querySelector<HTMLDivElement>("#polygon-forms");
  newPolygonBtn?.addEventListener("click", () => {
    const newForm = createPolygonForm(polygons);
    polygonForms?.append(newForm);
  });

  polygons.setOnModified(modifyWktStringField);
}

function createPolygonForm(polygons: PolygonContainer): HTMLFormElement {
  const form = document.createElement("form");
  const wktTextArea = document.createElement("textarea");
  const associatedId = document.createElement("input");

  const { controls, polygonColor, polygonTypeSelect, startDrawingBtn, cancelDrawingBtn } =
    createDrawControls();

  const id = crypto.randomUUID();

  form.classList.add("polygon-config");
  form.dataset.polygonId = id;
  associatedId.type = "hidden";
  associatedId.value = id;
  associatedId.name = "polygon-id";
  wktTextArea.name = "wkt";
  wktTextArea.classList.add("wkt-input");
  wktTextArea.addEventListener(
    "input",
    debounce(() => {
      form.requestSubmit();
    }, 500),
  );
  polygonColor.addEventListener("change", () => form.requestSubmit());

  const removeBtn = document.createElement("button");
  removeBtn.type = "button";
  removeBtn.textContent = "Remove";
  removeBtn.classList.add("btn", "remove-btn");

  wireDrawing({
    polygons,
    id,
    wktTextArea,
    polygonColor,
    startDrawingBtn,
    cancelDrawingBtn,
    polygonTypeSelect,
  });

  removeBtn.addEventListener("click", () => {
    polygons.removeFeature(id);
    polygonIdToForm.delete(id);
    form.remove();
  });

  form.append(associatedId, wktTextArea, controls, removeBtn);
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const data = new FormData(form);
    if (!form.checkValidity()) {
      throw new Error("Invalid!");
    }
    const id = data.get("polygon-id") as string;
    const wkt = data.get("wkt") as string;
    const color = data.get("color") as `#${string}`;

    polygons.createOrReplaceFeature(id, wkt, { color });
  });
  polygonIdToForm.set(id, form);
  return form;
}

interface DrawControls {
  controls: HTMLDivElement;
  startDrawingBtn: HTMLButtonElement;
  cancelDrawingBtn: HTMLButtonElement;
  polygonColor: HTMLInputElement;
  polygonTypeSelect: HTMLSelectElement;
}

function createDrawControls(): DrawControls {
  const startDrawingBtn = document.createElement("button");
  startDrawingBtn.type = "button";
  startDrawingBtn.textContent = "Draw";
  startDrawingBtn.classList.add("draw-btn", "btn");

  const cancelDrawingBtn = document.createElement("button");
  cancelDrawingBtn.type = "button";
  cancelDrawingBtn.textContent = "Cancel";
  cancelDrawingBtn.classList.add("hidden", "btn", "cancel-btn");

  const polygonColor = document.createElement("input");
  polygonColor.type = "color";
  polygonColor.value = "#ff0000";
  polygonColor.name = "color";
  polygonColor.classList.add("polygon-color");

  const select = createPolygonTypeSelect();

  const controls = document.createElement("div");
  controls.classList.add("draw-controls");
  controls.append(polygonColor, select, startDrawingBtn, cancelDrawingBtn);

  return { controls, polygonTypeSelect: select, startDrawingBtn, cancelDrawingBtn, polygonColor };
}

function createPolygonTypeSelect(): HTMLSelectElement {
  const select = document.createElement("select");
  select.classList.add("select", "hidden");

  const options = SUPPORTED_TYPES.map((type) => {
    const option = document.createElement("option");
    option.value = type;
    option.textContent = type;
    return option;
  });

  select.append(...options);
  return select;
}

function wireDrawing({
  polygons,
  id,
  wktTextArea,
  polygonColor,
  startDrawingBtn,
  cancelDrawingBtn,
  polygonTypeSelect,
}: {
  polygons: PolygonContainer;
  id: string;
  wktTextArea: HTMLTextAreaElement;
  polygonColor: HTMLInputElement;
  startDrawingBtn: HTMLButtonElement;
  cancelDrawingBtn: HTMLButtonElement;
  polygonTypeSelect: HTMLSelectElement;
}): void {
  let ongoingDrawPromise: Promise<void> | null = null;
  const draw = () => {
    wktTextArea.disabled = true;
    startDrawingBtn.classList.add("hidden");
    cancelDrawingBtn.classList.remove("hidden");
    polygonTypeSelect.classList.remove("hidden");

    ongoingDrawPromise = polygons
      .startDrawing(id, polygonTypeSelect.value as Type, () => ({
        color: polygonColor.value as `#${string}`,
      }))
      .then((wkt) => {
        wktTextArea.value = wkt;
      })
      .finally(() => {
        wktTextArea.disabled = false;

        polygonTypeSelect.classList.add("hidden");
        startDrawingBtn.classList.remove("hidden");
        cancelDrawingBtn.classList.add("hidden");
      });
  };

  startDrawingBtn.addEventListener("click", () => draw());

  polygonTypeSelect.addEventListener("change", () => {
    ongoingDrawPromise?.catch(() => {
      ongoingDrawPromise = null;
      draw();
    });
    polygons.cancelDrawing();
  });

  cancelDrawingBtn.addEventListener("click", () => {
    polygons.cancelDrawing();
    cancelDrawingBtn.classList.add("hidden");
    startDrawingBtn.classList.remove("hidden");
  });
}

function modifyWktStringField(id: string, newWkt: string): void {
  const form = polygonIdToForm.get(id);
  if (!form) {
    throw new Error(`No form for polygon with id ${id}`);
  }
  const wktTextArea = form.querySelector("textarea");
  if (!wktTextArea) {
    throw new Error("Missing textarea in form");
  }
  wktTextArea.value = newWkt;
}
