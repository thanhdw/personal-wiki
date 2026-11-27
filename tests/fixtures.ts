import type { Bundle } from "@/import/bundle-schema";

type EntryOverrides = Partial<Bundle["entries"][number]>;

export function sampleBundle(entryOverrides: EntryOverrides = {}): Bundle {
  const entry = (subject: string, text: string, extra: EntryOverrides = {}) => ({
    subject,
    section: "review" as const,
    kind: "experience" as const,
    batch_label: "[#1 · trang 1–9]",
    page_from: 1,
    page_to: 9,
    original_text: text,
    edited_text: null,
    edit_note: null,
    period_year: 2026,
    location: null,
    tags: [],
    ...extra,
    ...entryOverrides,
  });
  return {
    schema_version: 1,
    source: { key: "demo:1", kind: "discussion", raw_ref: null, title: "Ghi chép mẫu", url: "https://example.com/notes/1" },
    domains: [
      { slug: "it", name: "IT", parent: null },
      { slug: "luong-tuyen-dung-it", name: "Lương và tuyển dụng IT", parent: "it" },
    ],
    subjects: [
      { slug: "acme-software", name: "Acme Software", type: "company", domain: "luong-tuyen-dung-it", aliases: ["acmesoft", "ACS"], status: "known" },
      { slug: "globex", name: "Globex", type: "company", domain: "luong-tuyen-dung-it", aliases: [], status: "known" },
      { slug: "i-h-chua-xac-dinh", name: "I****h (chưa xác định)", type: "company", domain: "luong-tuyen-dung-it", aliases: [], status: "unidentified" },
    ],
    page_periods: [{ page_from: 1, page_to: 9, year: 2022, month: 3 }],
    entries: [
      entry("acme-software", "Dev 3 năm KN: lương 30tr gross"),
      entry("globex", "Thưởng Tết 3 tháng", { period_year: 2026 }),
      entry("i-h-chua-xac-dinh", "DBA 1800 USD", { section: "interview" as const, period_year: 2022 }),
    ],
    links: [],
    articles: [],
    media: [],
  };
}
