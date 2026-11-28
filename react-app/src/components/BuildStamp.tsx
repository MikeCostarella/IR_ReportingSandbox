import { HINTS } from "../data/hints";

function fmt(iso: string | undefined, withTime: boolean): string {
  if (!iso) return "—";
  try {
    return new Date(iso).toLocaleString(undefined, {
      year: "numeric",
      month: "short",
      day: "numeric",
      ...(withTime ? { hour: "2-digit", minute: "2-digit", timeZoneName: "short" } : {}),
    });
  } catch {
    return iso;
  }
}

/**
 * Footer strip: when the data files were generated, the fleet copyright line,
 * and when this build was produced (injected at build time via __BUILD_TIME__).
 */
export default function BuildStamp({ dataBuilt }: { dataBuilt?: string }) {
  return (
    <div id="footer">
      <span id="data-date" data-tip={HINTS.footer.data}>Synthetic data generated {fmt(dataBuilt, true)}</span>
      <span id="copyright">© 2026 Costarella Innovations, LLC. All rights reserved.</span>
      <span id="build-time" data-tip={HINTS.footer.build}>Build: {fmt(__BUILD_TIME__, true)}</span>
    </div>
  );
}
