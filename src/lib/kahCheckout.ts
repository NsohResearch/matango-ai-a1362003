import { callEdgeFunction } from "@/lib/edge-functions";

/** Opens the secure payment page for a Ka'h plan, setup fee included. */
export async function openKahCheckout(deploymentId: string, tier: string) {
  // Opened before the request so the browser doesn't treat it as a pop-up.
  const tab = window.open("", "_blank");
  try {
    const { url } = await callEdgeFunction("kah-portal", { action: "checkout", deployment_id: deploymentId, tier });
    if (tab) tab.location.href = url;
    else window.location.href = url;
  } catch (e) {
    tab?.close();
    throw e;
  }
}
