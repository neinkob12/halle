# Werk 3

Begehbares 3D-Modell einer Werkstatthalle mit Finanzrechner, Einkaufsliste, Rechtscheck und Fahrplan.

- `site/`: die fertige Seite (three.js, ohne Build-Schritt). Lokal: `python3 -m http.server -d site`
- `blender/fetch.py`: lädt Foto-Scans, Texturen und Himmel von Poly Haven (CC0)
- `blender/build.py`: baut Halle und Einrichtung (12 x 20 m)
- `blender/render.py`: berechnet die Standbilder mit Cycles
- `blender/web.py`, `bake.py`, `optimize.mjs`: Export, Lichtkarten, Verkleinerung fürs Web

Neue Lichtkarten sind nur nötig, wenn sich Wände, Stahlbau oder Lampen ändern. Möbel lassen sich allein neu exportieren.
Preise und Mengen sind Schätzungen, der Rechtsteil ist keine Rechtsberatung.
