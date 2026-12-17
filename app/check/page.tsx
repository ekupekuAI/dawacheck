import type { Metadata } from "next";
import CheckMedicine from "@/components/CheckMedicine";
import { dataFacts } from "@/lib/records";

export const metadata: Metadata = {
  title: "Check a medicine: DawaCheck",
  description: "Type the batch number on a medicine strip, or upload a stock list, and see whether it is on India's official list of failed batches.",
};

export default function CheckPage() {
  const facts = dataFacts();
  return <CheckMedicine records={facts.records} lastMonth={facts.lastMonth} source={facts.source} />;
}
