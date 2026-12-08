"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { Icons } from "@/components/icons";
import { DATA } from "@/data/resume";
import type {
  ContributionDay,
  ContributionsResponse,
} from "@/app/api/github-contributions/route";

const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

const LEVEL_CLASSES: Record<0 | 1 | 2 | 3 | 4, string> = {
  0: "rounded-[2px] bg-muted",
  1: "rounded-[2px] bg-[#9be9a8] dark:bg-[#0e4429]",
  2: "rounded-[2px] bg-[#40c463] dark:bg-[#006d32]",
  3: "rounded-[2px] bg-[#30a14e] dark:bg-[#26a641]",
  4: "rounded-[2px] bg-[#216e39] dark:bg-[#39d353]",
};

function formatDateLabel(isoDate: string): string {
  const [year, month, day] = isoDate.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
}

function toIsoDate(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, "0");
  const d = String(date.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function buildFallbackDays(): ContributionDay[] {
  const now = new Date();
  const todayUtc = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())
  );
  const start = new Date(todayUtc);
  start.setUTCFullYear(start.getUTCFullYear() - 1);

  const days: ContributionDay[] = [];
  const cursor = new Date(start);
  while (cursor <= todayUtc) {
    days.push({
      date: toIsoDate(cursor),
      count: 0,
      level: 0,
    });
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return days;
}

function buildCalendarGrid(days: ContributionDay[]) {
  const map = new Map<string, ContributionDay>();
  for (const d of days) {
    map.set(d.date, d);
  }

  const lastIso = days[days.length - 1]?.date ?? toIsoDate(new Date());
  const firstIso = days[0]?.date ?? lastIso;

  const [fy, fm, fd] = firstIso.split("-").map(Number);
  const firstDate = new Date(Date.UTC(fy, fm - 1, fd));
  const startGrid = new Date(firstDate);
  startGrid.setUTCDate(startGrid.getUTCDate() - startGrid.getUTCDay());

  const [ly, lm, ld] = lastIso.split("-").map(Number);
  const lastDate = new Date(Date.UTC(ly, lm - 1, ld));
  const endGrid = new Date(lastDate);
  endGrid.setUTCDate(endGrid.getUTCDate() + (6 - endGrid.getUTCDay()));

  const cells: Array<ContributionDay | null> = [];
  const monthLabels: string[] = [];

  const cursor = new Date(startGrid);
  let prevMonth = -1;
  let weekIdx = 0;

  while (cursor <= endGrid) {
    const dayOfWeek = cursor.getUTCDay();
    if (dayOfWeek === 0) {
      const weekEnd = new Date(cursor);
      weekEnd.setUTCDate(weekEnd.getUTCDate() + 6);

      // Show month label on the first week, or when a new month starts within this week
      const displayDate =
        cursor.getUTCMonth() !== weekEnd.getUTCMonth() ? weekEnd : cursor;
      const m = displayDate.getUTCMonth();

      if (weekIdx === 0 || m !== prevMonth) {
        monthLabels.push(MONTHS[m]);
        prevMonth = m;
      } else {
        monthLabels.push("");
      }
      weekIdx++;
    }

    if (cursor < firstDate || cursor > lastDate) {
      cells.push(null);
    } else {
      const iso = toIsoDate(cursor);
      cells.push(map.get(iso) ?? { date: iso, count: 0, level: 0 });
    }

    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }

  return { cells, monthLabels };
}

export default function GitHubActivitySection() {
  const githubUrl = DATA.contact.social.GitHub.url;
  const fallbackUsername =
    githubUrl.match(/github\.com\/([^/?#]+)/i)?.[1] ?? "nayaknishant656";

  const [data, setData] = useState<ContributionsResponse | null>(null);

  useEffect(() => {
    let active = true;
    fetch("/api/github-contributions")
      .then((res) => (res.ok ? res.json() : null))
      .then((json: ContributionsResponse | null) => {
        if (active && json) {
          setData(json);
        }
      })
      .catch(() => {
        // Keep fallback grid on network error
      });
    return () => {
      active = false;
    };
  }, []);

  const days = useMemo(
    () =>
      data && data.contributions.length > 0
        ? data.contributions
        : buildFallbackDays(),
    [data]
  );

  const { cells, monthLabels } = useMemo(() => buildCalendarGrid(days), [days]);
  const username = data?.username || fallbackUsername;
  const totalContributions = data?.totalContributions ?? 0;

  return (
    <div className="flex min-h-0 flex-col gap-y-4">
      <h2 className="text-xl font-bold">GitHub Activity</h2>
      <div className="border border-border rounded-xl p-6 flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <p className="text-sm text-muted-foreground">
            <span className="text-foreground font-semibold">
              {totalContributions.toLocaleString()}
            </span>{" "}
            contributions in the last year
          </p>
          <Link
            href={githubUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 rounded-sm"
          >
            <Icons.github className="size-3.5" />
            <span>@{username}</span>
            <ArrowUpRight className="size-3" aria-hidden />
          </Link>
        </div>
        <div className="overflow-x-auto">
          <div className="inline-flex flex-col gap-1">
            <div
              className="grid grid-flow-col text-[10px] text-muted-foreground"
              style={{ gridAutoColumns: "9px", gap: "2px" }}
            >
              {monthLabels.map((label, idx) => (
                <span key={idx} className="h-3 leading-3 whitespace-nowrap">
                  {label}
                </span>
              ))}
            </div>
            <div
              className="grid grid-flow-col"
              style={{
                gridAutoColumns: "9px",
                gridTemplateRows: "repeat(7, 9px)",
                gap: "2px",
              }}
            >
              {cells.map((cell, idx) =>
                cell ? (
                  <div
                    key={cell.date}
                    title={`${cell.count} ${
                      cell.count === 1 ? "contribution" : "contributions"
                    } on ${formatDateLabel(cell.date)}`}
                    className={LEVEL_CLASSES[cell.level]}
                  />
                ) : (
                  <div key={`empty-${idx}`} className="rounded-[2px] bg-transparent" />
                )
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
