export function emptyRoom(host: string): {
  host: string;
  roster: { peerId: string; name: string }[];
  round: number;
  active: boolean;
};
export function fight(
  room: ReturnType<typeof emptyRoom>,
  state: string,
  id: string,
  name: string,
  op: string,
  arg: unknown,
  time: number,
): {
  changed: boolean;
  stored: string;
  frame?: string;
  kills: [string, string][];
} | null;
