# Covey plugins

Plugins extend Covey's household display with information from another service. A plugin has a server adapter and a Covey-owned UI presentation. The browser does not load plugin code from the connected service.

## Surfaces

- **Plugins settings:** discovery, setup, connection health, and on/off controls. This surface always exists for an available plugin.
- **Plugin settings tab:** appears after the plugin is connected and enabled. It shows the selected data and a route back to connection management.
- **Today summary:** an optional compact card with a strict space budget. It must preserve the event and task layout at display sizes without scrolling.
- **Full page:** an optional page after Tasks. It joins the same swipe and pagination system and appears only while connected and enabled.

Each plugin declares its surfaces and capabilities in `plugin-catalog.js`. The initial Home Assistant plugin uses `status` only. Future capabilities such as controls will need explicit authorization and separate UI treatment.

## Server boundary

The server owns credentials, connection checks, polling, and mapping source-specific data into a small display model. The UI receives names, values, units, health, and update time. It never receives access tokens or raw service responses. Every network request has a timeout; unavailable integrations leave the rest of Covey working.

Home Assistant is bundled as the first plugin. Third-party code loading, a plugin marketplace, and home device actions are outside this first version of the contract. A later extension should register adapters at startup with a versioned manifest, validate their outputs, and grant only declared capabilities and surfaces.
