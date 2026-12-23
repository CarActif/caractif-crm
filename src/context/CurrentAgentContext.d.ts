export function CurrentAgentProvider(props: { children?: any }): any;
export function useCurrentAgent(): {
  agent: { id: string; prenom?: string; nom?: string; role?: string } | null;
  isGerant: boolean;
  isChef: boolean;
  isAdminRh: boolean;
  [k: string]: any;
};
