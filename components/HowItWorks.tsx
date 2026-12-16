import { Database, BrainCircuit, ShieldCheck, BellRing } from "lucide-react";

const STEPS = [
  { icon: Database, title: "Fetch", text: "Reads the government's list of medicine batches that failed quality tests." },
  { icon: BrainCircuit, title: "Remember", text: "Saves each maker's history into long-term memory, with what you tell it." },
  { icon: ShieldCheck, title: "Check", text: "Shows only records it can match to the official list." },
  { icon: BellRing, title: "Warn", text: "Flags the makers you buy from when a new failure is published." },
];

export default function HowItWorks() {
  return (
    <section className="card p-6">
      <h2 className="text-lg font-bold">How it works</h2>
      <ol className="mt-4 space-y-4">
        {STEPS.map((step, index) => (
          <li key={step.title} className="flex gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-teal-50 text-teal-700">
              <step.icon aria-hidden className="h-5 w-5" />
            </span>
            <span>
              <span className="font-bold">
                {index + 1}. {step.title}
              </span>
              <span className="block text-sm text-muted">{step.text}</span>
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}
