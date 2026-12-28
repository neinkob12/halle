# Werk 3

Begehbares 3D-Modell einer Werkstatthalle mit Finanzrechner, Einkaufsliste, Rechtscheck und Fahrplan.

- `site/`: die fertige Seite (three.js, ohne Build-Schritt). Lokal: `python3 -m http.server -d site`
- `blender/fetch.py`: lädt Foto-Scans, Texturen und Himmel von Poly Haven (CC0)
- `blender/build.py`: baut Halle und Einrichtung (12 x 20 m)
- `blender/render.py`: berechnet die Standbilder mit Cycles
- `blender/web.py`, `bake.py`, `optimize.mjs`: Export, Lichtkarten, Verkleinerung fürs Web

Neue Lichtkarten sind nur nötig, wenn sich Wände, Stahlbau oder Lampen ändern. Möbel lassen sich allein neu exportieren.
Preise und Mengen sind Schätzungen, der Rechtsteil ist keine Rechtsberatung.

## Grundrisse

`node tools/layouts.mjs --write` entwirft die zehn Aufteilungen, prüft sie (Überschneidungen, Wände, Stützen, Treppe, Höhe unter der Ebene, 56 cm Laufweg) und schreibt `site/js/plans.js`. Die erste Aufteilung ist auch der Standard für `blender/build.py`. `tools/plaene.cjs` erzeugt die Draufsichten für `site/img/plan` aus der laufenden 3D-Szene (braucht playwright, three und n8ao in `node_modules` neben dem Skript). Texte zu den Gegenständen stehen in `site/js/more.js`.
