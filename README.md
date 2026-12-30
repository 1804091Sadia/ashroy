<div align="center">

<img src="public/icons/icon-192.png" width="88" alt="Ashroy logo" />

# Ashroy · আশ্রয়

**Disaster help, near you: a free flood, cyclone and emergency companion for Bangladesh.**

Ashroy shows the **rain, wind and river-flood outlook for your exact area**, any **active cyclone or flood alerts**
in the region, the **nearest cyclone shelter and hospital** with directions, and a **live community map** where
neighbours mark flooded roads, rescue needs and open shelters. One tap on **SOS** shares your location, texts your
family and calls 999. Everything is in Bangla and English, and the guides work offline.

[**Open the web app**](https://ashroy-bd.vercel.app) ·
[**Download for Android (APK)**](https://github.com/1804091Sadia/ashroy/releases/latest/download/Ashroy.apk) ·
[Report an issue](https://github.com/1804091Sadia/ashroy/issues)

</div>

| Right now | Shelter map | Prepare | SOS |
| :---: | :---: | :---: | :---: |
| <img src="docs/screenshots/now.png" width="200" alt="Risk for your area" /> | <img src="docs/screenshots/map.png" width="200" alt="Shelters and community reports" /> | <img src="docs/screenshots/prepare.png" width="200" alt="Emergency kit and guides" /> | <img src="docs/screenshots/sos.png" width="200" alt="SOS" /> |

## Why

Bangladesh faces cyclones, monsoon and flash floods, landslides, lightning and heat every year. Warnings exist,
but they are spread over radio, TV, 1090 and Facebook, and they rarely answer the questions people actually have:
*is my area at risk in the next day or two, where is the nearest shelter, which roads are under water, and how do
I tell my family where I am?* Ashroy puts those answers on one screen.

## Features

- **Risk for your area**: one clear level (no warning · stay alert · warning · danger) with the reasons. It combines
  the next-24-hour rain (BMD-style 23/44/89 mm thresholds), the strongest wind gust (45/62/89 km/h), the river
  outlook and active regional alerts.
- **River flood outlook** from the GloFAS model: the forecast river flow compared with last week, as a small chart.
- **Active alerts** from GDACS (UN and European Commission): cyclones in the Bay of Bengal, floods affecting
  Bangladesh, recent earthquakes nearby.
- **Nearest shelter and hospital** from OpenStreetMap, with distance, direction and one-tap directions.
- **Community map**: shelters, hospitals, police and fire stations, plus reports from people nearby: *people need
  rescue, medical help, food or water, road flooded, road blocked, shelter open or full, power outage*. Others can
  confirm a report or mark it solved. Reports disappear after 48 hours.
- **SOS**: a fresh GPS fix shown in large digits you can read to the 999 operator, one-tap sharing to WhatsApp,
  Messenger or SMS, SMS to your saved family contacts (works without internet), a call to 999 and a loud alarm.
- **Prepare**: an emergency-bag checklist, a family plan (contacts and a meeting point), what to do before, during
  and after cyclones, floods, lightning, earthquakes, landslides, heat waves and fires, and the cyclone warning
  signals for sea and river ports explained simply.
- **Help**: Bangladesh emergency numbers (999, 102, 1090, 16263, 333) as tap-to-call buttons.
- Android app with GPS, an installable web app (PWA), offline caches of the last forecast and places, light and
  dark themes.

## Privacy

Your location stays on your device. It is used to fetch the forecast (Open-Meteo), river outlook, alerts and nearby
places (OpenStreetMap). It is sent to Ashroy's server only when you post a community report, and then only the
report's point (rounded to about 10 m), its type and a short note. Notes are stripped of phone numbers, e-mail
addresses and links. No names, accounts or IP addresses are stored, and reports are deleted after 48 hours. Your
family contacts and checklist never leave the phone.

## How it works

```
your location ─┬─► Open-Meteo forecast ──► rain / gust risk ───────────┐
               ├─► GloFAS river discharge ─► forecast ÷ last week ─────┤
               ├─► GDACS events ──► distance / Bangladesh filter ──────┼─► overall risk + reasons
               ├─► Overpass (OpenStreetMap) ─► shelters, hospitals, police, fire (cached 7 days)
               └─► /api/reports ─► 3×3 geohash cells ─► community reports (Vercel Blob, 48 h)
```

- `src/engine/` is pure TypeScript with tests: geo maths and geohash, weather and flood risk, OSM place parsing,
  GDACS alert filtering, report rules.
- `api/reports.ts` is a Vercel function. Each geohash-4 cell (about 40 × 20 km) is one private JSON blob, updated
  with ETag compare-and-swap so concurrent reports are not lost, with per-connection rate limits.
- The map uses Leaflet with the Humanitarian OpenStreetMap style (hosted by OSM France, with the standard OSM tiles as a fallback) and loads only when you open it.

## Run it yourself

```bash
npm install
npm run dev          # web app on http://localhost:5173
npm test             # engine tests (Node 24+)
npm run build        # type-check + production build
```

Community reports need a Vercel Blob store connected to the project (`BLOB_READ_WRITE_TOKEN`). Without it the map
works and the report button is turned off.

Android (Capacitor 9): `npm run cap:sync`, then build `android/` with Android Studio or
`cd android && ./gradlew assembleRelease`.

## Disclaimer

Ashroy is a guide built on open data and community reports. It is not an official warning service. Always follow
the Bangladesh Meteorological Department, the Department of Disaster Management and local authorities. In an
emergency call **999**; for recorded disaster warnings call **1090** (free).

## Credits

Forecasts by [Open-Meteo](https://open-meteo.com) (CC BY 4.0) · river discharge by
[GloFAS / Copernicus](https://global-flood.emergency.copernicus.eu) via Open-Meteo · alerts by
[GDACS](https://www.gdacs.org) · map data © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors ·
map style by the [Humanitarian OpenStreetMap Team](https://www.hotosm.org), tiles hosted by [OSM France](https://openstreetmap.fr) · place search by Nominatim · font Hind Siliguri.

## License

MIT © Sadia Islam Nova
