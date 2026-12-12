// Covey-owned plugin descriptors. Plugins provide data to named UI surfaces;
// they never inject arbitrary HTML, scripts, or styles into the display.
export const PLUGIN_CATALOG = Object.freeze([
  Object.freeze({
    id: 'home-assistant',
    name: 'Home Assistant',
    description: 'Selected home statuses for Today and a dedicated Home page.',
    capabilities: Object.freeze(['status']),
    surfaces: Object.freeze(['today', 'page', 'settings']),
    page: 'home',
  }),
]);
