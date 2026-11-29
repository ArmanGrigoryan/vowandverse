"use server";

import { redirect } from "next/navigation";
import { StudioError, createInquiry } from "@/lib/studio";

export type InquiryState = { error?: string } | null;

export async function inquiryAction(lang: string, _prev: InquiryState, fd: FormData): Promise<InquiryState> {
  const s = (k: string) => String(fd.get(k) ?? "").trim();
  const l = lang === "nl" || lang === "fr" ? lang : "en";
  let no: number;
  try {
    const q = await createInquiry({
      name: s("name"), email: s("email"), phone: s("phone"), eventDate: s("eventDate"), venue: s("venue"), guests: s("guests"),
      packageId: s("package") || undefined, message: s("message"), locale: l, website: s("website"),
    });
    no = q.inquiryNo;
  } catch (e) {
    if (e instanceof StudioError) return { error: e.code };
    throw e;
  }
  redirect(`/${l}/contact/thanks?no=${no}&d=${encodeURIComponent(s("eventDate"))}`);
}
