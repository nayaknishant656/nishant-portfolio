import { DATA } from "@/data/resume";
import { NextResponse } from "next/server";

export interface ContributionDay {
  date: string;
  count: number;
  level: 0 | 1 | 2 | 3 | 4;
}

export interface ContributionsResponse {
  username: string;
  totalContributions: number;
  contributions: ContributionDay[];
}

function getGitHubUsername(): string {
  const url = DATA.contact.social.GitHub?.url ?? "";
  const match = url.match(/github\.com\/([^/?#]+)/i);
  return match?.[1] ?? "nayaknishant656";
}

function parseGitHubContributionsHtml(
  html: string,
  username: string
): ContributionsResponse | null {
  const totalMatch = html.match(
    /([\d,]+)\s+contributions?\s+in\s+the\s+last\s+year/i
  );
  const totalFromHeading = totalMatch
    ? parseInt(totalMatch[1].replace(/,/g, ""), 10)
    : null;

  const tooltipCounts = new Map<string, number>();
  const tooltipRegex =
    /<tool-tip[^>]*\bfor="([^"]+)"[^>]*>([\s\S]*?)<\/tool-tip>/g;
  let tipMatch: RegExpExecArray | null;
  while ((tipMatch = tooltipRegex.exec(html)) !== null) {
    const id = tipMatch[1];
    const text = tipMatch[2].trim();
    if (/no contributions/i.test(text)) {
      tooltipCounts.set(id, 0);
    } else {
      const countMatch = text.match(/([\d,]+)\s+contribution/i);
      if (countMatch) {
        tooltipCounts.set(id, parseInt(countMatch[1].replace(/,/g, ""), 10));
      }
    }
  }

  const dayRegex = /<td\b[^>]*\bdata-date="(\d{4}-\d{2}-\d{2})"[^>]*>/g;
  const contributions: ContributionDay[] = [];
  let sumCounts = 0;
  let dayMatch: RegExpExecArray | null;

  while ((dayMatch = dayRegex.exec(html)) !== null) {
    const tag = dayMatch[0];
    const date = dayMatch[1];
    const levelMatch = tag.match(/\bdata-level="([0-4])"/);
    const idMatch = tag.match(/\bid="([^"]+)"/);

    const level = (levelMatch ? Number(levelMatch[1]) : 0) as 0 | 1 | 2 | 3 | 4;
    const count = idMatch ? (tooltipCounts.get(idMatch[1]) ?? 0) : 0;
    sumCounts += count;

    contributions.push({ date, count, level });
  }

  if (contributions.length === 0) {
    return null;
  }

  contributions.sort((a, b) => a.date.localeCompare(b.date));

  return {
    username,
    totalContributions: totalFromHeading ?? sumCounts,
    contributions,
  };
}

export async function GET() {
  const username = getGitHubUsername();

  try {
    const res = await fetch(
      `https://github.com/users/${encodeURIComponent(username)}/contributions`,
      {
        headers: {
          "User-Agent": "nishant-portfolio",
          Accept: "text/html",
        },
        next: { revalidate: 3600 },
      }
    );

    if (res.ok) {
      const html = await res.text();
      const parsed = parseGitHubContributionsHtml(html, username);
      if (parsed) {
        return NextResponse.json(parsed);
      }
    }
  } catch {
    // Fall through to fallback API
  }

  try {
    const fallbackRes = await fetch(
      `https://github-contributions-api.jogruber.de/v4/${encodeURIComponent(username)}?y=last`,
      {
        next: { revalidate: 3600 },
      }
    );

    if (fallbackRes.ok) {
      const json = (await fallbackRes.json()) as {
        total?: { lastYear?: number };
        contributions?: ContributionDay[];
      };

      if (Array.isArray(json.contributions) && json.contributions.length > 0) {
        const contributions = [...json.contributions].sort((a, b) =>
          a.date.localeCompare(b.date)
        );
        const total =
          json.total?.lastYear ??
          contributions.reduce((acc, d) => acc + d.count, 0);

        return NextResponse.json({
          username,
          totalContributions: total,
          contributions,
        });
      }
    }
  } catch {
    // Return empty contribution state on error
  }

  return NextResponse.json(
    {
      username,
      totalContributions: 0,
      contributions: [],
    } satisfies ContributionsResponse,
    { status: 200 }
  );
}
