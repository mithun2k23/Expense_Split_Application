import { css } from "../css";
import { useTrip } from "../hooks/useTripData";
import { useAsync } from "../hooks/useAsync";
import { api } from "../services/api";
import { Card, EmptyState, ErrorState, LoadingState } from "../components/ui";
import { dateTime } from "../utils/text";
export default function ActivityPage() {
	const { trip, overview } = useTrip();
	const { data, error, loading, reload } = useAsync(() => api.get(`/api/trips/${trip.id}/activity`), [
		trip.id,
		overview.expense_count,
		overview.total_spent_minor
	]);
	if (!data) return loading ? <LoadingState /> : <ErrorState error={error} onRetry={reload} />;
	return <div className={css({ "& > :not(:last-child)": { marginBottom: "0.75rem" }, padding: "1rem" })}>
      <h1 className={css({ fontSize: "1.5rem", lineHeight: "1.3333", fontWeight: "700" })}>Activity</h1>
      {data.activity.length === 0 ? <EmptyState title="Nothing yet" /> : <Card sx={{ "& > :not(:last-child)": { borderBottomWidth: "1px", borderBottomStyle: "solid", borderColor: "#f1f5f9" }, ".dark &": { "& > :not(:last-child)": { borderColor: "#1d293d" } }, padding: "0" }}>
        {data.activity.map((a) => <div key={a.id} className={css({ paddingInline: "1rem", paddingBlock: "0.75rem" })}><p className={css({ fontWeight: "500" })}>{a.text}</p><p className={css({ fontSize: "0.75rem", lineHeight: "1.3333", color: "#62748e" })}>{dateTime(a.created_at)}</p></div>)}
      </Card>}
    </div>;
}
