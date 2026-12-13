import type { IncidentCategory } from "@/types/crisis";
import { getGuide } from "@/lib/guides";

interface OfflineGuideProps {
  category: IncidentCategory;
}

export function OfflineGuide({ category }: OfflineGuideProps) {
  const guide = getGuide(category);
  return (
    <section className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-4">
      <h2 className="flex items-center gap-2 text-sm font-semibold text-emerald-900">
        <span aria-hidden className="h-2 w-2 rounded-full bg-emerald-600" /> Offline quick guide
      </h2>
      <p className="mt-1 text-sm font-medium text-emerald-900">{guide.title}</p>
      <ol className="mt-2 list-decimal space-y-1.5 pl-5 text-sm text-emerald-950">
        {guide.steps.map((s, i) => (
          <li key={i}>{s}</li>
        ))}
      </ol>
      <p className="mt-2 text-xs text-emerald-900/80">
        {guide.note} Works offline. For real help, call 112.
      </p>
    </section>
  );
}
