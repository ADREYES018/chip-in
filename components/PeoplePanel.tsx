import type { Group } from "../lib/types.ts";

export interface PeoplePanelProps {
  group: Group;
  /** "/g/<id>" or "/s/<token>". Forms post here. */
  basePath: string;
  /** Owner: add, rename, IBAN, remove. Share: pick a face only. */
  canManage: boolean;
  /** Person id from ?edit= */
  editId?: string;
}

export default function PeoplePanel(_props: PeoplePanelProps) {
  return null;
}
