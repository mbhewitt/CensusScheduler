// #426
export interface IResRoleRulePerson {
  name: string;
  shiftboardId: number;
  shifts: number;
  // at_sign_in: will get it. by_hand: already signed in, so an admin adds it.
  status: "at_sign_in" | "by_hand" | "has" | "removed";
}
export interface IResRoleRuleItem {
  id: number;
  minCount: number;
  people: IResRoleRulePerson[];
  roleId: number;
  roleName: string;
  shiftCategory: string;
  years: number;
}
export interface IResRoleRules {
  categories: string[];
  rules: IResRoleRuleItem[];
}
