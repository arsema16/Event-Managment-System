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
  const [form, setForm] = useState({
    title: "",
    description: "",
    date: "",
    location: "",
    price: "",
  });

  const fetchEvents = () => {
    API.get("/events").then((res) => setEvents(res.data));
  };

  useEffect(() => {
    fetchEvents();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    await API.post("/events", form);
    setForm({
      title: "",
      description: "",
      date: "",
      location: "",
      price: "",
    });

    fetchEvents();
  };

  return (
    <div className="min-h-screen bg-[#0b0f19] text-white p-8">
      <h1 className="text-4xl font-bold mb-6 text-center">
        Event Management
      </h1>

      {/* FORM */}
      <form
        onSubmit={handleSubmit}
        className="max-w-xl mx-auto bg-white/5 p-6 rounded-2xl mb-10"
      >
        <input
          placeholder="Title"
          className="w-full mb-3 p-2 bg-transparent border border-white/20 rounded"
          value={form.title}
          onChange={(e) => setForm({ ...form, title: e.target.value })}
        />

        <input
          placeholder="Description"
          className="w-full mb-3 p-2 bg-transparent border border-white/20 rounded"
          value={form.description}
          onChange={(e) => setForm({ ...form, description: e.target.value })}
        />

        <input
          type="datetime-local"
          className="w-full mb-3 p-2 bg-transparent border border-white/20 rounded"
          value={form.date}
          onChange={(e) => setForm({ ...form, date: e.target.value })}
        />

        <input
          placeholder="Location"
          className="w-full mb-3 p-2 bg-transparent border border-white/20 rounded"
          value={form.location}
          onChange={(e) => setForm({ ...form, location: e.target.value })}
        />

        <input
          placeholder="Price"
          type="number"
          className="w-full mb-3 p-2 bg-transparent border border-white/20 rounded"
          value={form.price}
          onChange={(e) => setForm({ ...form, price: e.target.value })}
        />

        <button className="w-full py-2 bg-gradient-to-r from-purple-600 to-pink-500 rounded-lg">
          Add Event
        </button>
      </form>

      {/* EVENTS */}
      <div className="grid md:grid-cols-3 gap-6">
        {events.map((event) => (
          <div
            key={event.id}
            className="bg-white/5 border border-white/10 p-6 rounded-2xl"
          >
            <h2 className="text-xl font-semibold">{event.title}</h2>
            <p className="text-gray-400 text-sm">{event.description}</p>
            <p className="text-purple-400">{event.location}</p>
            <p className="text-pink-400">{event.price} ETB</p>
          </div>
        ))}
      </div>
    </div>
  );
}