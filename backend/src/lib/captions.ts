import fsp from "node:fs/promises";

export function srtToVtt(srt: string) {
  const body = srt
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    .replace(/(\d{2}:\d{2}:\d{2}),(\d{3})/g, "$1.$2");
  return `WEBVTT\n\n${body.trim()}\n`;
}

export async function ensureVtt(filePath: string, format: string) {
  if (format === "vtt") {
    return fsp.readFile(filePath, "utf8");
  }
  const srt = await fsp.readFile(filePath, "utf8");
  return srtToVtt(srt);
}

export function parseVttCues(vtt: string) {
  const cues: { start: number; end: number; text: string }[] = [];
  const blocks = vtt.replace(/\r\n/g, "\n").split(/\n\n+/);
  for (const block of blocks) {
    const match = /(\d{2}):(\d{2}):(\d{2})[.,](\d{3})\s+-->\s+(\d{2}):(\d{2}):(\d{2})[.,](\d{3})/.exec(block);
    if (!match) continue;
    const start = toSec(match[1], match[2], match[3], match[4]);
    const end = toSec(match[5], match[6], match[7], match[8]);
    const text = block
      .split("\n")
      .filter((line) => line && !line.includes("-->") && !/^\d+$/.test(line) && line !== "WEBVTT")
      .join(" ")
      .trim();
    if (text) cues.push({ start, end, text });
  }
  return cues;
}

function toSec(h: string, m: string, s: string, ms: string) {
  return Number(h) * 3600 + Number(m) * 60 + Number(s) + Number(ms) / 1000;
}
