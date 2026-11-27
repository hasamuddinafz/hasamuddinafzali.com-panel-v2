import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type Announcements,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  arrayMove,
  rectSortingStrategy,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { GripVertical } from "lucide-react";
import type { CSSProperties, ReactNode } from "react";
import { cx } from "@/lib/format";

/** A list that can be reordered by dragging, or with the keyboard: Space, arrows, Space. */
export function SortableList<T>({
  items,
  getId,
  getName,
  onReorder,
  children,
  className,
  grid = false,
}: {
  items: T[];
  getId: (item: T) => string;
  /** Used in the messages that screen readers hear. */
  getName: (item: T) => string;
  onReorder: (items: T[]) => void;
  children: (item: T, index: number, handle: ReactNode) => ReactNode;
  className?: string;
  grid?: boolean;
}) {
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const ids = items.map(getId);
  const name = (id: string | number) => {
    const item = items.find((x) => getId(x) === id);
    return item ? getName(item) || "item" : "item";
  };
  const position = (id: string | number) => ids.indexOf(String(id)) + 1;

  const announcements: Announcements = {
    onDragStart: ({ active }) => `Picked up ${name(active.id)}.`,
    onDragOver: ({ active, over }) =>
      over ? `${name(active.id)} is now at position ${position(over.id)} of ${ids.length}.` : undefined,
    onDragEnd: ({ active, over }) =>
      over ? `${name(active.id)} was dropped at position ${position(over.id)}.` : undefined,
    onDragCancel: ({ active }) => `Moving ${name(active.id)} was cancelled.`,
  };

  const end = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return;
    onReorder(arrayMove(items, ids.indexOf(String(active.id)), ids.indexOf(String(over.id))));
  };

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragEnd={end}
      accessibility={{
        announcements,
        screenReaderInstructions: {
          draggable: "Press space to pick up the item. Use the arrow keys to move it and space to drop it.",
        },
      }}
    >
      <SortableContext items={ids} strategy={grid ? rectSortingStrategy : verticalListSortingStrategy}>
        <ul className={cx(!grid && "flex flex-col gap-2", className)}>
          {items.map((item, index) => (
            <SortableItem key={getId(item)} id={getId(item)} label={`Move ${getName(item) || "item"}`}>
              {(handle) => children(item, index, handle)}
            </SortableItem>
          ))}
        </ul>
      </SortableContext>
    </DndContext>
  );
}

function SortableItem({
  id,
  label,
  children,
}: {
  id: string;
  label: string;
  children: (handle: ReactNode) => ReactNode;
}) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } =
    useSortable({
      id,
    });
  const style: CSSProperties = { transform: CSS.Translate.toString(transform), transition };

  const handle = (
    <button
      type="button"
      ref={setActivatorNodeRef}
      aria-label={label}
      className="text-muted hover:text-ink flex size-8 shrink-0 cursor-grab touch-none items-center justify-center rounded"
      {...attributes}
      {...listeners}
    >
      <GripVertical aria-hidden className="size-4" />
    </button>
  );

  return (
    <li ref={setNodeRef} style={style} className={cx("min-w-0", isDragging && "relative z-10 opacity-80")}>
      {children(handle)}
    </li>
  );
}
