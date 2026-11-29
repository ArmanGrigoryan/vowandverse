import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale } from "../dictionaries";
import { alternates } from "@/lib/site";

const text = {
  en: { t: "Privacy notice (placeholder)", p: ["This is a demo website. Replace this text with your real privacy notice before going live.", "An inquiry stores the names, email, optional phone number, wedding date, venue, guest count and message you type, only to answer you. Internal notes and the status of your inquiry are visible to studio staff only. Demo data is wiped when the demo is reset.", "No cookies are used for tracking and no payment details are collected."] },
  nl: { t: "Privacyverklaring (plaatshouder)", p: ["Dit is een demowebsite. Vervang deze tekst door je echte privacyverklaring voordat je live gaat.", "Een aanvraag bewaart de namen, het e-mailadres, het optionele telefoonnummer, de huwelijksdatum, de locatie, het aantal gasten en het bericht dat je typt, enkel om je te antwoorden. Interne notities en de status van je aanvraag zijn enkel zichtbaar voor het studioteam. Demogegevens worden gewist wanneer de demo wordt gereset.", "Er worden geen cookies voor tracking gebruikt en er worden geen betaalgegevens verzameld."] },
  fr: { t: "Notice de confidentialité (espace réservé)", p: ["Ceci est un site de démonstration. Remplacez ce texte par votre véritable notice de confidentialité avant la mise en ligne.", "Une demande conserve les noms, l'e-mail, le numéro de téléphone facultatif, la date du mariage, le lieu, le nombre d'invités et le message que vous saisissez, uniquement pour vous répondre. Les notes internes et le statut de votre demande ne sont visibles que par l'équipe du studio. Les données de démo sont effacées lors de la réinitialisation.", "Aucun cookie de suivi n'est utilisé et aucune donnée de paiement n'est collectée."] },
};

export async function generateMetadata({ params }: PageProps<"/[lang]/privacy">): Promise<Metadata> {
  const { lang } = await params;
  if (!hasLocale(lang)) return {};
  return { title: text[lang].t, alternates: alternates(lang, "/privacy"), robots: { index: false, follow: true } };
}

export default async function Privacy({ params }: PageProps<"/[lang]/privacy">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const c = text[lang];
  return (
    <div className="mx-auto max-w-2xl px-4 py-14">
      <h1 className="display text-5xl">{c.t}</h1>
      {c.p.map((p) => <p key={p} className="mt-4">{p}</p>)}
    </div>
  );
}
