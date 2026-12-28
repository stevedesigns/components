// Subpath export fixture - exported from a /components subpath
import React from "react";

export interface ChipProps {
  label: string;
  selected?: boolean;
  onSelect?: (label: string) => void;
}

export function Chip(_props: ChipProps): React.ReactElement {
  return React.createElement("View");
}
