import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { ConfirmProvider, useConfirm } from "./confirm";
import { DataTable } from "./data-table";
import { Field, Input } from "./field";
import { Pagination } from "./pagination";
import { SortableList } from "./sortable";

function Asker() {
  const confirm = useConfirm();
  const [answer, setAnswer] = useState("");

  return (
    <>
      <button
        onClick={async () =>
          setAnswer(
            (await confirm({ title: "Delete?", message: 'Delete "Cover".', confirmLabel: "Delete" }))
              ? "yes"
              : "no",
          )
        }
      >
        Ask
      </button>
      <output>{answer}</output>
    </>
  );
}

it("asks before a risky action and names the item", async () => {
  const user = userEvent.setup();
  render(
    <ConfirmProvider>
      <Asker />
    </ConfirmProvider>,
  );

  await user.click(screen.getByText("Ask"));
  expect(screen.getByRole("dialog")).toHaveTextContent('Delete "Cover".');
  await user.click(screen.getByRole("button", { name: "Delete" }));
  expect(screen.getByRole("status")).toHaveTextContent("yes");

  await user.click(screen.getByText("Ask"));
  await user.keyboard("{Escape}");
  expect(screen.getByRole("status")).toHaveTextContent("no");
});

it("connects labels and errors to the control", () => {
  render(
    <Field label="Title" error="Enter a title.">
      {(props) => <Input {...props} />}
    </Field>,
  );

  const input = screen.getByLabelText("Title");
  expect(input).toHaveAttribute("aria-invalid", "true");
  expect(input).toHaveAccessibleDescription("Enter a title.");
});

it("pages through results", async () => {
  const onPage = vi.fn();
  render(<Pagination page={1} pageSize={20} total={45} onPage={onPage} />);

  expect(screen.getByText("45 items, page 1 of 3")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Previous" })).toBeDisabled();
  await userEvent.click(screen.getByRole("button", { name: "Next" }));
  expect(onPage).toHaveBeenCalledWith(2);
});

it("sorts, selects rows and hides columns", async () => {
  const user = userEvent.setup();
  const onSort = vi.fn();
  render(
    <DataTable
      name="Things"
      data={[{ id: "1", title: "One", note: "N" }]}
      sort="title"
      onSort={onSort}
      columns={[
        { id: "title", header: "Title", meta: { sortKey: "title" }, cell: ({ row }) => row.original.title },
        { id: "note", header: "Note", meta: { label: "Note" }, cell: ({ row }) => row.original.note },
      ]}
      bulkActions={(selected) => <span>bulk {selected.length}</span>}
    />,
  );

  await user.click(screen.getByRole("button", { name: /Title/ }));
  expect(onSort).toHaveBeenCalledWith("-title");
  await user.click(screen.getByRole("checkbox", { name: "Select row 1" }));
  expect(screen.getByRole("region", { name: "Bulk actions" })).toHaveTextContent("1 selected");

  await user.click(screen.getByRole("button", { name: "Columns" }));
  await user.click(screen.getByRole("menuitemcheckbox", { name: "Note" }));
  await user.keyboard("{Escape}");
  expect(within(screen.getByRole("table")).queryByText("N")).not.toBeInTheDocument();
});

it("gives every sortable item a named handle", () => {
  render(
    <SortableList items={["Alpha", "Bravo"]} getId={(x) => x} getName={(x) => x} onReorder={() => {}}>
      {(item, _index, handle) => (
        <div>
          {handle}
          {item}
        </div>
      )}
    </SortableList>,
  );

  expect(screen.getByRole("button", { name: "Move Alpha" })).toBeInTheDocument();
  expect(screen.getAllByRole("listitem")).toHaveLength(2);
});
