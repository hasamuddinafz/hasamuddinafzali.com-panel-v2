import { emptyProject, projectSchema, toProjectInput, toProjectValues } from "./schema";

describe("project form", () => {
  it("turns lines into lists and empty text into nothing", () => {
    const input = toProjectInput({ ...emptyProject, title: "T", stack: "React\n\n .NET ", approach: "One" });

    expect(input.stack).toEqual(["React", ".NET"]);
    expect(input.approach).toEqual(["One"]);
    expect(input.slug).toBeNull();
    expect(input.comparison).toBeNull();
  });

  it("asks for every part of a comparison", () => {
    const result = projectSchema.safeParse({ ...emptyProject, title: "T", compare: true });

    expect(result.error?.issues.map((x) => x.path[0])).toEqual(
      expect.arrayContaining(["beforeMediaId", "afterMediaId", "compareAlt"]),
    );
  });

  it("rejects unsafe addresses", () => {
    expect(
      projectSchema.safeParse({ ...emptyProject, title: "T", liveUrl: "javascript:alert(1)" }).success,
    ).toBe(false);
  });

  it("reads a stored project back into the form", () => {
    const values = toProjectValues({
      title: "T",
      slug: "t",
      summary: "",
      bodyMdx: "",
      category: "Web",
      otherCategories: [],
      role: null,
      stack: ["A", "B"],
      approach: [],
      galleryIds: [],
      comparison: {
        beforeMediaId: "a",
        afterMediaId: "b",
        beforeLabel: "Old",
        afterLabel: "New",
        alt: "Both",
        caption: null,
      },
    } as never);

    expect(values.stack).toBe("A\nB");
    expect(values.compare).toBe(true);
    expect(toProjectInput(values).comparison?.beforeLabel).toBe("Old");
  });
});
