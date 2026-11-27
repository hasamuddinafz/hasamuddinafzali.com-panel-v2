import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { json, renderWithApp } from "@/test/utils";
import { TagPicker } from "./TagPicker";

afterEach(() => vi.unstubAllGlobals());

it("chooses an existing tag instead of making a copy", async () => {
  const fetchMock = vi
    .fn()
    .mockResolvedValue(json([{ id: "1", name: "Docker", slug: "docker", postCount: 0 }]));
  vi.stubGlobal("fetch", fetchMock);
  const onChange = vi.fn();
  renderWithApp(<TagPicker value={[]} onChange={onChange} />);
  await screen.findByRole("checkbox", { name: "Docker" });

  await userEvent.type(screen.getByRole("textbox", { name: "New tag name" }), "docker{Enter}");

  expect(onChange).toHaveBeenCalledWith(["1"]);
  expect(fetchMock).toHaveBeenCalledTimes(1);
});
