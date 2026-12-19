declare module "virtual:games" {
  interface Game {
    id: string;
    path: string;
    version: string | null;
    name: string;
    description: string;
    maxPlayers: number;
    offline: boolean;
    hero: string;
    cover: string;
    icon: string;
    load(): Promise<{
      mount(root: HTMLElement, sdk: import("./sdk").ArcadeSDK): () => void;
    }>;
  }
  const games: Game[];
  export default games;
}
