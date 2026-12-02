"use client";

import { ItemButtons, ItemLink, ItemStatus } from "../../_components/item-controls";
import { useItemState } from "../../_components/use-item-state";
import { toSnapshot, type CardItem } from "../../_lib/types";

/** On the article page: the link to the full source page, plus save / read. */
export function ArticleActions({
  item,
  initialSaved,
  initialRead,
}: {
  item: CardItem;
  initialSaved: boolean;
  initialRead: boolean;
}) {
  const state = useItemState(toSnapshot(item), initialSaved, initialRead);
  return (
    <div>
      <div className="flex flex-wrap gap-3">
        <ItemLink item={item} state={state} size="lg" />
        <ItemButtons state={state} />
      </div>
      <ItemStatus state={state} />
    </div>
  );
}
