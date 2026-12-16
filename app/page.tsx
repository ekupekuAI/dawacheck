import { dataFacts } from "@/lib/records";

// Temporary home page. The real screens (search, maker timeline, my makers,
// with and without memory) replace this next.
export default function Home() {
  const facts = dataFacts();
  return (
    <main className="mx-auto max-w-2xl px-6 py-16">
      <h1 className="text-3xl font-semibold">DawaCheck</h1>
      <p className="mt-2 text-lg text-neutral-600">Before you buy medicine, see the maker&apos;s record.</p>
      <p className="mt-8 text-sm text-neutral-600">
        Saved official records: <strong>{facts.records.toLocaleString("en-IN")}</strong> failed batches from{" "}
        <strong>{facts.makers.toLocaleString("en-IN")}</strong> makers, up to {facts.lastMonth}.
      </p>
      <p className="mt-2 text-sm text-neutral-600">
        Try <code className="rounded bg-neutral-200 px-1">/api/makers?q=unicure</code> while the screens are being built.
      </p>
    </main>
  );
}
