import { Users, Clapperboard, Award } from "lucide-react";
import { CreditItem } from "@/modules/media/service";

interface TitleCastCrewProps {
  credits: CreditItem[];
}

export function TitleCastCrew({ credits }: TitleCastCrewProps) {
  if (!credits || credits.length === 0) return null;

  return (
    <section
      aria-label="Cast and Crew"
      className="w-full rounded-dialog border border-border bg-surface p-5 sm:p-7 flex flex-col gap-4 shadow-sm"
    >
      <div className="flex items-center gap-2">
        <Users className="w-4 h-4 text-accent" />
        <h2 className="font-display font-bold text-base sm:text-lg text-text">
          Cast & Key Creators
        </h2>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
        {credits.map((c, idx) => (
          <div
            key={idx}
            className="p-3 rounded-card border border-border bg-surface-2 flex items-center gap-3"
          >
            {/* Initials Avatar */}
            <div className="w-9 h-9 rounded-full bg-surface-3 border border-border flex items-center justify-center font-display font-bold text-xs text-accent flex-shrink-0">
              {c.name.charAt(0)}
            </div>

            <div className="flex flex-col min-w-0">
              <span className="text-xs font-semibold text-text truncate" title={c.name}>
                {c.name}
              </span>
              <span className="text-[11px] text-muted capitalize truncate">
                {c.character ? `as ${c.character}` : c.role}
              </span>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
