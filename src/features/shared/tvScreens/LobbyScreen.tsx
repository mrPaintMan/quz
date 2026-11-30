import { QRCodeSVG } from "qrcode.react";
import { PineBed } from "@/features/shared/julquiz/TvDecor";
import { TeamList, type TvTeam } from "./TeamList";

type LobbyScreenProps = { quizTitle: string; joinUrl: URL; teams: TvTeam[]; isChristmas?: boolean };

// Phones join by scanning the code, or by typing the address under it (D34).
export function LobbyScreen({ quizTitle, joinUrl, teams, isChristmas = false }: LobbyScreenProps) {
  return (
    // Two equal columns, each centred: the code to scan, and the quiz with its teams (D79). Laid out
    // with the same room around it as a TvFrame, but with the title in the right column.
    <div className="grid min-h-0 flex-1 grid-cols-2 gap-[4cqw] px-[5cqw] pt-[4.5cqw] pb-[3cqw]">
      <div className="flex items-center justify-center">
        {/* On a Julquiz the code's box lies on a bed of pine (D75). */}
        <section className="relative flex w-[32cqw] shrink-0 flex-col items-center gap-[1.6cqw] rounded-[1.6cqw] border-2 bg-card p-[2.4cqw]">
          {isChristmas && <PineBed />}
          <h2 className="text-[2.2cqw] font-semibold">Skanna för att gå med</h2>
          <div className="rounded-[1.2cqw] bg-foreground p-[1.4cqw]">
            <QRCodeSVG value={joinUrl.href} title={`QR-kod till ${joinUrl.host}`} bgColor="transparent" fgColor="var(--background)" className="size-[16cqw]" />
          </div>
          <p className="text-[1.6cqw] text-muted-foreground">eller gå till</p>
          <p className="text-[2.4cqw] font-semibold text-primary">{joinUrl.host}</p>
        </section>
      </div>
      <div className="flex min-w-0 flex-col items-center justify-center gap-[4cqw] text-center">
        <header className="flex flex-col items-center gap-[0.1cqw]">
          <p className="text-[1.6cqw] text-muted-foreground">Välkomna till</p>
          <h1 className="text-[4.4cqw] leading-tight font-bold tracking-tight text-balance">{quizTitle}</h1>
        </header>
        <section className="flex flex-col items-center gap-[1.6cqw]">
          <h2 className="text-[2.6cqw] font-semibold">Anmälda lag</h2>
          <TeamList teams={teams} emptyText="Väntar på första laget…" />
        </section>
      </div>
    </div>
  );
}
