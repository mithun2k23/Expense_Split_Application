import { css } from "../css";
import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useTrip } from "../hooks/useTripData";
import { useAsync } from "../hooks/useAsync";
import { useToast } from "../hooks/useToast";
import { api, ApiError } from "../services/api";
import { Button, Card, ConfirmDialog, ErasePrompt, ErrorState, LoadingState, SectionTitle } from "../components/ui";
import { useConfig } from "../hooks/useConfig";
import { longDate } from "../utils/text";
import { bpToPlain } from "../utils/money";
export default function ExpenseDetailPage() {
	const { eid } = useParams();
	const { trip, me, fmt, reload, readOnly } = useTrip();
	const nav = useNavigate();
	const toast = useToast();
	const { data, error, loading, reload: reloadE } = useAsync(() => api.get(`/api/expenses/${eid}`), [eid]);
	const cfg = useConfig();
	const [del, setDel] = useState(false);
	const [erase, setErase] = useState(false);
	if (!data) return loading ? <LoadingState /> : <ErrorState error={error} onRetry={reloadE} />;
	const e = data.expense;
	const base = `/t/${trip.id}`;
	const isMine = me.role === "owner" || e.created_by === me.id;
	const canEdit = !readOnly && !e.deleted_at && (isMine || trip.allow_edit);
	const canDelete = !readOnly && !e.deleted_at && (isMine || trip.allow_delete);
	async function restore() {
		try {
			await api.post(`/api/expenses/${e.id}/restore`);
			await Promise.all([reload(), reloadE()]);
			toast("Expense restored");
		} catch (x) {
			toast(x instanceof ApiError ? x.message : "Couldn't restore", "error");
		}
	}
	async function remove() {
		try {
			await api.del(`/api/expenses/${e.id}`);
			await reload();
			toast("Expense deleted");
			nav(`${base}/expenses`, { replace: true });
		} catch (x) {
			toast(x instanceof ApiError ? x.message : "Couldn't delete", "error");
			setDel(false);
		}
	}
	async function purge(password) {
		await api.post(`/api/expenses/${e.id}/purge`, { password });
		await reload();
		toast("Erased from history");
		nav(`${base}/expenses`, { replace: true });
	}
	const detail = (s) => e.split_type === "percentage" && s.percentage ? ` · ${bpToPlain(s.percentage)}%` : e.split_type === "shares" && s.shares ? ` · ${s.shares} sh` : "";
	const myShare = e.splits.find((s) => s.member_id === me.id)?.amount_minor ?? 0;
	return <div className={css({ "& > :not(:last-child)": { marginBottom: "1rem" }, padding: "1rem" })}>
      <Link to={`${base}/expenses`} className={css({ fontSize: "0.875rem", lineHeight: "1.4286", fontWeight: "600", color: "#4f46e5" })}>← Expenses</Link>
      {e.deleted_at && <p role="status" className={css({
  borderRadius: "0.75rem",
  backgroundColor: "#fef3c6",
  padding: "0.75rem",
  fontSize: "0.875rem",
  lineHeight: "1.4286",
  fontWeight: "500",
  color: "#7b3306"
})}>This expense was deleted and is not counted in balances.</p>}
      <Card>
        <h1 className={css({ fontSize: "1.5rem", lineHeight: "1.3333", fontWeight: "700" })}>{e.description}</h1>
        <p className={css({ marginTop: "0.25rem", fontSize: "2.25rem", lineHeight: "1.1111", fontWeight: "800" })}>{fmt(e.amount_minor)}</p>
        <dl className={css({
  marginTop: "0.75rem",
  display: "grid",
  gridTemplateColumns: "repeat(2,minmax(0,1fr))",
  rowGap: "0.5rem",
  fontSize: "0.875rem",
  lineHeight: "1.4286"
})}>
          <dt className={css({ color: "#62748e" })}>Paid by</dt><dd className={css({ fontWeight: "600" })}>{e.paid_by_member_id === me.id ? "You" : e.paid_by_name}</dd>
          <dt className={css({ color: "#62748e" })}>Date</dt><dd className={css({ fontWeight: "600" })}>{longDate(e.expense_date)}</dd>
          <dt className={css({ color: "#62748e" })}>Category</dt><dd className={css({ fontWeight: "600" })}>{e.category ?? "—"}</dd>
          <dt className={css({ color: "#62748e" })}>Split</dt><dd className={css({ fontWeight: "600", textTransform: "capitalize" })}>{e.split_type}</dd>
          <dt className={css({ color: "#62748e" })}>Added by</dt><dd className={css({ fontWeight: "600" })}>{e.created_by === me.id ? "You" : e.created_by_name}</dd>
        </dl>
      </Card>
      <section>
        <SectionTitle>Who owes what for this expense</SectionTitle>
        <Card sx={{ "& > :not(:last-child)": { borderBottomWidth: "1px", borderBottomStyle: "solid", borderColor: "#f1f5f9" }, ".dark &": { "& > :not(:last-child)": { borderColor: "#1d293d" } }, padding: "0" }}>
          {e.splits.map((s) => <div key={s.member_id} className={css({ display: "flex", alignItems: "center", justifyContent: "space-between", paddingInline: "1rem", paddingBlock: "0.75rem" })}>
              <span className={css({ fontWeight: "500" })}>{s.member_id === me.id ? "You" : s.name}<span className={css({ fontSize: "0.875rem", lineHeight: "1.4286", color: "#62748e" })}>{detail(s)}</span></span>
              <span className={css({ fontWeight: "700", fontVariantNumeric: "tabular-nums" })}>{fmt(s.amount_minor)}</span>
            </div>)}
        </Card>
        <p className={css({ marginTop: "0.5rem", fontSize: "0.875rem", lineHeight: "1.4286", color: "#62748e" })}>
          {e.paid_by_member_id === me.id ? `You paid ${fmt(e.amount_minor)}. Your share is ${fmt(myShare)}.` : myShare ? `${e.paid_by_name} paid. You owe ${fmt(myShare)} of it.` : `You're not part of this expense.`}
        </p>
      </section>
      <div className={css({ display: "grid", gridTemplateColumns: "repeat(2,minmax(0,1fr))", gap: "0.75rem" })}>
        {e.deleted_at ? !readOnly && <Button onClick={restore}>Restore</Button> : <>
          {canEdit && <Button variant="secondary" onClick={() => nav(`${base}/expenses/${e.id}/edit`)}>Edit</Button>}
          {canDelete && <Button variant="danger" onClick={() => setDel(true)}>Delete</Button>}
        </>}
      </div>
      {cfg.purge_enabled && !readOnly && <button type="button" onClick={() => setErase(true)} className={css({ display: "block", marginInline: "auto", fontSize: "0.8125rem", lineHeight: "1.4286", fontWeight: "600", color: "#90a1b9", textDecorationLine: "underline", "&:hover": { color: "#e7000b" } })}>Erase from history…</button>}
      {erase && <ErasePrompt what="this expense" onErase={purge} onClose={() => setErase(false)} />}
      {del && <ConfirmDialog title="Delete expense?" message="Deleting this expense will change everyone's balances. You can restore it later from the expense list." onConfirm={remove} onClose={() => setDel(false)} />}
    </div>;
}
