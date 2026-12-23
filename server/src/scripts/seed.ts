// Starter data for a new database: settings, demo accounts and a few approved events.
// There are no orders, tickets, payments, follows or promo usage; those only come from real use.
// Run with `npm run seed` (safe to repeat) or `npm run seed:fresh` (wipes the app tables first).
import "dotenv/config";
import bcrypt from "bcryptjs";
import { prisma } from "../shared/prisma";

const PASSWORD = process.env.SEED_PASSWORD || "Password123!";
const ADMIN_EMAIL = process.env.ADMIN_EMAIL || "admin@mela.test";
const DAY = 86400000;
// A date `days` from now at hh:mm (negative means in the past).
const at = (days: number, h = 19, m = 0) => { const d = new Date(Date.now() + days * DAY); d.setHours(h, m, 0, 0); return d; };
const img = (file: string) => `/ethiopia/${file}.jpg`;

type TierSeed = [name: string, description: string, price: number, capacity: number];
interface EventSeed {
  title: string; org: string; category: string; city: string; location: string; days: number; hour?: number; min?: number;
  description: string; tiers: TierSeed[]; status?: string; flagReason?: string; image: string; durationH?: number; gate?: string; doors?: string;
  highlights: { title: string; text: string; icon: string }[];
}

async function upsertUser(email: string, data: Record<string, any>) {
  const password = await bcrypt.hash(PASSWORD, 10);
  return prisma.user.upsert({
    where: { email },
    update: {},
    create: { email, password, emailVerified: true, status: "active", ...data } as any,
  });
}

