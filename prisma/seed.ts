import "dotenv/config";
import bcrypt from "bcryptjs";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";

const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DIRECT_URL ?? process.env.DATABASE_URL }) });
const DAY = 86_400_000;
type T3 = [string, string, string];

const moments: T3[] = [
  ["Getting ready", "Zich klaarmaken", "Les préparatifs"], ["First look", "Eerste blik", "Premier regard"], ["The ceremony", "De ceremonie", "La cérémonie"], ["The rings", "De ringen", "Les alliances"],
  ["Confetti", "Confetti", "Confettis"], ["Family portrait", "Familiefoto", "Photo de famille"], ["First dance", "Openingsdans", "Première danse"], ["Golden hour", "Gouden uur", "Heure dorée"],
  ["The toast", "De toast", "Le toast"], ["Last dance", "Laatste dans", "Dernière danse"],
];
const shapes = ["portrait", "landscape", "square", "landscape", "portrait", "square", "landscape", "portrait"];

type A = { title: T3; story: T3; location: string; year: number; category: "WEDDING" | "ELOPEMENT" | "ENGAGEMENT"; palette: string; featured?: boolean; photos: number };
const albums: A[] = [
  { title: ["Élise & Tom", "Élise & Tom", "Élise & Tom"], story: ["A castle garden, a long table and speeches that made everyone cry.", "Een kasteeltuin, een lange tafel en speeches waar iedereen van moest huilen.", "Un jardin de château, une longue table et des discours qui ont fait pleurer tout le monde."], location: "Deinze", year: 2025, category: "WEDDING", palette: "blush", featured: true, photos: 8 },
  { title: ["Noor & Jelle", "Noor & Jelle", "Noor & Jelle"], story: ["A city wedding: tram ride, rooftop vows and dancing until the last metro.", "Een stadsbruiloft: tramrit, geloftes op het dak en dansen tot de laatste metro.", "Un mariage en ville : trajet en tram, vœux sur le toit et danse jusqu'au dernier métro."], location: "Antwerp", year: 2025, category: "WEDDING", palette: "dusk", featured: true, photos: 7 },
  { title: ["Camille & Hugo", "Camille & Hugo", "Camille & Hugo"], story: ["Vineyard light, bare feet and a grandmother who stole the dance floor.", "Wijngaardlicht, blote voeten en een oma die de dansvloer inpalmde.", "Lumière de vignoble, pieds nus et une grand-mère qui a volé la piste de danse."], location: "Namur", year: 2024, category: "WEDDING", palette: "sage", featured: true, photos: 8 },
  { title: ["Lotte & Sam", "Lotte & Sam", "Lotte & Sam"], story: ["Two people, two witnesses and the whole North Sea as a backdrop.", "Twee mensen, twee getuigen en de hele Noordzee als decor.", "Deux personnes, deux témoins et toute la mer du Nord en toile de fond."], location: "De Panne", year: 2025, category: "ELOPEMENT", palette: "ocean", photos: 6 },
  { title: ["Inès & Malik", "Inès & Malik", "Inès & Malik"], story: ["An engagement walk through the old town, ending with ice cream.", "Een verlovingswandeling door de oude stad, eindigend met ijs.", "Une balade de fiançailles dans la vieille ville, terminée par une glace."], location: "Brussels", year: 2025, category: "ENGAGEMENT", palette: "gold", photos: 6 },
  { title: ["Fien & Arne", "Fien & Arne", "Fien & Arne"], story: ["Canals, a borrowed bicycle and an unplanned thunderstorm that made the day.", "Grachten, een geleende fiets en een onverwacht onweer dat de dag maakte.", "Des canaux, un vélo emprunté et un orage imprévu qui a fait la journée."], location: "Bruges", year: 2024, category: "WEDDING", palette: "sage", photos: 7 },
  { title: ["Maëlle & Jonas", "Maëlle & Jonas", "Maëlle & Jonas"], story: ["A cliff-top promise above the Meuse, followed by pizza on the rocks.", "Een belofte op de rotsen boven de Maas, gevolgd door pizza tussen de stenen.", "Une promesse au sommet d'une falaise au-dessus de la Meuse, suivie d'une pizza sur les rochers."], location: "Dinant", year: 2024, category: "ELOPEMENT", palette: "dusk", photos: 6 },
];

