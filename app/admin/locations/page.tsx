import { requireAdmin } from "@/lib/access";
import { prisma } from "@/lib/prisma";
import AdminLocationForm from "./AdminLocationForm";

export default async function AdminLocationsPage() {
  await requireAdmin();
  const locations = await prisma.meetingLocation.findMany({
    orderBy: [{ approved: "desc" }, { city: "asc" }, { name: "asc" }],
  });

  return (
    <main className="flex flex-col gap-6">
      <div>
        <h1 className="text-4xl font-black text-blue-900">Meeting locations</h1>
        <p className="text-lg font-semibold text-zinc-600">
          Approve public venues (libraries, cafes, community centers). Prefer public places.
        </p>
      </div>
      <AdminLocationForm />
      <ul className="flex flex-col gap-3">
        {locations.map((loc) => (
          <li
            key={loc.id}
            className="p-4 rounded-2xl border-2 border-zinc-300 bg-white flex flex-col sm:flex-row sm:justify-between gap-2"
          >
            <div>
              <p className="text-lg font-black text-zinc-950">{loc.name}</p>
              <p className="font-semibold text-zinc-700">
                {loc.address}, {loc.city}
              </p>
              <p className="text-sm font-bold text-zinc-500">
                {loc.approved ? "Approved" : "Pending approval"} · {loc.active ? "Active" : "Inactive"}
              </p>
            </div>
            <AdminLocationForm
              existing={{
                id: loc.id,
                name: loc.name,
                address: loc.address,
                city: loc.city,
                active: loc.active,
                approved: loc.approved,
              }}
            />
          </li>
        ))}
      </ul>
    </main>
  );
}
