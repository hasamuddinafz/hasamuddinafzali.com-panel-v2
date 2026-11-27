import { render, screen } from "@testing-library/react";
import { MarkdownPreview } from "./MarkdownPreview";

it("ignores raw HTML and unsafe links", () => {
  const { container } = render(
    <MarkdownPreview source={"<script>alert(1)</script>\n\n[bad](javascript:alert(1))\n\n[work](/work)"} />,
  );

  expect(container.querySelector("script")).toBeNull();
  expect(screen.getByText("bad").getAttribute("href") ?? "").not.toContain("javascript");
  expect(screen.getByRole("link", { name: "work" })).toHaveAttribute("href", "http://localhost:3000/work");
});

it("says when there is nothing to show", () => {
  render(<MarkdownPreview source="  " />);

  expect(screen.getByText("Nothing to preview yet.")).toBeInTheDocument();
});
