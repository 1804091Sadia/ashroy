import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cellsAround, distance, geohash, direction, bearing, formatDistance } from '../src/engine/geo.ts';
import { rainRisk, summarizeFlood, summarizeWeather, windRisk } from '../src/engine/weather.ts';
import { kindOf, namedSheltersQuery, overpassFailed, parsePlaces, placesQuery } from '../src/engine/places.ts';
import { sanitizeNote } from '../src/engine/reports.ts';
import { parseGdacs } from '../src/engine/alerts.ts';

const DHAKA = { lat: 23.8103, lon: 90.4125 };
const CTG = { lat: 22.3569, lon: 91.7832 };

test('distance and direction Dhaka → Chattogram', () => {
  const d = distance(DHAKA, CTG) / 1000;
  assert.ok(d > 200 && d < 225, `${d} km`);
  assert.equal(direction(bearing(DHAKA, CTG)).en, 'south-east');
  assert.equal(formatDistance(1530, 'bn'), '১.৫ কিমি');
  assert.equal(formatDistance(420, 'en'), '420 m');
});

test('geohash matches the reference algorithm', () => {
  assert.equal(geohash(57.64911, 10.40744, 11), 'u4pruydqqvj');
  assert.equal(geohash(DHAKA.lat, DHAKA.lon, 4), geohash(DHAKA.lat + 0.01, DHAKA.lon + 0.01, 4));
  const cells = cellsAround(DHAKA.lat, DHAKA.lon, 4);
  assert.equal(cells.length, 9);
  assert.ok(cells.includes(geohash(DHAKA.lat, DHAKA.lon, 4)));
});

test('rain and wind levels follow BMD-style thresholds', () => {
  assert.equal(rainRisk(5), 'calm');
  assert.equal(rainRisk(30), 'watch');
  assert.equal(rainRisk(60), 'warning');
  assert.equal(rainRisk(120), 'danger');
  assert.equal(windRisk(30), 'calm');
  assert.equal(windRisk(70), 'warning');
  assert.equal(windRisk(110), 'danger');
});

test('weather summary uses the next 24 hours and the worst day', () => {
  const hours = Array.from({ length: 48 }, (_, i) => `2027-05-01T${String(i % 24).padStart(2, '0')}:00`).map((t, i) => (i >= 24 ? t.replace('05-01', '05-02') : t));
  const s = summarizeWeather({
    current: { temperature_2m: 29, precipitation: 2, wind_speed_10m: 20, wind_gusts_10m: 40, weather_code: 63, time: '2027-05-01T06:00' },
    hourly: { time: hours, precipitation: hours.map((_, i) => (i >= 6 && i < 12 ? 8 : 0)), wind_gusts_10m: hours.map((_, i) => (i === 10 ? 75 : 30)) },
    daily: { time: ['2027-05-01', '2027-05-02', '2027-05-03'], precipitation_sum: [48, 10, 2], wind_gusts_10m_max: [75, 40, 30], weather_code: [63, 61, 3] },
  });
  assert.equal(s.next24.rain, 48);
  assert.equal(s.next24.maxGust, 75);
  assert.equal(s.next24.rainHours, 6);
  assert.equal(s.rainRisk, 'warning');
  assert.equal(s.windRisk, 'warning');
});

test('river flood trend: a rising forecast is flagged', () => {
  const days = Array.from({ length: 14 }, (_, i) => `2027-07-${String(i + 1).padStart(2, '0')}`);
  const q = days.map((_, i) => (i < 7 ? 1000 : 1000 + (i - 6) * 180));
  const f = summarizeFlood({ daily: { time: days, river_discharge: q } }, '2027-07-07');
  assert.ok(f);
  assert.ok(f!.ratio > 2, String(f!.ratio));
  assert.equal(f!.risk, 'danger');
  const calm = summarizeFlood({ daily: { time: days, river_discharge: days.map(() => 800) } }, '2027-07-07');
  assert.equal(calm?.risk, 'calm');
});

