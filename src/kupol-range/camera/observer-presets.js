import * as Cesium from 'cesium';

const DEG = Math.PI / 180;
const LAT_METERS_PER_DEGREE = 110574;
const LON_METERS_PER_DEGREE = 111320;

function finite(value, label) {
  if (!Number.isFinite(value)) throw new TypeError(`${label} must be finite`);
}

function observerPose({ longitude, latitude, distance, elevationDegrees, bearingDegrees }) {
  const elevation = elevationDegrees * DEG;
  const bearing = bearingDegrees * DEG;
  const horizontal = distance * Math.cos(elevation);
  const east = horizontal * Math.sin(bearing);
  const south = horizontal * Math.cos(bearing);
  const latitudeRadians = latitude * DEG;
  const observerLatitude = Math.max(-89.5, Math.min(89.5, latitude - south / LAT_METERS_PER_DEGREE));
  const observerLongitude = longitude + east / (LON_METERS_PER_DEGREE * Math.max(0.05, Math.cos(latitudeRadians)));
  const observerHeight = Math.max(250, distance * Math.sin(elevation));

  const target = Cesium.Cartesian3.fromDegrees(longitude, latitude, 0);
  const position = Cesium.Cartesian3.fromDegrees(observerLongitude, observerLatitude, observerHeight);
  const direction = Cesium.Cartesian3.normalize(
    Cesium.Cartesian3.subtract(target, position, new Cesium.Cartesian3()),
    new Cesium.Cartesian3(),
  );
  const enu = Cesium.Transforms.eastNorthUpToFixedFrame(position);
  let up = Cesium.Matrix4.getColumn(enu, 1, new Cesium.Cartesian3());
  const alongView = Cesium.Cartesian3.dot(up, direction);
  up = Cesium.Cartesian3.subtract(
    up,
    Cesium.Cartesian3.multiplyByScalar(direction, alongView, new Cesium.Cartesian3()),
    new Cesium.Cartesian3(),
  );
  if (Cesium.Cartesian3.magnitudeSquared(up) < 1e-10) {
    up = Cesium.Matrix4.getColumn(enu, 0, new Cesium.Cartesian3());
  }
  Cesium.Cartesian3.normalize(up, up);

  return Object.freeze({ position, direction, up });
}

/**
 * Build browser-native observer presets around a selected educational scene.
 * The poses contain no fixed site coordinates, target anchors or employment data.
 */
export function createObserverCameraPresets({ longitude, latitude, radiusMeters }) {
  finite(longitude, 'longitude');
  finite(latitude, 'latitude');
  finite(radiusMeters, 'radiusMeters');
  if (latitude < -90 || latitude > 90) throw new RangeError('latitude must be between -90 and 90');
  if (radiusMeters <= 0) throw new RangeError('radiusMeters must be positive');

  return Object.freeze({
    overview: observerPose({
      longitude, latitude,
      distance: Math.max(5000, radiusMeters * 3.5),
      elevationDegrees: 42,
      bearingDegrees: 0,
    }),
    cinematic: observerPose({
      longitude, latitude,
      distance: Math.max(3500, radiusMeters * 2.2),
      elevationDegrees: 25,
      bearingDegrees: 32,
    }),
  });
}
