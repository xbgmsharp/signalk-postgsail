# AppStore screenshots

The Signal K AppStore shows up to six screenshots on a plugin's detail page, and
the first one becomes the hero image. With none declared, the detail page omits
the hero image and shows a placeholder note instead.

Drop PNG or JPG files here, then declare them in `package.json`:

```json
"signalk": {
  "screenshots": [
    "assets/screenshots/logbook.png",
    "assets/screenshots/plugin-config.png",
    "assets/screenshots/dashboard.png"
  ]
}
```

`npm test` checks that every declared file exists and ships in the npm tarball,
so a typo fails CI rather than reaching the store.

## Suggested shots, in order

1. **Logbook / trip map** — a real voyage with the track drawn. This is the hero
   image: it has to show what the plugin gets you, not how it is configured.
2. **Plugin configuration** — the Signal K admin screen for PostgSail, so a
   browser can see setup is a host and a token.
3. **Monitoring dashboard** — Grafana or the PostgSail web UI showing history.

Capture at a consistent width (1280px or 1600px works well), light theme, and
crop out browser chrome and anything identifying: tokens, email addresses, MMSI,
and the position of a boat you would rather not publish.
