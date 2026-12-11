import { randomUUID } from "node:crypto";
import { config } from "../config.js";
import { badRequest, unavailable } from "./errors.js";

/**
 * Google Places (New) + Routes, proxied so the Maps key stays server-side.
 * Every function here degrades gracefully when no key is configured.
 */

const PLACES_API = "https://places.googleapis.com/v1";
const ROUTES_API = "https://routes.googleapis.com/directions/v2:computeRoutes";

/** Resolve a place id to a Google-verified address and coordinates. */
export async function resolvePlace(placeId) {
  const response = await fetch(`${PLACES_API}/places/${encodeURIComponent(placeId)}`, {
    headers: { "X-Goog-Api-Key": config.mapsKey, "X-Goog-FieldMask": "id,formattedAddress,location" },
  });
  if (!response.ok) throw badRequest(`Could not resolve that address (HTTP ${response.status}).`);

  const body = await response.json();
  if (!body.location || !body.formattedAddress) throw badRequest("That address has no usable location.");

  return {
    placeId: body.id ?? placeId,
    address: body.formattedAddress,
    lat: body.location.latitude,
    lng: body.location.longitude,
  };
}

export async function autocomplete(query, sessionToken) {
  if (!config.mapsKey) return { suggestions: [], unavailable: true };

  const response = await fetch(`${PLACES_API}/places:autocomplete`, {
    method: "POST",
    headers: { "X-Goog-Api-Key": config.mapsKey, "Content-Type": "application/json" },
    body: JSON.stringify({
      input: query,
      includedRegionCodes: [config.placesRegion],
      sessionToken: sessionToken || randomUUID(),
    }),
  });

  if (!response.ok) {
    console.error("Places autocomplete failed", response.status, await response.text());
    throw unavailable("Address search is unavailable right now.");
  }

  const body = await response.json();
  const suggestions = (body.suggestions ?? [])
    .map((s) => s.placePrediction)
    .filter((p) => p?.placeId)
    .map((p) => ({
      placeId: p.placeId,
      primaryText: p.structuredFormat?.mainText?.text ?? "",
      secondaryText: p.structuredFormat?.secondaryText?.text ?? "",
    }));

  return { suggestions };
}

const EARTH_RADIUS_KM = 6371;
/** Roads wander; a straight line understates real distance. */
const ROAD_WINDING_FACTOR = 1.25;

export function haversineKm(a, b) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.sqrt(h));
}

/** Road distance between two resolved places. Never throws — falls back to an estimate that says so. */
export async function routeBetween(origin, destination) {
  const fallback = () => ({
    distanceKm: Math.round(haversineKm(origin, destination) * ROAD_WINDING_FACTOR * 10) / 10,
    durationMinutes: null,
    estimated: true,
  });

  if (!config.mapsKey) return fallback();

  try {
    const response = await fetch(ROUTES_API, {
      method: "POST",
      headers: {
        "X-Goog-Api-Key": config.mapsKey,
        "Content-Type": "application/json",
        "X-Goog-FieldMask": "routes.distanceMeters,routes.duration",
      },
      body: JSON.stringify({
        origin: { placeId: origin.placeId },
        destination: { placeId: destination.placeId },
        travelMode: "DRIVE",
        routingPreference: "TRAFFIC_UNAWARE",
      }),
    });
    if (!response.ok) {
      console.warn("Routes API failed", response.status, await response.text());
      return fallback();
    }
    const route = (await response.json()).routes?.[0];
    if (!route?.distanceMeters) return fallback();

    // duration is a protobuf duration string, e.g. "4523s".
    const seconds = route.duration ? Number.parseInt(route.duration, 10) : NaN;
    return {
      distanceKm: Math.round((route.distanceMeters / 1000) * 10) / 10,
      durationMinutes: Number.isFinite(seconds) ? Math.round(seconds / 60) : null,
      estimated: false,
    };
  } catch (error) {
    console.warn("Routes API threw", error);
    return fallback();
  }
}

/**
 * Resolve a pickup/delivery pair to a road distance. Place ids are optional:
 * free-text addresses still price, just without a distance component.
 */
export async function routeForPlaces(originPlaceId, destinationPlaceId) {
  if (!originPlaceId || !destinationPlaceId || !config.mapsKey) {
    return { route: null, origin: null, destination: null };
  }
  const [origin, destination] = await Promise.all([resolvePlace(originPlaceId), resolvePlace(destinationPlaceId)]);
  return { route: await routeBetween(origin, destination), origin, destination };
}
