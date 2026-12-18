import type { AppView } from "../components/MainMenu";
import { FLOW_HINTS } from "../data/hints";
import YearCalendar from "../components/YearCalendar";

/**
 * Data Calendar: the dated work the Data Flow diagram implies, on one
 * twelve-month timeline (components/YearCalendar.tsx, dates in data/calendar.ts).
 * It was the second card on the Data Flow tab; it has its own tab so that
 * neither the diagram nor the calendar needs scrolling to be seen whole.
 */
export default function CalendarView({ onGo }: { onGo: (v: AppView, query?: string) => void }) {
  return (
    <div className="page">
      <section className="card wide">
        <h2 data-tip={FLOW_HINTS.calendar}>The year in the data flow: August 2026 to July 2027</h2>
        <YearCalendar />
        <p className="card-note">
          One lane for each part of the diagram on the{" "}
          <button type="button" className="stat-link" data-tip="Open the Data Flow tab: the diagram these lanes come from." onClick={() => onGo("flow")}>Data Flow</button>{" "}
          tab. Hover a bar or a diamond for what the work is, when it happens and where the date comes from; the panel stays open so you can select its text. Solid marks are from a published schedule.
          Dashed marks are inferred from general practice, from last year's pattern or from one Ohio institution's schedule, and each says which.
        </p>
      </section>
    </div>
  );
}
