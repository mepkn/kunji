import { createContext, useContext, type ElementType, type KeyboardEvent, type ReactNode } from "react";
import {
  DndContext,
  PointerSensor,
  closestCenter,
  pointerWithin,
  useSensor,
  useSensors,
  type CollisionDetection,
  type DragEndEvent,
  type Modifier,
} from "@dnd-kit/core";
import { SortableContext, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { GripVertical } from "lucide-react";
import { cn } from "@/lib/utils";

// Rows can differ a lot in height, so the one under the pointer wins over the closest centre.
const collision: CollisionDetection = (args) => {
  const hits = pointerWithin(args);
  return hits.length > 0 ? hits : closestCenter(args);
};

const verticalOnly: Modifier = ({ transform }) => ({ ...transform, x: 0 });

const instructions = { draggable: "Drag to reorder, or press the up and down arrow keys." };

type Move = (from: number, to: number) => void;

/** For the handles: moves a row, or null while `paused`. */
const MoveContext = createContext<Move | null>(null);

type ListProps = {
  /** The rows' ids, in the order shown. */
  ids: string[];
  /** The row at `from` was dropped at `to`. Update the list right away, or the row snaps back until it's saved. */
  onMove: Move;
  /** Nothing can be reordered: no handles. */
  disabled?: boolean;
  /** Handles stay but do nothing, e.g. while a move is being saved. */
  paused?: boolean;
  children: ReactNode;
};

/** A vertical list whose `SortableItem`s are dragged by a handle, or moved with the arrow keys while it is focused. */
export function SortableList({ ids, onMove, disabled = false, paused = false, children }: ListProps) {
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 4 } }));

  function onDragEnd({ active, over }: DragEndEvent) {
    const from = ids.indexOf(String(active.id));
    const to = over ? ids.indexOf(String(over.id)) : -1;
    if (from >= 0 && to >= 0 && from !== to) onMove(from, to);
  }

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={collision}
      modifiers={[verticalOnly]}
      accessibility={{ screenReaderInstructions: instructions }}
      onDragEnd={onDragEnd}
    >
      <SortableContext items={ids} strategy={verticalListSortingStrategy} disabled={disabled}>
        <MoveContext value={paused ? null : onMove}>{children}</MoveContext>
      </SortableContext>
    </DndContext>
  );
}

type ItemProps = {
  id: string;
  /** Names the row for screen readers: "Drag <label>". */
  label: string;
  as?: ElementType;
  className?: string;
  handleClassName?: string;
  /** Draws the row; `handle` is null when there is nothing to reorder. */
  children: (handle: ReactNode) => ReactNode;
};

export function SortableItem({ id, label, as: Tag = "li", className, handleClassName, children }: ItemProps) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging, items, index, active } = useSortable({ id });
  const onMove = useContext(MoveContext);
  const { disabled, ...aria } = { ...attributes, disabled: attributes["aria-disabled"] };

  // Not dnd-kit's keyboard sensor: it listens on the document, which arrow keys never reach from inside a dialog.
  function onKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    const step = event.key === "ArrowUp" ? -1 : event.key === "ArrowDown" ? 1 : 0;
    if (!step || active) return;
    event.preventDefault();
    const to = index + step;
    if (!onMove || to < 0 || to >= items.length) return;
    onMove(index, to);
    // React keeps the focus on the moved handle; keep it on screen too.
    const button = event.currentTarget;
    requestAnimationFrame(() => button.scrollIntoView({ block: "nearest" }));
  }

  const handle =
    disabled || items.length < 2 ? null : (
      <button
        ref={setActivatorNodeRef}
        type="button"
        aria-label={`Drag ${label}`}
        title="Drag, or press ↑ / ↓"
        // touch-none: on a phone, dragging the handle moves the row instead of scrolling the page.
        className={cn(
          "grid size-8 shrink-0 cursor-grab touch-none place-items-center rounded-md text-muted-foreground outline-none hover:bg-accent hover:text-accent-foreground focus-visible:ring-2 focus-visible:ring-ring active:cursor-grabbing",
          !onMove && "opacity-50",
          handleClassName,
        )}
        {...aria}
        {...(onMove ? listeners : undefined)}
        onKeyDown={onKeyDown}
      >
        <GripVertical className="size-4" />
      </button>
    );
  return (
    <Tag
      ref={setNodeRef}
      // Only while something is dragged: a transform would otherwise trap fixed or sticky children.
      style={active ? { transform: CSS.Translate.toString(transform), transition } : undefined}
      className={cn(className, isDragging && "relative z-10 opacity-80")}
    >
      {children(handle)}
    </Tag>
  );
}
