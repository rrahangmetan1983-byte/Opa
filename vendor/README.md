# Kaartbibliotheken

Leaflet **1.9.4**, BSD-2-Clause; Leaflet.markercluster **1.5.3**, MIT. De oorspronkelijke licenties zijn inbegrepen. De versies zijn gelijk aan de bestaande website, nu lokaal geleverd om laden van de tijdlijn en kaart niet afhankelijk te maken van een CDN.

Originele distributies: https://unpkg.com/leaflet@1.9.4/dist/ en https://unpkg.com/leaflet.markercluster@1.5.3/dist/. Alleen de paden van de twee laagpictogrammen in leaflet.css zijn aangepast naar het eigen SVG-pictogram. De website gebruikt eigen div-markers.

## Wereldbol en typografie

De interactieve wereldbol gebruikt Three.js 0.180.0 (MIT) met een orthografische camera en Canvas 2D. Het bestand `assets/land.json` bevat punten op land uit Natural Earth 1:50m via world-atlas 2.0.2 (ISC). Elk paar is lengtegraad en breedtegraad in tienden van graden. De punten geven uitsluitend de vorm van het land weer. De plaatsmarkeringen komen uit de bestaande openbare onderzoeksgegevens.

DM Sans en Source Serif 4 komen uit de variabele Fontsource-pakketten (SIL Open Font License). Alle bibliotheken en lettertypen staan lokaal met hun licenties.

## 3D-documenten en onderscheidingen

`three.module.min.js` en `CSS3DRenderer.js` zijn afkomstig uit Three.js 0.180.0. In de CSS3D-renderer verwijst de import naar de lokale core. De bronnenkiezer gebruikt de originele afbeeldingen of een expliciet aangeduide verwijzing.

De twee reliëfs zijn eigen gestileerde reconstructies. Referenties zijn de bestaande persoonlijke certificaten S07 en S08, [NMM 056129](https://collectie.nmm.nl/nl/collectie/detail/231345/) en [NMM 113408](https://collectie.nmm.nl/nl/collectie/detail/268867/). De lintvorm volgt de illustratie op het certificaat. De modellen zijn geen scans van Daniëls eigen voorwerpen.

De bewerkbare Blender-werkbestanden blijven lokaal; het bouwscript en de modellen voor de site staan in deze repository. Vanuit de projectmap bouwt `blender -b --factory-startup --python-exit-code 1 -P scripts/build-insignia.py` de modellen, PNG-voorbeelden en binaire geometrie opnieuw op met Blender 4.5.9. Dit overschrijft de gegenereerde modellen. Het materiaalnummer in de export correspondeert met het palet in `insignia.js`. De PNG wordt gebruikt zolang WebGL niet beschikbaar is.

## Kaartlagen

`layers.js` projecteert de zichtbare delen van de wegenkaart (OpenStreetMap), satellietbeelden (Esri World Imagery) en topografische kaart (OpenTopoMap) op de bol. Deze lagen hebben een internetverbinding nodig. De gestippelde archiefweergave is lokaal beschikbaar. De uitgezoomde beginpositie is 2° ZB, 118° OL en is alleen een camerastand. Bij gebeurtenissen zonder coördinaten wordt geen persoonlijk locatiepunt toegevoegd.
