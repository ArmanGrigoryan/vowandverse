"use client";

import { useActionState } from "react";
import { inquiryAction, type InquiryState } from "./actions";

type Dict = Record<string, string> & { errors: Record<string, string> };

export function InquiryForm({ lang, d, packages, defaults, minDay }: {
  lang: string;
  d: Dict;
  packages: { id: string; label: string }[];
  defaults: { day: string; packageId: string };
  minDay: string;
}) {
  const [state, action, pending] = useActionState<InquiryState, FormData>(inquiryAction.bind(null, lang), null);
  const msg = state?.error ? (d.errors[state.error] ?? d.errors.generic) : null;
  return (
    <form action={action} className="grid gap-5" id="form" noValidate={false}>
      <fieldset className="grid gap-4 md:grid-cols-2">
        <legend className="display mb-2 text-2xl">{d.you}</legend>
        <div><label className="label" htmlFor="name">{d.name}</label><input id="name" name="name" autoComplete="name" className="field" required minLength={2} maxLength={80} /></div>
        <div><label className="label" htmlFor="email">{d.email}</label><input id="email" name="email" type="email" autoComplete="email" className="field" required maxLength={120} /></div>
        <div><label className="label" htmlFor="phone">{d.phone}</label><input id="phone" name="phone" type="tel" autoComplete="tel" className="field" maxLength={20} pattern="\+?[0-9 ()./\-]{6,20}" /></div>
        <div><label className="label" htmlFor="eventDate">{d.day}</label><input id="eventDate" name="eventDate" type="date" className="field" required min={minDay} defaultValue={defaults.day} key={defaults.day} data-testid="event-date" /></div>
        <div><label className="label" htmlFor="venue">{d.venue}</label><input id="venue" name="venue" className="field" required minLength={2} maxLength={120} /></div>
        <div><label className="label" htmlFor="guests">{d.guests}</label><input id="guests" name="guests" type="number" min={1} max={1000} step={1} defaultValue={80} className="field" required /></div>
        <div className="md:col-span-2"><label className="label" htmlFor="package">{d.package}</label>
          <select id="package" name="package" className="field" defaultValue={defaults.packageId} key={defaults.packageId}><option value="">{d.noPackage}</option>{packages.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}</select></div>
        <div className="md:col-span-2"><label className="label" htmlFor="message">{d.message}</label><textarea id="message" name="message" className="field" required minLength={10} maxLength={1000} aria-describedby="msg-hint" /><p id="msg-hint" className="mt-1 text-xs text-muted">{d.messageHint}</p></div>
      </fieldset>
      <div className="hp" aria-hidden><label htmlFor="website">{d.hp}</label><input id="website" name="website" tabIndex={-1} autoComplete="off" /></div>
      {msg && <p className="err" role="alert" data-testid="inquiry-error">{msg}</p>}
      <p className="text-sm text-muted">{d.privacy} {d.demoNote}</p>
      <button className="btn w-fit" disabled={pending} data-testid="inquiry-submit">{pending ? d.submitting : d.submit}</button>
    </form>
  );
}
