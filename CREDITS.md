# Credits and data licences

The **code** of EARTHGUARD is released under the MIT licence (see [LICENSE](LICENSE), Copyright 2026 Nottra). The **data** listed below is not MIT: it belongs to the sources and keeps its own licence and attribution requirements.

## Seismic data

- **USGS Earthquake Hazards Program**, global GeoJSON summary feed: <https://earthquake.usgs.gov/earthquakes/feed/v1.0/geojson.php>. USGS-produced data are public domain in the United States; third-party exceptions may apply. Credit: USGS Earthquake Hazards Program. Browser requests go directly to USGS.
- **INGV ISIDe**, ISIDe Working Group (2007), DOI <https://doi.org/10.13127/ISIDE>, endpoint <https://webservices.ingv.it/fdsnws/event/1/query>. Licence: CC BY 4.0 <https://creativecommons.org/licenses/by/4.0/>. Bounded query: Italian area 35–48°N, 5–20°E; magnitude ≥ 2; past 7 days; at most 200 records. Attribution is shown in the app. EARTHGUARD is not affiliated with INGV.
- **EMSC-CSEM SeismicPortal**, FDSN event service <https://www.seismicportal.eu/fdsn-wsevent.html>, endpoint <https://www.seismicportal.eu/fdsnws/event/1/query>. Licence: CC BY 4.0 <https://creativecommons.org/licenses/by/4.0/>. Credit: `EMSC-CSEM SeismicPortal, https://www.seismicportal.eu`; terms <https://www.seismicportal.eu/terms.html>. Bounded query: past 7 days; magnitude ≥ 4; at most 200 records; client-side ISF event-type filtering. EARTHGUARD is not affiliated with EMSC-CSEM.

## Terms read on 2026-12-12

- **USGS**: data in the U.S. public domain, no commercial ban, credit requested as a courtesy, no published request cap. The USGS name and identifier are trademarks: the app uses neither. <https://www.usgs.gov/information-policies-and-instructions/copyrights-and-credits>
- **INGV**: CC BY 4.0, attribution required, commercial use allowed, per-IP rate limit answered with 429 and `X-RateLimit-Reset`. <https://data.ingv.it/docs/legal-notes.html>
- **EMSC-CSEM**: datasets CC BY 4.0 with attribution, commercial use allowed. The website, services and databases are not CC BY 4.0: no bulk copy or mirror without written permission. <https://www.seismicportal.eu/terms.html>

Maps

- **Natural Earth**, 1:110m land outlines, public domain: <https://www.naturalearthdata.com/about/terms-of-use/>. The simplified land path is bundled in `public/world.mjs`. Shapes are orientation only, not authority, hazard or impact boundaries.

## Code and tooling

- Application code, tests and icons: MIT, Copyright 2026 Nottra.
- **axe-core** (development audit only, not shipped to the browser): Mozilla Public License 2.0, <https://github.com/dequelabs/axe-core/blob/develop/LICENSE>.
- **Lighthouse** (development audit only, not shipped): Apache License 2.0, <https://github.com/GoogleChrome/lighthouse/blob/main/LICENSE>.
- No runtime dependency, external JavaScript, hosted font or tracking script is loaded by the app.

## What is not covered by the MIT licence

Seismic records, catalogue names, place names and any data retrieved from USGS, INGV or EMSC remain subject to the terms above. Do not present modified or renamed data as an official service.
