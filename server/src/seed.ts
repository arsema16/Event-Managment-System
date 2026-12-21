import { PrismaClient } from "@prisma/client";
const prisma = new PrismaClient();

async function main() {
  const events = [
    {
      title: "Addis Music Festival 2026",
      description: "The biggest music festival in East Africa featuring top artists from Ethiopia and across the continent. Live performances, food stalls, and an unforgettable night under the stars.",
      date: new Date("2026-12-28T18:00:00"),
      location: "Meskel Square, Addis Ababa",
      price: 500,
    },
    {
      title: "Ethiopia Tech Summit",
      description: "Annual conference bringing together startups, investors, and tech leaders to discuss the future of technology in Africa. Keynotes, workshops, and networking sessions.",
      date: new Date("2027-01-15T09:00:00"),
      location: "Sheraton Hotel, Addis Ababa",
      price: 1200,
    },
    {
      title: "Great Ethiopian Run 2027",
      description: "Join thousands of runners in the world's biggest road race through the streets of Addis Ababa. 10km fun run open to all fitness levels. T-shirt and medal included.",
      date: new Date("2027-01-20T07:00:00"),
      location: "Meskel Square, Addis Ababa",
      price: 300,
    },
    {
      title: "Wedding Expo Addis 2027",
      description: "Ethiopia's premier wedding exhibition showcasing the finest vendors, designers, photographers, and planners. Perfect for couples planning their dream wedding.",
      date: new Date("2027-02-14T10:00:00"),
      location: "Millennium Hall, Addis Ababa",
      price: 150,
    },
    {
      title: "East Africa Business Summit",
      description: "Three-day summit focused on cross-border trade, investment opportunities, and economic growth across East Africa. Attended by ministers, CEOs, and entrepreneurs.",
      date: new Date("2027-02-25T08:30:00"),
      location: "UNECA Conference Hall, Addis Ababa",
      price: 2500,
    },
    {
      title: "Addis Art Exhibition 2027",
      description: "Showcase of contemporary Ethiopian and Pan-African art. Over 50 artists displaying paintings, sculptures, photography, and digital art. Free guided tours available.",
      date: new Date("2027-03-05T10:00:00"),
      location: "National Museum, Addis Ababa",
      price: 100,
    },
    {
      title: "Gospel Night Live",
      description: "An evening of praise and worship with renowned gospel artists. Family-friendly event with amazing performances that will uplift your spirit.",
      date: new Date("2027-01-10T17:00:00"),
      location: "Addis Ababa Stadium",
      price: 200,
    },
    {
      title: "Startup Pitch Night",
      description: "Early-stage startups pitch to a panel of investors and industry experts. Cash prizes, mentorship, and investment opportunities for top finalists.",
      date: new Date("2027-01-25T14:00:00"),
      location: "iCog Labs, Addis Ababa",
      price: 0,
    },
  ];

  let created = 0;
  for (const event of events) {
    const existing = await prisma.event.findFirst({ where: { title: event.title } });
    if (!existing) {
      await prisma.event.create({ data: event });
      created++;
      console.log(`✓ Created: ${event.title}`);
    } else {
      console.log(`– Skipped (exists): ${event.title}`);
    }
  }
  console.log(`\nDone. ${created} events created.`);
}

main().catch(console.error).finally(() => prisma.$disconnect());
