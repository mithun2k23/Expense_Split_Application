import { css } from "../css";
import { useState } from "react";
import { Link } from "react-router-dom";
import { useTrip } from "../hooks/useTripData";
import { useToast } from "../hooks/useToast";
import { api, ApiError } from "../services/api";
import { Button, Card, ConfirmDialog, Input, SectionTitle } from "../components/ui";
import { MemberAvatar } from "../components/MemberAvatar";
import { InviteActions } from "../components/ShareInvite";
import { toneStyle } from "../utils/text";
export default function MembersPage() {
	const { trip, overview, me, reload, fmt, readOnly } = useTrip();
	const toast = useToast();
	const [name, setName] = useState("");
	const [busy, setBusy] = useState(false);
	const [rm, setRm] = useState(null);
	const owner = me.role === "owner";
	const net = (id) => overview.balances.find((b) => b.member_id === id)?.net_balance_minor ?? 0;
	async function add() {
		if (!name.trim()) return;
		setBusy(true);
		try {
			await api.post(`/api/trips/${trip.id}/members`, { name: name.trim() });
			setName("");
			await reload();
			toast("Member added");
		} catch (e) {
			toast(e instanceof ApiError ? e.message : "Couldn't add", "error");
		} finally {
			setBusy(false);
		}
	}
	async function remove(m) {
		try {
			await api.del(`/api/trips/${trip.id}/members/${m.id}`);
			await reload();
			toast(`${m.display_name} removed`);
			setRm(null);
		} catch (e) {
			toast(e instanceof ApiError ? e.message : "Couldn't remove", "error");
			setRm(null);
		}
	}
	return <div className={css({ "& > :not(:last-child)": { marginBottom: "1rem" }, padding: "1rem" })}>
      <h1 className={css({ fontSize: "1.5rem", lineHeight: "1.3333", fontWeight: "700" })}>Members</h1>
      <Card sx={{ "& > :not(:last-child)": { borderBottomWidth: "1px", borderBottomStyle: "solid", borderColor: "#f1f5f9" }, ".dark &": { "& > :not(:last-child)": { borderColor: "#1d293d" } }, padding: "0" }}>
        {trip.members.map((m) => <div key={m.id} className={css({ display: "flex", alignItems: "center", gap: "0.75rem", paddingInline: "1rem", paddingBlock: "0.75rem" })}>
            <Link to={`/t/${trip.id}/members/${m.id}`} className={css({ display: "flex", minWidth: "0", flex: "1", alignItems: "center", gap: "0.75rem" })}>
              <MemberAvatar name={m.display_name} color={m.color} />
              <span className={css({ minWidth: "0" })}><span className={css({ display: "block", textOverflow: "ellipsis", whiteSpace: "nowrap", overflow: "hidden", fontWeight: "600" })}>{m.id === me.id ? `${m.display_name} (you)` : m.display_name}</span><span className={css({ fontSize: "0.75rem", lineHeight: "1.3333", color: "#62748e" })}>{m.role === "owner" ? "Trip creator" : "Member"}</span></span>
            </Link>
            <span className={css({ fontSize: "0.875rem", lineHeight: "1.4286", fontWeight: "600" }, toneStyle(net(m.id) > 0 ? "pos" : net(m.id) < 0 ? "neg" : "zero"))}>{net(m.id) === 0 ? "Settled" : fmt(net(m.id), { signed: true })}</span>
            {owner && !readOnly && m.role !== "owner" && <button aria-label={`Remove ${m.display_name}`} className={css({
  display: "grid",
  width: "2.5rem",
  height: "2.5rem",
  placeItems: "center",
  borderRadius: "9999px",
  color: "#e7000b",
  "&:hover": { backgroundColor: "#fef2f2" }
})} onClick={() => setRm(m)}>✕</button>}
          </div>)}
      </Card>
      {owner && !readOnly && <section><SectionTitle>Add someone who isn't here yet</SectionTitle>
          <div className={css({ display: "flex", gap: "0.5rem" })}><Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Friend's name" maxLength={60} onKeyDown={(e) => e.key === "Enter" && add()} /><Button onClick={add} loading={busy} disabled={!name.trim()}>Add</Button></div>
          <p className={css({ marginTop: "0.25rem", fontSize: "0.75rem", lineHeight: "1.3333", color: "#62748e" })}>They can later open the invite link and tap their name to take over this spot.</p>
        </section>}
      <section><SectionTitle>Invite</SectionTitle><InviteActions token={trip.invite_token} tripName={trip.name} /></section>
      {rm && <ConfirmDialog title={`Remove ${rm.display_name}?`} message="They'll lose access to this trip. Members who are part of expenses or payments can't be removed." confirmLabel="Remove" onConfirm={() => remove(rm)} onClose={() => setRm(null)} />}
    </div>;
}
