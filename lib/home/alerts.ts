export type Alert = {
  id: string;
  kind: "heat";
  title: string;
  message: string;
  /** True for demo data, shown with a visible "Demo" label. */
  demo: boolean;
};

/**
 * Active alerts for a city. The Prevenzione section will connect real alerts later.
 * For now: a demo heat-wave alert when DEMO_ALERT=heat, otherwise none.
 */
export async function getActiveAlerts(city: string): Promise<Alert[]> {
  if (process.env.DEMO_ALERT === "heat") {
    return [
      {
        id: "demo-heat",
        kind: "heat",
        title: "Ondata di calore",
        message: `Oggi a ${city} è previsto molto caldo. Evita il sole nelle ore centrali e bevi spesso.`,
        demo: true,
      },
    ];
  }
  return [];
}
