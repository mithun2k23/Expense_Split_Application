import { css } from "../css";
import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { Button, Modal } from "./ui";
import { useToast } from "../hooks/useToast";
export const inviteUrl = (token) => `${window.location.origin}${import.meta.env.BASE_URL.replace(/\/$/, "")}/join/${token}`;
export async function copyText(text) {
	try {
		await navigator.clipboard.writeText(text);
		return true;
	} catch {
		const ta = document.createElement("textarea");
		ta.value = text;
		ta.style.position = "fixed";
		ta.style.opacity = "0";
		document.body.appendChild(ta);
		ta.select();
		const ok = document.execCommand("copy");
		ta.remove();
		return ok;
	}
}
/** Web Share API when available, clipboard fallback. */
export async function shareOrCopy(opts, toast) {
	if (navigator.share) {
		try {
			await navigator.share(opts);
			return;
		} catch (e) {
			if (e.name === "AbortError") return;
		}
	}
	const ok = await copyText([opts.text, opts.url].filter(Boolean).join("\n"));
	toast(ok ? "Copied to clipboard" : "Couldn't copy", ok ? "success" : "error");
}
export function QrModal({ url, title, onClose }) {
	const [src, setSrc] = useState("");
	useEffect(() => {
		QRCode.toDataURL(url, {
			width: 480,
			margin: 2
		}).then(setSrc).catch(() => setSrc(""));
	}, [url]);
	return <Modal title="Scan to join" onClose={onClose}>
      <div className={css({ display: "flex", flexDirection: "column", alignItems: "center", gap: "0.75rem" })}>
        {src ? <img src={src} alt={`QR code to join ${title}`} className={css({ width: "16rem", height: "16rem", borderRadius: "0.75rem", backgroundColor: "#fff", padding: "0.5rem" })} /> : <div className={css({
  width: "16rem",
  height: "16rem",
  animation: "pulse 2s cubic-bezier(0.4, 0, 0.6, 1) infinite",
  borderRadius: "0.75rem",
  backgroundColor: "#e2e8f0"
})} />}
        <p className={css({ textAlign: "center", fontSize: "0.875rem", lineHeight: "1.4286", color: "#62748e" })}>Friends scan this with their phone camera to join <b>{title}</b>.</p>
      </div>
    </Modal>;
}
export function InviteActions({ token, tripName }) {
	const toast = useToast();
	const [qr, setQr] = useState(false);
	const url = inviteUrl(token);
	return <>
      <div className={css({ display: "grid", gridTemplateColumns: "repeat(3,minmax(0,1fr))", gap: "0.5rem" })}>
        <Button variant="secondary" size="sm" onClick={async () => toast(await copyText(url) ? "Invite link copied" : "Couldn't copy", "success")}>Copy link</Button>
        <Button variant="secondary" size="sm" onClick={() => shareOrCopy({
		title: tripName,
		text: `Join "${tripName}" on TripSplit`,
		url
	}, toast)}>Share</Button>
        <Button variant="secondary" size="sm" onClick={() => setQr(true)}>Show QR</Button>
      </div>
      {qr && <QrModal url={url} title={tripName} onClose={() => setQr(false)} />}
    </>;
}
