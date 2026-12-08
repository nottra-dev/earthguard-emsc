# Optional backend and multi-hazard scope (not implemented)

This release is deliberately static. The browser contacts each catalogue directly, keeps snapshots and user preferences on the device, and has no server-side account, database or scheduler. That is sufficient for the current product: consultation with explicit provenance, no prediction and no emergency alerting.

## When a backend would be justified

- **Scheduled ingestion.** Fetch each catalogue server-side, store immutable snapshots with acquisition metadata, and serve a versioned API. This would stabilise rate limits and allow a shared revision history instead of per-device copies.
- **Cross-device watchlists.** Requires accounts and a privacy decision. Coordinates are sensitive; a backend would need explicit consent, data minimisation, deletion and no third-party analytics by default.
- **Reliable notifications.** Server-side push (Web Push/VAPID) would be needed for delivery while the app is closed. The message policy would remain cautious: new events above a user threshold near saved places, batched, no prediction, no alarmist wording.
- **Official EventID resolution.** Server-side caching of authoritative association records could upgrade advisory candidates, but only with a documented source and attribution. Proximity alone must never become “confirmed”.

## Constraints for any future backend

1. No catalogue mirror redistribution without checking each licence (USGS public domain; INGV and EMSC CC BY 4.0 with attribution).
2. No automatic fusion exposed as fact. Store observations and advisory candidates separately; keep both sources and windows in the response.
3. No prediction, intensity or damage estimates unless a validated model and its uncertainty are shipped.
4. No credentials in the repository. Secrets belong in the hosting secret store.
5. Retain acquisition timestamps; never present a cached or delayed record as fresh.
6. Rate-limit and back off per source; never bypass source quotas.

## Multi-hazard later

The interface is earthquake-specific on purpose. Floods, wildfires and landslides have different authorities, temporal scales and false-positive costs. A multi-hazard expansion would require separate adapters, separate uncertainty models, a clear “not an alert service” boundary, and a review of notification thresholds. It is not part of release 1.0.0.