test('OSM places are classified, deduplicated and sorted by distance', () => {
  assert.equal(kindOf({ amenity: 'shelter', shelter_type: 'public_transport' }), null);
  assert.equal(kindOf({ name: 'Kalipur Govt Primary School cum Cyclone Shelter', amenity: 'school' }), 'shelter');
  assert.equal(kindOf({ amenity: 'hospital' }), 'hospital');
  assert.equal(kindOf({ amenity: 'fire_station' }), 'fire');
  const near = { lat: 22.15, lon: 90.12 };
  const places = parsePlaces(
    {
      elements: [
        { type: 'node', id: 1, lat: 22.2, lon: 90.12, tags: { name: 'Far Cyclone Centre' } },
        { type: 'way', id: 2, center: { lat: 22.151, lon: 90.121 }, tags: { name: 'Near Cyclone Shelter', 'name:bn': 'কাছের আশ্রয়কেন্দ্র' } },
        { type: 'node', id: 3, lat: 22.151, lon: 90.121, tags: { name: 'Near Cyclone Shelter' } },
        { type: 'node', id: 4, lat: 22.16, lon: 90.13, tags: { amenity: 'shelter', shelter_type: 'gazebo' } },
      ],
    },
    near,
  );
  assert.equal(places.length, 2);
  assert.equal(places[0].name, 'Near Cyclone Shelter');
  assert.equal(places[0].nameBn, 'কাছের আশ্রয়কেন্দ্র');
  assert.ok(placesQuery(near).includes('around:25000,22.15000,90.12000'));
});

test('GDACS alerts: nearby cyclones and Bangladesh floods kept, far or old events dropped', () => {
  const now = Date.parse('2027-05-20T12:00:00Z');
  const feat = (type: string, level: string, lon: number, lat: number, extra: Record<string, unknown> = {}) => ({
    geometry: { type: 'Point', coordinates: [lon, lat] },
    properties: { eventtype: type, eventid: Math.round(lon * 100 + lat), alertlevel: level, iscurrent: 'true', name: `${type} test`, fromdate: '2027-05-19T00:00:00', ...extra },
  });
  const alerts = parseGdacs(
    {
      features: [
        feat('TC', 'Orange', 89.5, 18.2), // Bay of Bengal, ~620 km south of Dhaka
        feat('FL', 'Green', 92.5, 26.2, { affectedcountries: [{ iso3: 'IND' }, { iso3: 'BGD' }] }), // Assam flood that affects BD
        feat('FL', 'Green', -77.2, 38.9), // USA
        feat('EQ', 'Green', 90.6, 24.0, { fromdate: '2027-05-01T00:00:00' }), // old quake
        feat('EQ', 'Green', 91.0, 24.5, { iscurrent: 'false' }),
        feat('WF', 'Green', 90.5, 23.9),
      ],
    },
    DHAKA,
    now,
  );
  assert.deepEqual(
    alerts.map((a) => a.type),
    ['TC', 'WF', 'FL'],
  );
  assert.equal(alerts[0].level, 'orange');
  assert.ok(alerts[2].affectsBangladesh);
});

test('public report notes cannot carry phone numbers or links', () => {
  assert.equal(sanitizeNote('Water knee-deep. Call 01711-223344 or visit http://x.y'), 'Water knee-deep. Call or visit');
  assert.equal(sanitizeNote('রাস্তায় হাঁটুপানি, ০১৭১১২২৩৩৪৪ নম্বরে কল দিন'), 'রাস্তায় হাঁটুপানি, নম্বরে কল দিন');
  assert.equal(sanitizeNote('x'.repeat(300)).length, 120);
});

test('shelter names: strong words always count, a bare "shelter" only on public buildings', () => {
  assert.equal(kindOf({ name: 'Char Kukri Mukri Mujib Killa', building: 'yes' }), 'shelter');
  assert.equal(kindOf({ name: 'Shelter Holdings Tower', building: 'apartments' }), null);
  assert.equal(kindOf({ name: 'Green Shelter Bank Booth', amenity: 'bank' }), null);
  assert.equal(kindOf({ name: 'Union Shelter Centre', building: 'school' }), 'shelter');
  assert.ok(namedSheltersQuery(DHAKA).includes('way(around:25000,23.81030,90.41250)["building"]'));
  assert.ok(overpassFailed({ remark: 'runtime error: Query timed out in "query" at line 3 after 56 seconds.' }));
  assert.ok(!overpassFailed({}));
});
