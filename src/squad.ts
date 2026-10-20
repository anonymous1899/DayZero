export type SquadView = {
  code: string;
  name: string;
  week: string;
  goal: number;
  total: number;
  eligible: boolean;
  members: {
    alias: string;
    self: boolean;
    private: boolean;
    count: number;
    checked: number;
    skipped: number;
  }[];
};
