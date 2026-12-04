export interface ContrastPair {
  mode: 'light' | 'dark';
  name: string;
  fg: string;
  bg: string;
  min: number;
}

export function contrastRatio(fg: string, bg: string): number;
export const AKHADA_PAIRS: ContrastPair[];
