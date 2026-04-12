import { useEffect, useState } from "react";
import API from "./services/api";

type Event = {
  id: string;
  title: string;
  description: string;
  date: string;
  location: string;
  price: number;
};

export default function App() {
  const [events, setEvents] = useState<Event[]>([]);

  useEffect(() => {
    API.get("/events")
      .then((res) => setEvents(res.data))
      .catch((err) => console.error(err));
  }, []);

  return (
    <div className="min-h-screen bg-[#0b0f19] text-white p-8">
      <h1 className="text-4xl font-bold mb-8 text-center">
        Upcoming Events
      </h1>

      <div className="grid md:grid-cols-3 gap-6">
        {events.map((event) => (
          <div
            key={event.id}
            className="bg-white/5 backdrop-blur-lg border border-white/10 p-6 rounded-2xl shadow-lg hover:scale-105 transition"
          >
            <h2 className="text-xl font-semibold mb-2">
              {event.title}
            </h2>

            <p className="text-gray-400 text-sm mb-3">
              {event.description}
            </p>

            <p className="text-sm text-purple-400">
              📍 {event.location}
            </p>

            <p className="text-sm text-pink-400">
              💰 {event.price} ETB
            </p>

            <p className="text-xs text-gray-500 mt-2">
              {new Date(event.date).toDateString()}
            </p>

            <button className="mt-4 w-full py-2 rounded-lg bg-gradient-to-r from-purple-600 to-pink-500 hover:opacity-90">
              Register
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}