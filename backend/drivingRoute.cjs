function coordinates(point) {
  if (
    !point ||
    !Number.isFinite(point.latitude) ||
    Math.abs(point.latitude) > 90 ||
    !Number.isFinite(point.longitude) ||
    Math.abs(point.longitude) > 180
  ) {
    return null;
  }
  return { latitude: point.latitude, longitude: point.longitude };
}

// Mount on the existing API after JSON parsing, authentication and rate limiting.
async function drivingRoute(req, res) {
  const origin = coordinates(req.body?.origin);
  const destination = coordinates(req.body?.destination);
  if (!origin || !destination) {
    return res.status(400).json({ error: 'Invalid route coordinates.' });
  }

  const apiKey = process.env.GOOGLE_ROUTES_API_KEY;
  if (!apiKey) {
    return res.status(503).json({ error: 'Routing is unavailable.' });
  }

  try {
    const upstream = await fetch(
      'https://routes.googleapis.com/directions/v2:computeRoutes',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Goog-Api-Key': apiKey,
          'X-Goog-FieldMask':
            'routes.distanceMeters,routes.duration,routes.polyline.encodedPolyline',
        },
        body: JSON.stringify({
          origin: { location: { latLng: origin } },
          destination: { location: { latLng: destination } },
          travelMode: 'DRIVE',
        }),
        signal: AbortSignal.timeout(10000),
      },
    );
    if (!upstream.ok) {
      return res.status(502).json({ error: 'Routing request failed.' });
    }

    const { routes } = await upstream.json();
    const route = routes?.[0];
    res.set('Cache-Control', 'no-store');
    if (!route) return res.json({ route: null });

    return res.json({
      route: {
        distanceMeters: route.distanceMeters,
        duration: route.duration,
        encodedPolyline: route.polyline?.encodedPolyline,
      },
    });
  } catch {
    return res.status(502).json({ error: 'Routing request failed.' });
  }
}

module.exports = drivingRoute;
