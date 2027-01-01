// The document and WASM session stay alive across language changes.
const strings = {
  14: ["Hierarchy", "Hierarchia"],
  15: ["Inspector", "Inspektor"],
  16: ["Console", "Konsola"],
  20: ["Position X", "Pozycja X"],
  21: ["Position Y", "Pozycja Y"],
  22: ["Position Z", "Pozycja Z"],
  23: ["Scale", "Skala"],
  24: ["Visible", "Widoczny"],
  25: ["Animate (Play)", "Animuj (PLAY)"],
  30: ["Amber #E2A03F", "Amber #E2A03F"],
  31: ["Bio #4BC48A", "Bio #4BC48A"],
  32: ["Steel #55645E", "Steel #55645E"],
  33: ["Danger #E8645A", "Danger #E8645A"],
  34: ["Bone #DFD9C5", "Bone #DFD9C5"],
  40: ["Scene", "Scena"],
  41: ["Box3D", "Box3D"],
  42: ["Pine", "Sosna"],
  43: ["Arch", "Łuk"],
  44: ["Sphere", "Kula"],
  45: ["Cylinder", "Cylinder"],
  100: ["Scene ready. Select an object in the hierarchy or the viewport.", "Scena gotowa. Wybierz obiekt w hierarchii lub w widoku 3D."],
  101: ["Added a 3D node.", "Dodano nowy węzeł 3D (zapisano na taśmie UndoStack)."],
  102: ["Deleted the selected node. Undo to restore it.", "Usunięto zaznaczony węzeł (UNDO przywróci go bitowo)."],
  103: ["Undid the last command.", "Cofnięto ostatnią komendę (UNDO)."],
  104: ["Redid the last command.", "Ponowiono komendę (REDO)."],
  105: ["Playing at 60 Hz. Stop to restore the previous scene.", "PLAY aktywny: symulacja 60 Hz. STOP przywróci bitową pieczęć sprzed uruchomienia."],
  106: ["Stopped and restored the previous scene.", "STOP: przywrócono stan sceny sprzed PLAY (FNV-1a)."],
  107: ["Exported the BSCN scene.", "Wyeksportowano plik sceny .bscn (FNV-1a)."],
  108: ["Loaded the BSCN scene.", "Wczytano scenę .bscn (FNV-1a OK)."],
  109: ["Invalid BSCN file. Check the file format, length and checksum.", "BŁĄD: odrzucono plik .bscn (zły magic/długość lub suma FNV-1a)."],
  110: ["Selected a node.", "Zaznaczono węzeł (Raycast / SceneTree)."],
};
export const labels = {};
export const t = (en, pl) => document.documentElement.lang === "pl" ? pl : en;

export function setupLanguage(refresh) {
  const selector = document.querySelector("#lang");
  const fields = [];
  for (const attr of ["", "title", "aria-label"]) {
    const key = attr ? "data-en-" + attr : "data-en";
    for (const node of document.querySelectorAll("["+key+"]")) {
      fields.push({node,attr,en:node.getAttribute(key),pl:attr ? node.getAttribute(attr) : node.textContent});
    }
  }
  const url = new URL(location.href);
  let saved;
  try { saved = localStorage.getItem("vampire.studio.lang"); } catch {}
  selector.value = (url.searchParams.get("lang") || saved) === "pl" ? "pl" : "en";
  function apply() {
    document.documentElement.lang = selector.value;
    for (const [id,pair] of Object.entries(strings)) labels[id] = t(...pair);
    for (const {node,attr,en,pl} of fields) {
      if (attr) node.setAttribute(attr,t(en,pl));
      else if (node.id !== "st-wasm" || !node.textContent.includes("KiB")) node.textContent=t(en,pl);
    }
    refresh();
  }
  selector.onchange = () => {
    try { localStorage.setItem("vampire.studio.lang",selector.value); } catch {}
    url.searchParams.set("lang",selector.value);
    history.replaceState(null,"",url);
    apply();
  };
  apply();
}
