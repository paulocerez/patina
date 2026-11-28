// A surface for `patina lint` tests: German labels, except for one enum value.
import { defineSurface, t } from "@patina-ui/core";

export const overview = defineSurface({
  id: "overview",
  version: 1,
  base: {
    schemaVersion: 1,
    surfaceId: "overview",
    baseVersion: 1,
    root: "page",
    nodes: { page: { component: "Page", props: { range: "last7days" } } },
  },
  components: {
    Page: {
      description: "The start page.",
      props: {
        range: t.enum(["today", "last7days"], {
          label: { de: "Standard-Zeitraum", en: "Default range" },
          labels: { last7days: { de: "Letzte 7 Tage", en: "Last 7 days" } },
        }),
      },
    },
  },
});

export const surfaces = [overview];
