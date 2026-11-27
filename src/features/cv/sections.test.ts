import { newDraft, sections, toDrafts, toItems, validate } from "./sections";

const experience = sections.find((x) => x.key === "experience")!;
const publications = sections.find((x) => x.key === "publications")!;

describe("cv sections", () => {
  it("round trips entries", () => {
    const items = [
      { id: "1", organization: "Org", title: null, location: null, period: "2026", points: ["a", "b"] },
    ];

    expect(toItems(experience, toDrafts(experience, items))).toEqual(items);
  });

  it("checks required fields, years and addresses", () => {
    const draft = newDraft(publications);
    draft.values = { ...draft.values, year: "soon", url: "ftp://x" };

    expect(Object.keys(validate(publications, [draft])).sort()).toEqual([
      "0.title",
      "0.url",
      "0.venue",
      "0.year",
    ]);
  });

  it("sends numbers as numbers", () => {
    const draft = newDraft(publications);
    draft.values = { ...draft.values, title: "T", venue: "V", year: "2026" };

    expect(toItems(publications, [draft])[0]).toMatchObject({ id: null, year: 2026, doi: null });
  });
});