async function main() {
  // Settings defaults
  for (const [key, value] of Object.entries({ platformFeePercent: "5", currency: "ETB", requireEventApproval: "true", enforce2fa: "true" })) {
    await prisma.setting.upsert({ where: { key }, update: {}, create: { key, value } });
  }

  // Accounts
  await upsertUser(ADMIN_EMAIL, { name: "MELA Admin", role: "admin", phone: "+251911000001", city: "Addis Ababa" });
  const orgDefs: Record<string, any> = {
    "Habesha Live Entertainment": { email: "organizer@mela.test", name: "Yared Mekonnen", phone: "+251911234402", kycStatus: "verified", orgTin: "0012345678", payoutMethod: "Telebirr Merchant", orgCity: "Addis Ababa", city: "Addis Ababa", orgBio: "Live music, comedy and sports nights across Addis Ababa, from Ethio-jazz evenings to stadium fan nights." },
    "Lake Tana Events": { email: "organizer2@mela.test", name: "Tigist Alemu", phone: "+251922345610", kycStatus: "verified", orgTin: "0098765432", payoutMethod: "CBE Birr Business", orgCity: "Bahir Dar", city: "Bahir Dar", orgBio: "Festivals, heritage evenings and business forums in Bahir Dar, Gondar, Mekelle and Dire Dawa." },
    "Hawassa Lakeside Collective": { email: "organizer3@mela.test", name: "Mulugeta Tadesse", phone: "+251933456711", kycStatus: "pending", orgTin: "0011223344", payoutMethod: "Telebirr Merchant", orgCity: "Hawassa", city: "Hawassa", orgBio: "Food, culture and community gatherings by the shores of Lake Hawassa." },
  };
  const orgs: Record<string, any> = {};
  for (const [orgName, d] of Object.entries(orgDefs)) {
    const { email, ...rest } = d;
    orgs[orgName] = await upsertUser(email, { role: "organizer", orgName, ...rest });
  }
  await upsertUser("attendee@mela.test", { name: "Selam Tadesse", role: "attendee", phone: "+251911234567", city: "Addis Ababa" });
  await upsertUser("attendee2@mela.test", { name: "Dawit Bekele", role: "attendee", phone: "+251922765432", city: "Addis Ababa" });

  // Starter catalogue
  const HL = "Habesha Live Entertainment", LT = "Lake Tana Events", HC = "Hawassa Lakeside Collective";
  const events: EventSeed[] = [
    { title: "Ethio-Jazz Night: Addis Under the Stars", org: HL, category: "Music & Concerts", city: "Addis Ababa", location: "Ghion Hotel Gardens, Kirkos, Addis Ababa", days: 12, hour: 19, durationH: 4, image: "jazz-musicians", doors: "6:00 PM", gate: "Gate A",
      description: "An open-air evening of Ethio-jazz in the gardens of the Ghion Hotel, with a live band that blends the classic Addis sound of the 1960s with modern jazz. Expect saxophone, vibraphone, krar and a dancing crowd.\n\nFood and drinks are on sale throughout the night. Doors open at 6:00 PM, music starts at 7:00 PM.",
      highlights: [{ title: "Live Band", text: "Full Ethio-jazz ensemble.", icon: "audio" }, { title: "Instant QR Pass", text: "Show your ticket at the gate.", icon: "qr" }, { title: "4-Hour Program", text: "Music from 7 PM to 11 PM.", icon: "clock" }],
      tiers: [["Early Bird", "Garden standing", 500, 100], ["General Admission", "Garden standing", 700, 250], ["VIP Table", "Reserved table for four", 3000, 20]] },
    { title: "Demera Heritage Concert", org: HL, category: "Music & Concerts", city: "Addis Ababa", location: "Millennium Hall, Bole, Addis Ababa", days: 45, hour: 18, durationH: 5, image: "meskel-demera", doors: "4:30 PM", gate: "Gate B",
      description: "A big-stage celebration of Ethiopian music and the Meskel spirit, bringing traditional masinko and krar players together with popular vocalists and a full band at Millennium Hall.\n\nFamily friendly, with seating and standing zones.",
      highlights: [{ title: "Traditional & Modern", text: "Masinko, krar and full band.", icon: "audio" }, { title: "Step-Free Access", text: "Accessible seating areas.", icon: "access" }, { title: "Instant QR Pass", text: "Contactless gate check-in.", icon: "qr" }],
      tiers: [["Early Bird", "Standing zone", 400, 800], ["General Admission", "Seated zone", 800, 1500], ["VIP", "Front seated area and lounge", 2500, 200]] },
    { title: "Timket Eve Cultural Night", org: HL, category: "Art & Culture", city: "Addis Ababa", location: "Meskel Square, Kirkos, Addis Ababa", days: 27, hour: 17, durationH: 4, image: "timket", doors: "4:00 PM", gate: "Main Entrance",
      description: "Celebrate the eve of Timket (Ethiopian Epiphany) with a cultural evening of hymns, traditional music, dance and storytelling at Meskel Square. Learn about the tabot procession and the traditions of Ethiopia's most colourful festival.\n\nWear white and bring a friend.",
      highlights: [{ title: "Hymns & Dance", text: "Traditional performances all evening.", icon: "audio" }, { title: "Family Friendly", text: "Open to all ages.", icon: "access" }],
      tiers: [["General Admission", "Open-air standing", 150, 1500], ["Reserved Seat", "Reserved seating section", 500, 300]] },
    { title: "Habesha Cultural Night: Eskista & Azmari", org: HL, category: "Art & Culture", city: "Addis Ababa", location: "Ethiopian National Theatre, Arada, Addis Ababa", days: 19, hour: 19, durationH: 3, image: "cultural-dress", doors: "6:15 PM", gate: "Gate A",
      description: "A showcase of Ethiopia's regional dances, from the shoulder movements of eskista to the rhythms of the south, with azmari singers improvising between acts. Hosted at the historic Ethiopian National Theatre.",
      highlights: [{ title: "Regional Dances", text: "Amhara, Oromo, Gurage, Tigray and more.", icon: "audio" }, { title: "Instant QR Pass", text: "Fast gate check-in.", icon: "qr" }],
      tiers: [["General Admission", "Theatre seating", 400, 400], ["Front Row", "First three rows", 900, 60]] },
    { title: "Addis Stand-up Comedy Night", org: HL, category: "Entertainment", city: "Addis Ababa", location: "Ethiopian National Theatre, Arada, Addis Ababa", days: 8, hour: 20, durationH: 3, image: "national-theatre", doors: "7:15 PM", gate: "Gate A",
      description: "Six comedians, one stage. A night of stand-up in Amharic and English about traffic on Bole Road, wedding season and life in Addis Ababa. Suitable for ages 16 and above.",
      highlights: [{ title: "Six Comics", text: "Mixed-language sets.", icon: "audio" }, { title: "3-Hour Show", text: "Doors 7:15 PM, show 8:00 PM.", icon: "clock" }],
      tiers: [["General Admission", "Theatre seating", 300, 350], ["VIP", "Front rows with refreshments", 800, 50]] },
    { title: "Addis Startup Pitch Night", org: HL, category: "Business & Networking", city: "Addis Ababa", location: "Skylight Hotel Conference Hall, Bole, Addis Ababa", days: 21, hour: 17, min: 30, durationH: 4, image: "addis-skyline", doors: "5:00 PM", gate: "Main Lobby",
      description: "Ten early-stage Ethiopian startups pitch to a panel of investors and operators, followed by open networking. Founders, investors, students and curious minds are welcome.",
      highlights: [{ title: "10 Live Pitches", text: "Five minutes each plus Q&A.", icon: "clock" }, { title: "Networking Hour", text: "Meet founders and investors.", icon: "access" }],
      tiers: [["Student", "Valid student ID required", 200, 80], ["General Admission", "Pitches and networking", 500, 200], ["Investor Pass", "Reserved seat and dinner", 2500, 30]] },
    { title: "Addis Tech Summit", org: HL, category: "Technology & Innovation", city: "Addis Ababa", location: "Sheraton Addis, Taitu Street, Addis Ababa", days: 52, hour: 9, durationH: 9, image: "tech-conference", doors: "8:00 AM", gate: "Main Lobby",
      description: "A full day on software, fintech, AI and digital public services in Ethiopia. Keynotes, product demos and workshops with engineers, designers and founders from across the country.\n\nLunch and coffee breaks are included in all paid tickets.",
      highlights: [{ title: "Keynotes & Demos", text: "Local and international speakers.", icon: "audio" }, { title: "Lunch Included", text: "Lunch and two coffee breaks.", icon: "access" }, { title: "Instant QR Pass", text: "Badge pickup in seconds.", icon: "qr" }],
      tiers: [["Early Bird", "Full-day access", 1500, 150], ["General Admission", "Full-day access", 2500, 400], ["VIP", "Priority seating and speaker dinner", 5000, 40]] },
    { title: "Addis Fashion & Art Exhibition", org: HL, category: "Art & Culture", city: "Addis Ababa", location: "National Museum of Ethiopia, Arada, Addis Ababa", days: 33, hour: 10, durationH: 8, image: "national-museum", doors: "10:00 AM", gate: "Main Entrance",
      description: "Contemporary Ethiopian painters and fashion designers share one gallery. Walk through paintings, handwoven cotton garments and modern habesha kemis collections, with a designer talk every afternoon.",
      highlights: [{ title: "Designer Talks", text: "Every afternoon at 3 PM.", icon: "audio" }, { title: "Step-Free Access", text: "Accessible galleries.", icon: "access" }],
      tiers: [["General Admission", "Gallery entry", 200, 500], ["Collector", "Entry and signed print", 1200, 40]] },
    { title: "Buna Ceremony Experience & Tasting", org: HL, category: "Food & Lifestyle", city: "Addis Ababa", location: "Entoto Park, Addis Ababa", days: 15, hour: 15, durationH: 3, image: "coffee-ceremony", doors: "2:45 PM", gate: "Park Gate",
      description: "Take part in a traditional Ethiopian coffee ceremony: roasting green beans over charcoal, grinding, brewing in the jebena and three rounds of buna with popcorn and kolo. Includes a tasting of single-origin coffees from Sidama, Yirgacheffe and Harar.",
      highlights: [{ title: "Three Rounds", text: "Abol, tona and baraka.", icon: "access" }, { title: "Origin Tasting", text: "Sidama, Yirgacheffe, Harar.", icon: "audio" }],
      tiers: [["Single Seat", "One seat and tasting", 350, 60], ["Pair", "Two seats and tasting", 600, 20]] },
    { title: "Entoto Sunrise Run 10K", org: HL, category: "Sports & Fitness", city: "Addis Ababa", location: "Entoto Park, Addis Ababa", days: 18, hour: 6, durationH: 3, image: "ethiopian-run", doors: "5:15 AM", gate: "Start Line",
      description: "Run through the eucalyptus forest of Entoto at over 3,000 metres above sea level. 10K and a 5K fun run with pacers, water points and a finisher medal. Coffee and bread at the finish line.",
      highlights: [{ title: "Timing Chip", text: "Official finishing times.", icon: "clock" }, { title: "Finisher Medal", text: "For every finisher.", icon: "access" }],
      tiers: [["5K Fun Run", "Bib and medal", 250, 400], ["10K Runner", "Bib, chip and medal", 400, 600], ["10K + T-shirt", "Includes technical tee", 700, 200]] },
    { title: "Derby Fan Night", org: HL, category: "Sports & Fitness", city: "Addis Ababa", location: "Addis Ababa Stadium, Kirkos, Addis Ababa", days: 25, hour: 16, durationH: 3, image: "stadium-football", doors: "2:30 PM", gate: "Gate C",
      description: "Support your team at a big domestic league fixture at Addis Ababa Stadium. Family sections and supporter terraces available.",
      highlights: [{ title: "Family Section", text: "Seated family-friendly area.", icon: "access" }, { title: "Instant QR Pass", text: "Fast entry at the turnstiles.", icon: "qr" }],
      tiers: [["Terrace", "Standing terrace", 150, 6000], ["Covered Stand", "Covered seating", 400, 2500], ["VIP", "Premium covered seating", 1200, 200]] },
    { title: "Youth Coding & Robotics Workshop", org: HL, category: "Education & Workshops", city: "Addis Ababa", location: "Science Museum, Addis Ababa", days: 14, hour: 9, durationH: 6, image: "science-museum", doors: "8:30 AM", gate: "Main Entrance",
      description: "A hands-on day for students aged 13 to 19: build and program a simple robot, learn Python basics and meet Ethiopian engineers. Kits and lunch provided.",
      highlights: [{ title: "Kits Provided", text: "Everything you need is included.", icon: "access" }, { title: "6-Hour Program", text: "9 AM to 3 PM with lunch.", icon: "clock" }],
      tiers: [["Student", "Workshop seat, kit and lunch", 300, 60], ["Teacher", "For accompanying teachers", 0, 10]] },
    { title: "Bole Rooftop Afterhours", org: HL, category: "Entertainment", city: "Addis Ababa", location: "Venue to be confirmed, Bole, Addis Ababa", days: 20, hour: 22, status: "flagged", flagReason: "Venue and capacity could not be verified", image: "concert-crowd", gate: "Gate A",
      description: "A late-night rooftop party with DJs playing Afro-house and Ethio-groove. Flagged until the venue and capacity are confirmed.",
      highlights: [{ title: "DJ Lineup", text: "Three DJs through the night.", icon: "audio" }],
      tiers: [["Entry", "Standing", 600, 250]] },
    { title: "Lake Tana Lakeside Music Festival", org: LT, category: "Music & Concerts", city: "Bahir Dar", location: "Lake Tana Lakeside, Bahir Dar", days: 38, hour: 16, durationH: 7, image: "lake-tana", doors: "3:00 PM", gate: "Lakeside Gate",
      description: "A sunset music festival on the shores of Lake Tana with Amhara and Ethio-pop artists, a lakeside market and boat rides to nearby monasteries the next morning.\n\nBring a hat and sunscreen; the stage faces the sunset.",
      highlights: [{ title: "Sunset Stage", text: "Live music on the lakeshore.", icon: "audio" }, { title: "Boat Rides", text: "Optional morning trips.", icon: "access" }],
      tiers: [["Early Bird", "Festival entry", 300, 400], ["General Admission", "Festival entry", 500, 1200], ["VIP", "Lakeside lounge and boat ride", 1800, 100]] },
    { title: "Gondar Heritage Evening at Fasil Ghebbi", org: LT, category: "Art & Culture", city: "Gondar", location: "Fasil Ghebbi (Royal Enclosure), Gondar", days: 41, hour: 17, durationH: 3, image: "gondar-fasil", doors: "4:30 PM", gate: "Main Gate",
      description: "A guided evening inside the UNESCO-listed Fasil Ghebbi castles with storytelling about Emperor Fasilides, traditional music in the courtyard and a candle-lit walk.",
      highlights: [{ title: "Guided Walk", text: "Led by a local historian.", icon: "access" }, { title: "Live Music", text: "Krar and masinko in the courtyard.", icon: "audio" }],
      tiers: [["Ethiopian Resident", "Entry and guided walk", 250, 150], ["General Admission", "Entry and guided walk", 450, 150]] },
    { title: "Mekelle Entrepreneurs Networking Forum", org: LT, category: "Business & Networking", city: "Mekelle", location: "Axum Hotel, Mekelle", days: 30, hour: 8, min: 30, durationH: 6, image: "market-crafts", doors: "8:00 AM", gate: "Main Lobby",
      description: "A morning forum for small business owners in Tigray and northern Ethiopia: panels on access to finance, export markets and digital payments, followed by a networking lunch.",
      highlights: [{ title: "Panels", text: "Finance, export and payments.", icon: "audio" }, { title: "Networking Lunch", text: "Included in every ticket.", icon: "access" }],
      tiers: [["Standard", "Forum and lunch", 600, 150], ["Partner", "Forum, lunch and exhibition table", 2500, 15]] },
    { title: "Dire Dawa Music & Food Night", org: LT, category: "Entertainment", city: "Dire Dawa", location: "Dire Dawa Railway Station Square, Dire Dawa", days: 35, hour: 18, durationH: 5, image: "concert-crowd", doors: "5:30 PM", gate: "Square Entrance",
      description: "An open-air evening of live music, street food and craft stalls in the heart of Dire Dawa, celebrating the Harari, Somali, Oromo and Amhara cultures of the city.",
      highlights: [{ title: "Live Bands", text: "Local and visiting artists.", icon: "audio" }, { title: "Street Food", text: "Dozens of food stalls.", icon: "access" }],
      tiers: [["General Admission", "Square entry", 200, 1500], ["VIP", "Seating near the stage", 700, 100]] },
    { title: "Adama Career & Skills Workshop", org: LT, category: "Education & Workshops", city: "Adama", location: "Adama Science and Technology University, Adama", days: 22, hour: 9, durationH: 6, image: "science-museum", doors: "8:30 AM", gate: "Main Gate",
      description: "A practical workshop for graduating students on CV writing, interviews, freelancing and starting a small business, led by working professionals.",
      highlights: [{ title: "CV Clinic", text: "One-to-one feedback.", icon: "access" }, { title: "Certificate", text: "Certificate of attendance.", icon: "shield" }],
      tiers: [["Student", "Workshop and certificate", 100, 200], ["Graduate", "Workshop and certificate", 200, 100]] },
    { title: "Hawassa Food Festival", org: HC, category: "Food & Lifestyle", city: "Hawassa", location: "Lake Amora Gedel Park, Hawassa", days: 29, hour: 11, durationH: 8, image: "hawassa-lake", doors: "10:30 AM", gate: "Park Entrance",
      description: "A lakeside day of Ethiopian food: fresh Lake Hawassa fish, kocho and kitfo from Gurage and Sidama kitchens, honey wine and fresh coffee, plus live music in the afternoon.",
      highlights: [{ title: "Regional Kitchens", text: "Sidama, Gurage, Wolaita and more.", icon: "access" }, { title: "Live Music", text: "Afternoon performances.", icon: "audio" }],
      tiers: [["Entry", "Festival entry", 100, 1500], ["Tasting Pass", "Entry plus 8 tasting tokens", 450, 400]] },
    { title: "Fichee-Chambalaalla Celebration Night", org: HC, category: "Art & Culture", city: "Hawassa", location: "Gudumale Park, Hawassa", days: 60, hour: 17, durationH: 4, image: "krar-music", doors: "4:00 PM", gate: "Main Gate", status: "pending",
      description: "An evening celebrating Fichee-Chambalaalla, the Sidama New Year, with traditional songs, dance and the sharing of buurisame. Submitted for approval.",
      highlights: [{ title: "Traditional Songs", text: "Performed by local groups.", icon: "audio" }, { title: "Community Meal", text: "Shared buurisame.", icon: "access" }],
      tiers: [["General Admission", "Open-air entry", 100, 1000], ["Reserved Seat", "Seating near the stage", 300, 150]] },
  ];

  for (const e of events) {
    const exists = await prisma.event.findFirst({ where: { title: e.title } });
    if (exists) continue;
    const start = at(e.days, e.hour ?? 19, e.min ?? 0);
    await prisma.event.create({
      data: {
        title: e.title, description: e.description, date: start, endDate: e.durationH ? new Date(+start + e.durationH * 3600000) : null,
        location: e.location, city: e.city, category: e.category, imageUrl: img(e.image), status: e.status ?? "approved",
        flagReason: e.flagReason ?? null, gate: e.gate ?? "Gate A", doorsOpen: e.doors ?? null, highlights: e.highlights,
        price: Math.min(...e.tiers.map((t) => t[2])), capacity: e.tiers.reduce((s, t) => s + t[3], 0), organizerId: orgs[e.org].id,
        tiers: { create: e.tiers.map(([name, description, price, capacity]) => ({ name, description, price, capacity })) },
      },
    });
    console.log(`+ event: ${e.title}`);
  }

  console.log("\nSeed complete. Accounts (password from SEED_PASSWORD, default \"Password123!\"):");
  console.log(`  admin     ${ADMIN_EMAIL}`);
  for (const d of Object.values(orgDefs)) console.log(`  organizer ${d.email}`);
  console.log("  attendee  attendee@mela.test, attendee2@mela.test");
  console.log(`  password  ${PASSWORD}`);
}

main().catch((e) => { console.error(e); process.exit(1) }).finally(() => prisma.$disconnect());
