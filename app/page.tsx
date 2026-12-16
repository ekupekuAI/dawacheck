import DawaCheck from "@/components/DawaCheck";
import { dataFacts, getMaker } from "@/lib/records";

// The makers offered as one-click examples. The first four have the longest
// records; SAI Parenterals is in Hyderabad.
const DEMO_KEYS = ["sai parenterals", "unicure", "martin and brown bioscience", "zee lab", "jackson lab"];

export default function Home() {
  const demo = DEMO_KEYS.map((key) => getMaker(key))
    .filter((maker): maker is NonNullable<typeof maker> => Boolean(maker))
    .map((maker) => ({ key: maker.key, name: maker.name }));
  return <DawaCheck facts={dataFacts()} demo={demo} />;
}
