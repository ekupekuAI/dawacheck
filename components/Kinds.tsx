// Plain-word failure labels shown as small chips.

export default function Kinds({ kinds }: { kinds: string[] }) {
  return (
    <span className="flex flex-wrap gap-1.5">
      {kinds.map((kind) => (
        <span key={kind} className="chip border-warn-200 bg-warn-50 text-warn-800">
          {kind}
        </span>
      ))}
    </span>
  );
}