async function main() {
  await db.activityLog.deleteMany();
  await db.inquiryNote.deleteMany();
  await db.inquiry.deleteMany();
  await db.blockedDate.deleteMany();
  await db.testimonial.deleteMany();
  await db.faq.deleteMany();
  await db.package.deleteMany();
  await db.album.deleteMany();
  await db.user.deleteMany();

  const hash = await bcrypt.hash("demo1234", 10);
  await db.user.create({ data: { email: "owner@vowandverse.demo", name: "Demo Owner", passwordHash: hash, role: "OWNER" } });
  await db.user.create({ data: { email: "staff@vowandverse.demo", name: "Demo Assistant", passwordHash: hash, role: "STAFF" } });

  const albumRows: { id: string }[] = [];
  for (const [i, a] of albums.entries()) {
    const slug = a.title[0].normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    albumRows.push(
      await db.album.create({
        data: {
          slug, category: a.category, titleEn: a.title[0], titleNl: a.title[1], titleFr: a.title[2], storyEn: a.story[0], storyNl: a.story[1], storyFr: a.story[2], location: a.location, year: a.year,
          palette: a.palette, featured: a.featured ?? false, position: i,
          photos: { create: Array.from({ length: a.photos }, (_, p) => ({ captionEn: moments[(p + i) % moments.length][0], captionNl: moments[(p + i) % moments.length][1], captionFr: moments[(p + i) % moments.length][2], shape: shapes[(p + i) % shapes.length], tone: (p + i) % 4, position: p })) },
        },
      }),
    );
  }

  const packs = await Promise.all([
    db.package.create({ data: { nameEn: "Essential", nameNl: "Essentieel", nameFr: "Essentiel", blurbEn: "The ceremony and the party, told by one photographer.", blurbNl: "De ceremonie en het feest, verteld door één fotograaf.", blurbFr: "La cérémonie et la fête, racontées par un photographe.", priceCents: 129000, hours: 6, includesEn: ["One photographer", "Online gallery for a year", "300+ edited photos"], includesNl: ["Eén fotograaf", "Online galerij voor een jaar", "300+ bewerkte foto's"], includesFr: ["Un photographe", "Galerie en ligne pendant un an", "300+ photos retouchées"], position: 0 } }),
    db.package.create({ data: { nameEn: "Full day", nameNl: "Volledige dag", nameFr: "Journée complète", blurbEn: "From getting ready to the last dance, with a second photographer.", blurbNl: "Van het klaarmaken tot de laatste dans, met een tweede fotograaf.", blurbFr: "Des préparatifs à la dernière danse, avec un second photographe.", priceCents: 219000, hours: 10, includesEn: ["Two photographers", "Online gallery for two years", "600+ edited photos", "Engagement session"], includesNl: ["Twee fotografen", "Online galerij voor twee jaar", "600+ bewerkte foto's", "Verlovingsshoot"], includesFr: ["Deux photographes", "Galerie en ligne pendant deux ans", "600+ photos retouchées", "Séance de fiançailles"], featured: true, position: 1 } }),
    db.package.create({ data: { nameEn: "Elopement", nameNl: "Elopement", nameFr: "Escapade à deux", blurbEn: "Small, intimate and anywhere you like in Belgium.", blurbNl: "Klein, intiem en overal in België waar je wilt.", blurbFr: "Petit, intime et où vous voulez en Belgique.", priceCents: 89000, hours: 3, includesEn: ["One photographer", "Online gallery for a year", "120+ edited photos"], includesNl: ["Eén fotograaf", "Online galerij voor een jaar", "120+ bewerkte foto's"], includesFr: ["Un photographe", "Galerie en ligne pendant un an", "120+ photos retouchées"], position: 2 } }),
  ]);

  await db.testimonial.create({ data: { couple: "Élise & Tom", quoteEn: "We forgot the camera was there, and still got every moment we wanted.", quoteNl: "We vergaten dat de camera er was en toch kregen we elk moment dat we wilden.", quoteFr: "Nous avons oublié la présence de l'appareil, et pourtant chaque moment est là.", albumId: albumRows[0].id, position: 0 } });
  await db.testimonial.create({ data: { couple: "Camille & Hugo", quoteEn: "Calm, funny and invisible. Our families keep asking for the gallery link.", quoteNl: "Rustig, grappig en onzichtbaar. Onze families blijven om de galerijlink vragen.", quoteFr: "Calme, drôle et invisible. Nos familles redemandent le lien de la galerie.", albumId: albumRows[2].id, position: 1 } });
  await db.testimonial.create({ data: { couple: "Lotte & Sam", quoteEn: "The elopement felt like us. The photos feel like it too.", quoteNl: "De elopement voelde als ons. De foto's voelen ook zo.", quoteFr: "L'escapade nous ressemblait. Les photos aussi.", albumId: albumRows[3].id, position: 2 } });

  const faqs: [T3, T3][] = [
    [["Do you travel outside Belgium?", "Reis je ook buiten België?", "Voyagez-vous hors de Belgique ?"], ["Yes. Travel inside Belgium is included; abroad we quote travel and stay at cost.", "Ja. Reizen binnen België is inbegrepen; in het buitenland rekenen we reis en verblijf aan kostprijs.", "Oui. Les déplacements en Belgique sont inclus ; à l'étranger nous facturons voyage et séjour au prix coûtant."]],
    [["How many weeks until we get our photos?", "Hoeveel weken voor we onze foto's krijgen?", "Combien de semaines avant de recevoir nos photos ?"], ["A first selection arrives within a week, the full gallery within six weeks.", "Een eerste selectie komt binnen een week, de volledige galerij binnen zes weken.", "Une première sélection arrive en une semaine, la galerie complète en six semaines."]],
    [["Can we choose the shots we want?", "Mogen we zelf shots kiezen?", "Pouvons-nous choisir les prises de vue ?"], ["Send a shortlist of must-haves; the rest we document as it happens.", "Stuur een lijstje met must-haves; de rest leggen we vast zoals het gebeurt.", "Envoyez une liste de souhaits ; le reste, nous le documentons au fil de la journée."]],
    [["How does booking work?", "Hoe werkt boeken?", "Comment fonctionne la réservation ?"], ["Check your date, send an inquiry, we reply with a quote. Once booked, the date closes for everyone else.", "Check je datum, stuur een aanvraag, wij antwoorden met een offerte. Eenmaal geboekt sluit de datum voor iedereen.", "Vérifiez votre date, envoyez une demande, nous répondons par un devis. Une fois réservée, la date se ferme pour tous."]],
    [["Do you shoot more than one wedding a day?", "Fotografeer je meer dan één bruiloft per dag?", "Photographiez-vous plusieurs mariages par jour ?"], ["Never. One wedding per day means you get our full attention.", "Nooit. Eén bruiloft per dag betekent dat je onze volle aandacht krijgt.", "Jamais. Un mariage par jour, c'est toute notre attention pour vous."]],
  ];
  for (const [i, [q, a]] of faqs.entries()) await db.faq.create({ data: { qEn: q[0], qNl: q[1], qFr: q[2], aEn: a[0], aNl: a[1], aFr: a[2], position: i } });

  const today = new Date();
  const dayAt = (n: number) => new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate() + n));
  type I = { name: string; email: string; days: number; venue: string; guests: number; status: "NEW" | "CONTACTED" | "QUOTED" | "BOOKED" | "DECLINED"; pack?: number; msg: string };
  const inquiries: I[] = [
    { name: "Marie & Pieter", email: "marie.pieter@example.com", days: 95, venue: "Kasteel van Laarne", guests: 90, status: "NEW", pack: 1, msg: "We love your castle weddings and would like to talk about the full day." },
    { name: "Sofie & Lukas", email: "sofie.lukas@example.com", days: 150, venue: "Ghent city hall", guests: 60, status: "NEW", pack: 0, msg: "Small civil ceremony followed by dinner in a restaurant." },
    { name: "Aya & Tarik", email: "aya.tarik@example.com", days: 200, venue: "Leuven", guests: 120, status: "CONTACTED", pack: 1, msg: "Two cultures, two ceremonies in one weekend. Can you cover both?" },
    { name: "Julie & Maxime", email: "julie.maxime@example.com", days: 260, venue: "Spa", guests: 80, status: "QUOTED", pack: 1, msg: "Forest wedding. We sent the shortlist of must-have shots by email." },
    { name: "Eline & Bram", email: "eline.bram@example.com", days: 120, venue: "Mechelen", guests: 70, status: "BOOKED", pack: 1, msg: "We booked after our coffee. Looking forward to it!" },
    { name: "Clara & Nico", email: "clara.nico@example.com", days: 210, venue: "Knokke", guests: 100, status: "BOOKED", pack: 1, msg: "Beach party in the evening, ceremony at the town hall." },
    { name: "Anouk & Ruben", email: "anouk.ruben@example.com", days: 330, venue: "Hasselt", guests: 85, status: "BOOKED", pack: 0, msg: "Autumn wedding in a barn, soft light please." },
    { name: "Lena & Victor", email: "lena.victor@example.com", days: 75, venue: "Liège", guests: 50, status: "DECLINED", pack: 2, msg: "Elopement in the hills, but the date turned out to clash with another job." },
    { name: "Hanne & Dries", email: "hanne.dries@example.com", days: 400, venue: "Ostend", guests: 110, status: "NEW", msg: "Next year! We are only collecting ideas for now." },
  ];
  for (const [i, q] of inquiries.entries()) {
    const row = await db.inquiry.create({
      data: { name: q.name, email: q.email, eventDate: dayAt(q.days), venue: q.venue, guests: q.guests, status: q.status, packageId: q.pack === undefined ? null : packs[q.pack].id, message: q.msg, createdAt: new Date(today.getTime() - (inquiries.length - i) * DAY * 2) },
    });
    if (q.status === "CONTACTED" || q.status === "QUOTED") await db.inquiryNote.create({ data: { inquiryId: row.id, author: "owner@vowandverse.demo", text: q.status === "QUOTED" ? "Quote sent, waiting for their answer." : "Called on Tuesday, sending a quote this week." } });
  }
  await db.blockedDate.create({ data: { day: dayAt(180), reason: "Holiday" } });
  await db.blockedDate.create({ data: { day: dayAt(240), reason: "Photographing abroad" } });

  console.log(`Seeded: ${albums.length} albums, ${packs.length} packages, 3 testimonials, ${faqs.length} FAQ, ${inquiries.length} inquiries, 2 blocked days. Logins: owner@vowandverse.demo / staff@vowandverse.demo, password demo1234. Frames are generated samples (no real photos).`);
}

main().finally(() => db.$disconnect());
